const PROJECT_TYPES = new Set(["website", "webapp", "game2d", "game3d"]);

const TYPE_GUIDANCE = {
  website: "Create a polished responsive website with navigation and meaningful sections.",
  webapp: "Create a functional browser web application with real client-side interactions, state, validation, and useful empty/error states.",
  game2d: "Create a playable 2D browser game with a start/restart flow, keyboard and touch controls, score, collision/game rules, and clear win/lose states.",
  game3d: "Create a playable 3D browser game using a browser-compatible 3D library loaded from a public CDN when needed. Include start/restart, controls, objective, and graceful fallback if WebGL is unavailable."
};

export function buildProjectRequest({ prompt, type = "website" }) {
  if (!PROJECT_TYPES.has(type)) {
    const error = new Error("Geçersiz proje türü.");
    error.status = 400;
    throw error;
  }
  return {
    systemInstruction: {
      parts: [{
        text: [
          "You are Deve AI Application Builder. Return ONLY valid JSON with shape {name:string,description:string,files:[{path:string,content:string}]}.",
          TYPE_GUIDANCE[type],
          "Produce a complete, runnable browser project. A root index.html is mandatory. Use plain HTML, CSS and JavaScript unless the request clearly benefits from a CDN library. Keep local file paths relative to the project root.",
          "Write the project name and description in Turkish unless the user requests another language. Use semantic accessible markup, responsive mobile-first layout, functional buttons and controls, and polished visual design. Implement the requested behavior rather than mock buttons.",
          "Do not invent a backend, account system, database, payment, external API integration, or server capability. If a feature requires a backend or secret, explain this limitation and provide a safe front-end demo instead.",
          "For games, make the game genuinely playable and include touch controls for mobile where relevant. Avoid placeholder screens.",
          "Maximum 20 files and 400000 total characters. Include all referenced local CSS and JavaScript files. Do not use Markdown fences or prose outside JSON."
        ].join(" ")
      }]
    },
    contents: [{ role: "user", parts: [{ text: "Project type: " + type + "\nUser request: " + prompt }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.25, maxOutputTokens: 12288 }
  };
}

export function normalizeProject(project) {
  if (!project || typeof project !== "object" || !Array.isArray(project.files)) {
    const error = new Error("Geçerli proje dosyaları alınamadı.");
    error.status = 502;
    throw error;
  }
  const files = [];
  const seen = new Set();
  for (const file of project.files.slice(0, 20)) {
    const rawPath = String(file?.path || "").split(String.fromCharCode(92)).join("/");
    const parts = rawPath.split("/");
    if (!rawPath || rawPath.startsWith("/") || parts.some(part => !part || part === "." || part === "..") || /^[a-z]+:/i.test(rawPath)) continue;
    const normalized = parts.join("/");
    if (seen.has(normalized.toLowerCase())) continue;
    seen.add(normalized.toLowerCase());
    files.push({ path: normalized, content: String(file?.content || "") });
  }
  if (!files.some(file => file.path.toLowerCase() === "index.html")) {
    const error = new Error("Projede kök dizinde index.html bulunamadı.");
    error.status = 502;
    throw error;
  }
  if (files.reduce((total, file) => total + file.content.length, 0) > 400000) {
    const error = new Error("Proje çok büyük. Daha küçük bir istekle tekrar dene.");
    error.status = 413;
    throw error;
  }
  return {
    name: String(project.name || "Deve AI Projesi").slice(0, 80),
    description: String(project.description || "").slice(0, 600),
    files
  };
}
