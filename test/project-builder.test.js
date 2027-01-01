import test from "node:test";
import assert from "node:assert/strict";
import { buildProjectRequest, normalizeProject } from "../src/project-builder.js";

test("builds a typed application-generation request", () => {
  const request = buildProjectRequest({ prompt: "Bir yarış oyunu yap", type: "game2d" });
  assert.match(request.systemInstruction.parts[0].text, /playable 2D browser game/i);
  assert.equal(request.contents[0].parts[0].text.includes("Bir yarış oyunu yap"), true);
  assert.equal(request.generationConfig.responseMimeType, "application/json");
});

test("rejects unsupported project types", () => {
  assert.throws(() => buildProjectRequest({ prompt: "x", type: "backend" }), error => error.status === 400);
});

test("normalizes project paths and drops traversal or duplicate entries", () => {
  const result = normalizeProject({
    name: "Demo",
    files: [
      { path: "index.html", content: "<h1>Hi</h1>" },
      { path: "../secret.txt", content: "bad" },
      { path: "assets\\main.js", content: "console.log(1)" },
      { path: "assets/main.js", content: "duplicate" }
    ]
  });
  assert.deepEqual(result.files.map(file => file.path), ["index.html", "assets/main.js"]);
});

test("requires a root index.html and enforces output size", () => {
  assert.throws(() => normalizeProject({ files: [{ path: "src/index.html", content: "x" }] }), error => error.status === 502);
  assert.throws(() => normalizeProject({ files: [{ path: "index.html", content: "x".repeat(400001) }] }), error => error.status === 413);
});

test("drops absolute and traversal paths", () => {
  const result = normalizeProject({ files: [
    { path: "index.html", content: "ok" },
    { path: "/etc/passwd", content: "no" },
    { path: "C:/Windows/a", content: "no" },
    { path: "safe/../bad.js", content: "no" }
  ] });
  assert.deepEqual(result.files.map(file => file.path), ["index.html"]);
});
