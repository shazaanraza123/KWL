import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy · KWL STUDIO",
  description: "Privacy policy and SMS terms for KWL Studio drop alerts.",
};

export default function PrivacyPage() {
  return (
    <main className="contact legal">
      <Link href="/" className="back">
        ← BACK
      </Link>
      <h1 className="mlHead">Privacy &amp; SMS terms.</h1>

      <h2>WHAT WE COLLECT</h2>
      <p>
        When you tap NOTIFY ME we keep the email and/or phone number you enter, the size and colorway you picked, the
        time, the page you signed up on and whether you agreed to texts. Nothing else.
      </p>

      <h2>WHY</h2>
      <p>
        Only to tell you about KWL Studio drops. We use Klaviyo to store the list and send messages. We never sell or
        rent your details.
      </p>

      <h2>SMS TERMS</h2>
      <p>
        KWL Studio drop alerts: recurring automated marketing texts about drops and access. Msg frequency varies. Msg
        &amp; data rates may apply. Consent is not a condition of purchase. Reply STOP to opt out at any time, HELP for
        help. Carriers are not liable for delayed or undelivered messages.
      </p>
      <p>
        No mobile information will be shared with third parties or affiliates for marketing or promotional purposes.
        Text messaging originator opt-in data and consent will not be shared with any third parties.
      </p>

      <h2>EMAIL</h2>
      <p>Every email has an unsubscribe link.</p>

      <h2>YOUR DATA</h2>
      <p>
        To see, change or delete what we hold about you, <Link href="/contact">contact us</Link>.
      </p>
    </main>
  );
}
