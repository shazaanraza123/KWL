# KWL Studio: PROMPT V3

Update kwlstudio.shop. The page design is right: black, almost no text, tiny letterspaced uppercase, FLASH, reversible colorways, CLOSED/FLAT, DROP 001 / TBA, EMAIL, XS-L, SIZE GUIDE, NOTIFY ME, footer. Do not redesign it. Do not add sections, paragraphs, cards or effects.

Use the kwl-designer, kwl-animator and kwl-animation-library skills.

Work in this order. Finish and show me each phase before starting the next.

- Phase A: Colors, new colorway, polish fixes, mobile fixes (sections 1 to 4)
- Phase B: Real 3D FLIP (section 5)
- Phase C: Phone field and real backend (sections 6 and 7)

Before Phase A, state your plan in a few lines and wait for my OK.

---

## 1. Colors are off: match the product renders

The renders in `reference/` are the source of truth. These hex values were sampled from them. Tune them so they read the same on the #0D0D0D page, but do not drift toward paler or more saturated versions.

| Colorway | Side A | Side B | Buckle + keeper |
|---|---|---|---|
| 01 BLACK / RED | Black #1E1E1E | Red #B2141B (deep, slightly cool, not orange or bright) | Matte black |
| 02 TAUPE / LIGHT BROWN | Taupe #A38770 | Light #E3D6C6 | Champagne/taupe metal #CBB69F |
| 03 OLIVE / BROWN | Olive #66634A (deep army olive, not pale sage) | Brown #513D2E (dark chocolate, not tan) | Matte black |
| 04 BONE / YELLOW (new) | Bone #E8D6C1 | Yellow #D99414 (mustard, not orange) | Matte black |

- Keep all colors in one tokens file. No hex values scattered in components.
- Leather grain stays visible on every color, including black.
- Check: put a screenshot of each side next to its reference render and compare before calling it done.
- Flag to me: 02's light side and 04's bone side are very close. Show them side by side and tell me if they read as different colors. Do not rename anything without asking.

## 2. Add 04 BONE / YELLOW

- Same belt, same buckle shape, same sizing, same hole count as the others. Matte black buckle and keeper.
- Label: `04 BONE / YELLOW`. FLIP label: BONE · FLIP / YELLOW · FLIP.
- Works in CLOSED, FLAT, FLIP, FLASH and the signup (colorway saved with the signup).
- Colorway row now has 4 items. See section 4 for how it fits on phone.

## 3. Polish fixes

- **FLASH looks wrong.** Right now the star turns white and glittery with sparkle particles and a glow, and a lighter rectangle shows behind the belt. That is star dust and glow, which are on the never list. The buckle is matte black metal. Flash should read as a real camera flash on matte metal: a soft, broad highlight that moves across the star's facets and edges, a faint lift on the leather, then back to dark. No particles, no glow, no white star, no visible box. Same on every colorway and after a flip.
- **Focus boxes on click.** FLASH, colorway names and FLIP show a white box after a mouse click. Use `:focus-visible` so the ring only shows for keyboard users. Keep it for keyboard.
- **Star cutouts are filled.** On the real belt the small stars are holes cut through both layers. You see the leather's edge thickness inside the cut, and through the hole you see what's behind it (the page or the other part of the belt). Right now they render as flat dark stars. Make them real cutouts on both sides.
- **Black side is nearly invisible.** On 01 the black side disappears into the page. Add a subtle rim light along the top edge and a little grain highlight so the shape reads. No glow.
- **Duplicate text after signup.** The success state shows DROP 001 / TBA twice. Show it once.
- **Footer repeats contact.** CONTACT and CONTACT@KWLSTUDIO.SHOP are both there. Keep CONTACT (links to the contact page), drop the raw email from the footer. The contact page already shows the email.
- **The note is the only paragraph on the page.** Keep what it says but make it as short as possible, same tiny type. It gets rewritten for phone/SMS in section 6 anyway.
- **FLAT view star count.** FLAT currently shows about 10 small stars. The renders show 5. Match the renders. Keep 6 holes, 2.55 cm apart (that's the spec, even though the renders show 5).

## 4. Mobile fixes (Instagram in-app browser)

- **Size guide table overflows.** The WOMEN column is cut off on phone. Make all columns fit (tighter letter-spacing on the table only, or shorter headers), or let the table scroll sideways cleanly with the SIZE column pinned.
- **FLAT view is a tiny thin line on phone.** Scale the flat belt up so stars and holes read. It can bleed off the edges a little if needed.
- **Too much vertical space.** Gaps between FLASH, the belt and the controls push the form and note down and the footer off-screen. Tighten mobile spacing so EMAIL, PHONE, sizes and NOTIFY ME are reachable with minimal scroll. Adding PHONE must not push NOTIFY ME off the first screen.
- **Colorway row.** Now 4 items. No orphan line. Either 2 x 2 grid, or all 4 on one line slightly smaller. Pick whichever looks deliberate and show me.
- **Contact page on phone is good. Do not change it.**
- **Verify at Instagram in-app browser size**, not just desktop responsive mode: 390 x 664 viewport (iPhone with Instagram's top and bottom bars) and 360 x 640 (small Android). Also check 1440 x 900 desktop.

---

## 5. FLIP must flip like a real reversible belt

Right now FLIP just swaps the whole strap image. It needs to look like physically turning a real reversible belt over.

- The strap rotates 180 degrees around its own long horizontal axis. Top edge rolls toward the viewer and down, the strap passes an edge-on moment (you see its thickness as a thin line), and the reverse color comes around to face front. Same in FLAT view.
- One continuous 3D motion with perspective. Not a crossfade, not a horizontal mirror, not a slide, not a scale/squash fake. Real 3D transforms with front face, back face and visible edge thickness.
- Light and shadow move with it: the side turning away darkens, the edge catches a highlight at the midpoint, the incoming side brightens as it faces front. Leather grain stays on both faces.
- Everything attached moves with the strap: small star cutouts, holes, keeper loop, belt tip. Cutouts and holes go through both sides. After the flip, top and bottom edges have swapped, and the star pattern, stitching and tip must still read correctly on the reverse.
- The star buckle twists with the flip but ends upright, centered, at the exact same angle as before. Never upside down, rotated or mirrored. If the buckle needs its own counter-rotation or pivot, do that.
- Timing: one smooth motion, 600 to 900 ms, ease in-out, slight settle at the end like leather landing flat. No bounce, no spin. FLIP again reverses it exactly.
- Ignore extra FLIP or colorway clicks mid-flip so states can't desync. Label updates to the side now facing front.
- FLASH still works on the buckle after a flip, both sides.
- prefers-reduced-motion: instant side swap, no rotation.
- Verify in a real browser, phone and desktop, all 4 colorways, both directions, CLOSED and FLAT. Show me start / edge-on midpoint / end screenshots for one colorway so I can see thickness and shading at the midpoint before you call it done.

---

## 6. Add PHONE field under EMAIL

- PHONE underline field, same style, directly under EMAIL.
- Email OR phone is enough. Both is fine. NOTIFY ME works with any combination.
- Correct mobile keyboards (`type="email"`, `type="tel"`), autofill (`autocomplete="email"`, `autocomplete="tel"`), country-code-friendly validation, errors in the same tiny type.
- Update the small note to cover phone honestly. Add the SMS consent wording the provider requires, as small as legally allowed.
- Confirmation stays minimal: "YOU'RE ON THE LIST." plus one tiny line naming the reward: list gets access before the public drop.

## 7. Real backend for email + phone

- Wire EMAIL + PHONE + size + colorway to a real email/SMS provider. No front-end-only form, no localStorage list. Tell me which provider, why it fits, and what account and keys you need from me. Do not invent keys.
- Tell me up front if US SMS needs business or number registration before texts can send, and how long that usually takes, so I can start it early.
- Store per signup: email, phone, size, colorway, date/time, source, SMS consent status.
- Duplicates handled gracefully, invalid email/phone rejected clearly, invisible bot protection.
- Immediate welcome email and/or SMS, one line, same site language.
- SPF/DKIM/DMARC so drop mail doesn't land in spam. Unsubscribe in email, STOP handling in SMS.
- Show me proof: email-only, phone-only, both, and duplicate test signups arriving in the provider with size + colorway, welcome message received. Report what you actually checked.

---

## Do not change

Sizing (XS 65 / S 75 / M 85 / L 95, 6 holes 2.55 cm apart), size guide content, contact page, type, overall layout. No countdown, date, price or fake scarcity until I confirm. Logo removal is still only a maybe. Do not decide it.

Colors and the colorway list change only as described in sections 1 and 2.
