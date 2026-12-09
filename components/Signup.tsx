"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Colorway } from "@/lib/colorways";
import { SIZES, type Size } from "@/lib/sizes";
import { SMS_CONSENT, isEmail, normalizePhone, subscribe } from "@/lib/klaviyo";
import { SizeGuide } from "./SizeGuide";

type Props = {
  colorway: Colorway;
};

type Status = "idle" | "sending" | "error" | "done";

export function Signup({ colorway }: Props) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bad, setBad] = useState<"" | "email" | "phone" | "both">("");
  const [dup, setDup] = useState(false);
  const hp = useRef<HTMLInputElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    shown.current = Date.now();
  }, []);
  const [size, setSize] = useState<Size | "">("");
  const [status, setStatus] = useState<Status>("idle");
  const [msg, setMsg] = useState("");
  const [guide, setGuide] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const em = email.trim();
    const ph = phone.trim();
    const err = (field: typeof bad, text: string) => {
      setBad(field);
      setStatus("error");
      setMsg(text);
    };
    if (!em && !ph) return err("both", "ENTER EMAIL OR PHONE");
    if (em && !isEmail(em)) return err("email", "ENTER A VALID EMAIL");
    if (ph && !normalizePhone(ph)) return err("phone", "ENTER A VALID PHONE. OUTSIDE US: START WITH +");
    setBad("");
    setMsg("");
    setStatus("sending");
    const result = await subscribe({
      email: em,
      phone: ph,
      colorway,
      size,
      hp: hp.current?.value ?? "",
      ms: shown.current ? Date.now() - shown.current : 0,
    });
    if (result.ok) {
      setDup(result.duplicate);
      setStatus("done");
      return;
    }
    if (result.error === "email") return err("email", "ENTER A VALID EMAIL");
    if (result.error === "phone") return err("phone", "ENTER A VALID PHONE. OUTSIDE US: START WITH +");
    if (result.error === "empty") return err("both", "ENTER EMAIL OR PHONE");
    err("", result.error === "network" ? "NO CONNECTION. TRY AGAIN." : "SOMETHING WENT WRONG. TRY AGAIN.");
  }

  const clear = () => {
    if (status === "error") {
      setStatus("idle");
      setMsg("");
      setBad("");
    }
  };

  if (status === "done") {
    return (
      <div className="done" aria-live="polite">
        <span>{dup ? "YOU'RE ALREADY ON THE LIST." : "YOU'RE ON THE LIST."}</span>
        <span className="fine">The list gets access before the public drop.</span>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <label className={`field${bad === "email" || bad === "both" ? " err" : ""}`}>
        <span className="sr-only">Email</span>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="EMAIL"
          value={email}
          aria-invalid={bad === "email" || bad === "both"}
          onChange={(e) => {
            setEmail(e.target.value);
            clear();
          }}
        />
      </label>
      <label className={`field${bad === "phone" || bad === "both" ? " err" : ""}`}>
        <span className="sr-only">Phone</span>
        <input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="PHONE"
          value={phone}
          aria-invalid={bad === "phone" || bad === "both"}
          onChange={(e) => {
            setPhone(e.target.value);
            clear();
          }}
        />
      </label>
      {/* bot trap: off-screen, meaningless name so browser autofill leaves it empty */}
      <input ref={hp} name="b_x7" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
      <div className="sizes" role="group" aria-label="Size, optional">
        {SIZES.map((z) => (
          <button
            key={z}
            type="button"
            aria-pressed={size === z}
            onClick={() => setSize(size === z ? "" : z)}
          >
            {z}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="guideBtn"
        aria-expanded={guide}
        aria-controls="size-guide"
        onClick={() => setGuide((g) => !g)}
      >
        SIZE GUIDE
      </button>
      {guide && <SizeGuide onClose={() => setGuide(false)} onPick={setSize} />}
      <button type="submit" className="send" disabled={status === "sending"}>
        {status === "sending" ? "SENDING…" : "NOTIFY ME →"}
      </button>
      <div className="msg" aria-live="polite">
        {msg}
      </div>
      <p className="fine">
        Drop alerts only. Email, phone or both. Size optional.
      </p>
      <p className="fine consent">
        {SMS_CONSENT} <Link href="/privacy">Privacy &amp; SMS terms</Link>.
      </p>
    </form>
  );
}
