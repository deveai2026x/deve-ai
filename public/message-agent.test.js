import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWhatsAppPhone, buildMessageTarget } from "./message-agent.js";

test("WhatsApp phone normalization accepts Turkish country code and common separators", () => {
  assert.equal(normalizeWhatsAppPhone("+90 (532) 123-45-67"), "905321234567");
  assert.equal(normalizeWhatsAppPhone("00905321234567"), "905321234567");
});

test("WhatsApp phone normalization rejects short or malformed numbers", () => {
  assert.throws(() => normalizeWhatsAppPhone("12345"), /ülke koduyla/);
  assert.throws(() => normalizeWhatsAppPhone("90abc5321234567"), /ülke koduyla/);
});

test("WhatsApp target safely encodes the message", () => {
  const result = buildMessageTarget({ channel: "whatsapp", recipient: "905321234567", message: "Merhaba & nasılsın?" });
  assert.equal(result.url, "https://wa.me/905321234567?text=Merhaba%20%26%20nas%C4%B1ls%C4%B1n%3F");
});

test("email target encodes subject and body", () => {
  const result = buildMessageTarget({ channel: "email", recipient: "test@example.com", subject: "Selam & bilgi", message: "Birinci satır\\nİkinci satır" });
  assert.match(result.url, /^mailto:test@example\\.com\\?/);
  assert.match(result.url, /subject=Selam%20%26%20bilgi/);
  assert.match(result.url, /body=Birinci%20sat%C4%B1r%0A%C4%B0kinci%20sat%C4%B1r/);
});

test("email target rejects invalid recipient and blank body", () => {
  assert.throws(() => buildMessageTarget({ channel: "email", recipient: "bad", message: "test" }), /e-posta/);
  assert.throws(() => buildMessageTarget({ channel: "email", recipient: "test@example.com", message: "  " }), /boş olamaz/);
});

test("unsupported channels are rejected", () => {
  assert.throws(() => buildMessageTarget({ channel: "sms", recipient: "905321234567", message: "test" }), /Desteklenmeyen/);
});
