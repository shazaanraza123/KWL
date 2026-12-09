import { COLORWAYS } from "@/lib/colorways";
import { SIZES } from "@/lib/sizes";
import { SMS_CONSENT, isEmail, normalizePhone, type SubscribeResult } from "@/lib/klaviyo";

/**
 * NOTIFY ME → Klaviyo. Env (server only, never NEXT_PUBLIC_, never logged): KLAVIYO_PRIVATE_KEY, KLAVIYO_LIST_ID.
 * 1. profile-import: create/update the profile with size, colorway, source, time and SMS consent (201 new, 200 existing).
 * 2. bulk subscribe: email and/or SMS marketing consent + add to the list (fires the "Added to list" welcome flow).
 *    If SMS can't be subscribed yet (number not set up), the phone and its consent stay on the profile
 *    and the profile is still added to the list, so nobody is lost.
 */
const API = "https://a.klaviyo.com/api";
const COLORWAY_NAMES = COLORWAYS.map((c) => `${c.id} ${c.name}`);

const json = (r: SubscribeResult, status = 200) => Response.json(r, { status });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const key = process.env.KLAVIYO_PRIVATE_KEY?.trim();
  const listId = process.env.KLAVIYO_LIST_ID?.trim();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ ok: false, error: "server" }, 400);

  // invisible bot traps: pretend success, save nothing
  if (str(body.hp, 200) || !(Number(body.ms) >= 1500)) return json({ ok: true, duplicate: false });

  const email = str(body.email, 254).toLowerCase();
  const rawPhone = str(body.phone, 40);
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (!email && !rawPhone) return json({ ok: false, error: "empty" }, 400);
  if (email && !isEmail(email)) return json({ ok: false, error: "email" }, 400);
  if (rawPhone && !phone) return json({ ok: false, error: "phone" }, 400);

  if (!key || !listId) {
    console.error("[subscribe] Klaviyo env vars missing");
    return json({ ok: false, error: "server" }, 500);
  }

  const size = SIZES.find((s) => s === body.size) ?? "";
  const colorway = COLORWAY_NAMES.find((c) => c === body.colorway) ?? "";
  const now = new Date().toISOString();
  const properties: Record<string, string | boolean> = {
    drop001_colorway: colorway,
    drop001_source: str(body.source, 120) || "kwlstudio.shop",
    drop001_signup_at: now,
  };
  if (size) properties.drop001_size = size;
  if (phone) Object.assign(properties, { sms_consent: true, sms_consent_at: now, sms_consent_text: SMS_CONSENT });

  const call = (path: string, payload: unknown) =>
    fetch(`${API}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: "2026-10-15",
        accept: "application/vnd.api+json",
        "content-type": "application/vnd.api+json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
  const fail = async (step: string, res: Response) => {
    // codes only: Klaviyo's error detail can echo the email or phone
    const codes = ((await res.json().catch(() => null))?.errors ?? []).map((e: { code?: string }) => e.code);
    console.error(`[subscribe] ${step} ${res.status}`, codes.join(","));
    return codes as string[];
  };
  const importProfile = (attrs: Record<string, string>) =>
    call("/profile-import", { data: { type: "profile", attributes: { ...attrs, properties } } });

  try {
    // 1. profile
    let res = await importProfile({ ...(email && { email }), ...(phone && { phone_number: phone }) });
    let duplicate = res.status === 200;
    if (res.status === 409 && email) {
      // email and phone already belong to two different profiles: keep the email one
      // shortcut: the phone stays on its old profile without this signup's details; merge by hand if it happens
      res = await importProfile({ email });
      duplicate = true;
    }
    if (res.status === 400) {
      const raw = JSON.stringify((await res.json().catch(() => null))?.errors ?? []);
      console.error("[subscribe] profile-import 400");
      return json({ ok: false, error: /phone/i.test(raw) ? "phone" : /email/i.test(raw) ? "email" : "server" }, 400);
    }
    if (!res.ok) {
      await fail("profile-import", res);
      return json({ ok: false, error: "server" }, 502);
    }
    const profileId: string = (await res.json()).data.id;

    // 2. consent + list
    const subscribe = (sms: boolean) =>
      call("/profile-subscription-bulk-create-jobs", {
        data: {
          type: "profile-subscription-bulk-create-job",
          attributes: {
            custom_source: "kwlstudio.shop NOTIFY ME",
            profiles: {
              data: [
                {
                  type: "profile",
                  attributes: {
                    ...(email && { email }),
                    ...(sms && phone && { phone_number: phone }),
                    subscriptions: {
                      ...(email && { email: { marketing: { consent: "SUBSCRIBED" } } }),
                      ...(sms && phone && { sms: { marketing: { consent: "SUBSCRIBED" } } }),
                    },
                  },
                },
              ],
            },
          },
          relationships: { list: { data: { type: "list", id: listId } } },
        },
      });
    res = await subscribe(true);
    if (!res.ok && phone) {
      await fail("subscribe with sms", res);
      // SMS not set up yet: subscribe the email alone, and put the profile on the list either way
      if (email) res = await subscribe(false);
      const added = await call(`/lists/${listId}/relationships/profiles`, { data: [{ type: "profile", id: profileId }] });
      if (!email) res = added;
    }
    if (!res.ok) {
      await fail("subscribe", res);
      return json({ ok: false, error: "server" }, 502);
    }
    return json({ ok: true, duplicate });
  } catch (e) {
    console.error("[subscribe] request failed", (e as Error).name);
    return json({ ok: false, error: "server" }, 502);
  }
}
