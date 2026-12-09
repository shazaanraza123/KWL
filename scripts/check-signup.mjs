// node scripts/check-signup.mjs: self-check for the email/phone rules shared by the form and app/api/subscribe
import assert from "node:assert/strict";
const { isEmail, normalizePhone } = await import("../lib/klaviyo.ts");

assert.equal(normalizePhone("(312) 555-0142"), "+13125550142");
assert.equal(normalizePhone("312.555.0142"), "+13125550142");
assert.equal(normalizePhone("1 312 555 0142"), "+13125550142");
assert.equal(normalizePhone("+44 7700 900123"), "+447700900123");
assert.equal(normalizePhone("0044 7700 900123"), "+447700900123");
assert.equal(normalizePhone("+1 (312) 555-0142"), "+13125550142");
for (const bad of ["555-0142", "07700 900123", "+0 123", "abc", "312-555-01a2", "1+312", "+12345678901234567", "112 555 0142"])
  assert.equal(normalizePhone(bad), null, bad);

for (const ok of ["a@b.co", "first.last+drop@kwlstudio.shop"]) assert.ok(isEmail(ok), ok);
for (const bad of ["a@b", "a b@c.co", "@c.co", "a@.co", "a@b..co", "a@b.co."]) assert.ok(!isEmail(bad), bad);
console.log("signup checks ok");
