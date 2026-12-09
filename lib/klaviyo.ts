import type { Colorway } from "./colorways";
import type { Size } from "./sizes";

export type SubscribeInput = {
  email: string;
  phone: string;
  colorway: Colorway;
  size?: Size | "";
  /** bot traps: hidden field (must stay empty) and ms since the form appeared */
  hp: string;
  ms: number;
};

export type SubscribeResult =
  | { ok: true; duplicate: boolean }
  | { ok: false; error: "email" | "phone" | "empty" | "server" | "network" };

/** Shown under the form and stored with every phone signup, so the record matches what people saw. */
export const SMS_CONSENT =
  "By entering a phone number you agree to get recurring automated marketing texts from KWL Studio. Consent is not a condition of purchase. Msg frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help.";

export function isEmail(v: string) {
  return /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(v) && v.length <= 254;
}

/**
 * Phone to E.164, or null. US/Canada numbers work without +1; anything else needs its country code.
 * shortcut: shape check only (Klaviyo does the real per-country check), add libphonenumber if bad numbers get through.
 */
export function normalizePhone(v: string): string | null {
  const s = v.trim();
  if (/[^\d\s().+-]/.test(s) || s.lastIndexOf("+") > 0) return null;
  const d = s.replace(/\D/g, "");
  if (s.startsWith("+")) return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  if (/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return `+1${d}`;
  if (/^1[2-9]\d{2}[2-9]\d{6}$/.test(d)) return `+${d}`;
  if (d.startsWith("00") && /^[1-9]\d{7,14}$/.test(d.slice(2))) return `+${d.slice(2)}`;
  return null;
}

/** Posts to our server function (app/api/subscribe), which holds the Klaviyo key. */
export async function subscribe(input: SubscribeInput): Promise<SubscribeResult> {
  const p = new URLSearchParams(window.location.search);
  const source = [window.location.host, p.get("utm_source")].filter(Boolean).join(" · ");
  try {
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email,
        phone: input.phone,
        size: input.size ?? "",
        colorway: `${input.colorway.id} ${input.colorway.name}`,
        source,
        hp: input.hp,
        ms: input.ms,
      }),
    });
    const data = await res.json().catch(() => null);
    if (data && typeof data.ok === "boolean") return data as SubscribeResult;
    return { ok: false, error: "server" };
  } catch {
    return { ok: false, error: "network" };
  }
}
