import test from "node:test";
import assert from "node:assert/strict";
import {
  getModelChain,
  getThinkingLevel,
  normalizeHistory,
  buildChatRequest
} from "../src/ai-service.js";

test("uses the configured primary and fallback model once each", () => {
  assert.deepEqual(
    getModelChain({ GEMINI_CHAT_MODEL: "primary", GEMINI_FALLBACK_MODEL: "backup" }),
    ["primary", "backup"]
  );
  assert.deepEqual(
    getModelChain({ GEMINI_CHAT_MODEL: "same", GEMINI_FALLBACK_MODEL: "same" }),
    ["same"]
  );
});

test("uses supported reasoning levels and rejects MINIMAL", () => {
  assert.equal(getThinkingLevel(false, {}), "MEDIUM");
  assert.equal(getThinkingLevel(true, {}), "HIGH");
  assert.equal(getThinkingLevel(false, { GEMINI_CHAT_THINKING_LEVEL: "LOW" }), "LOW");
  assert.equal(getThinkingLevel(false, { GEMINI_CHAT_THINKING_LEVEL: "MINIMAL" }), "MEDIUM");
});

test("normalizes roles and bounds history", () => {
  const result = normalizeHistory([
    { role: "system", text: "ignore" },
    { role: "user", text: " hello " },
    { role: "assistant", text: "world" }
  ]);
  assert.deepEqual(result, [
    { role: "user", parts: [{ text: "hello" }] },
    { role: "model", parts: [{ text: "world" }] }
  ]);
  assert.equal(normalizeHistory([{ role: "user", text: "x".repeat(20) }], {
    totalCharLimit: 5, singleCharLimit: 20
  })[0].parts[0].text.length, 5);
});

test("builds reasoning-first chat requests and keeps fallback settings compatible", () => {
  const args = {
    messages: [],
    prompt: "Solve this",
    codingMode: false,
    env: { GEMINI_CHAT_MODEL: "primary", GEMINI_FALLBACK_MODEL: "backup" }
  };
  const primary = buildChatRequest({ ...args, model: "primary" });
  const fallback = buildChatRequest({ ...args, model: "backup" });
  assert.equal(primary.generationConfig.thinkingConfig.thinkingLevel, "MEDIUM");
  assert.equal(fallback.generationConfig.thinkingConfig, undefined);
  assert.equal(primary.generationConfig.maxOutputTokens, 2048);
});

test("uses stronger reasoning and larger output budget for coding mode", () => {
  const request = buildChatRequest({
    messages: [], prompt: "Fix code", codingMode: true, model: "gemini-3.8-flash", env: {}
  });
  assert.equal(request.generationConfig.thinkingConfig.thinkingLevel, "HIGH");
  assert.equal(request.generationConfig.maxOutputTokens, 8192);
});

test("rejects oversized images and only accepts supported image types", () => {
  assert.throws(() => buildChatRequest({
    messages: [], prompt: "inspect",
    image: { mimeType: "image/png", data: "x".repeat(10_000_004) },
    model: "gemini-3.8-flash", env: {}
  }), error => error.status === 413);
});

test("accepts a valid compressed browser image payload", () => {
  const request = buildChatRequest({
    messages: [],
    prompt: "What is in this picture?",
    image: { mimeType: "image/jpeg", data: "data:image/jpeg;base64,aGVsbG8=" },
    model: "gemini-3.8-flash",
    env: {}
  });
  const parts = request.contents[0].parts;
  assert.equal(parts[0].text, "What is in this picture?");
  assert.deepEqual(parts[1].inlineData, { mimeType: "image/jpeg", data: "aGVsbG8=" });
});

test("rejects unsupported and malformed image payloads with client errors", () => {
  assert.throws(() => buildChatRequest({
    messages: [], prompt: "inspect",
    image: { mimeType: "image/gif", data: "R0lGODlh" },
    model: "gemini-3.8-flash", env: {}
  }), error => error.status === 415);

  assert.throws(() => buildChatRequest({
    messages: [], prompt: "inspect",
    image: { mimeType: "image/png", data: "not base64!" },
    model: "gemini-3.8-flash", env: {}
  }), error => error.status === 400);

  assert.throws(() => buildChatRequest({
    messages: [], prompt: "inspect",
    image: { mimeType: "image/jpeg", data: "data:image/png;base64,aGVsbG8=" },
    model: "gemini-3.8-flash", env: {}
  }), error => error.status === 400);
});

test("keeps the newest valid history entries in their original order", () => {
  const messages = Array.from({ length: 10 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    text: String(i)
  }));
  const result = normalizeHistory(messages);
  assert.equal(result.length, 8);
  assert.equal(result[0].parts[0].text, "2");
  assert.equal(result[7].parts[0].text, "9");
});

test("keeps Deve AI identity and coding-mode safety instructions", () => {
  const chat = buildChatRequest({
    messages: [], prompt: "Selam", model: "gemini-3.8-flash", env: {}
  });
  const coding = buildChatRequest({
    messages: [], prompt: "Write code", codingMode: true, model: "gemini-3.8-flash", env: {}
  });
  assert.match(chat.systemInstruction.parts[0].text, /Deve AI/);
  assert.match(chat.systemInstruction.parts[0].text, /güncel araştırma yaptığını iddia etme/);
  assert.match(coding.systemInstruction.parts[0].text, /test edilmediğini gizleme/);
});
