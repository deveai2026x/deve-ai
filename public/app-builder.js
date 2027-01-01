(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("appBuilderDialog");
  if (!dialog) return;
  let currentProject = null;
  $("appBuilderOpen").addEventListener("click", () => dialog.showModal());
  $("appBuilderClose").addEventListener("click", () => dialog.close());

  function normalizeLocalPath(value) {
    return value.startsWith("./") ? value.slice(2) : value;
  }
  function isExternal(value) {
    return value.startsWith("http://") || value.startsWith("https://") || value.startsWith("//") || value.startsWith("data:");
  }
  function buildPreview(files) {
    const entry = files.find(file => file.path.toLowerCase() === "index.html");
    if (!entry) throw new Error("Projede index.html bulunamadı.");
    const doc = new DOMParser().parseFromString(entry.content, "text/html");
    const byPath = new Map(files.map(file => [normalizeLocalPath(file.path), file.content]));
    for (const link of [...doc.querySelectorAll('link[rel~="stylesheet"][href]')]) {
      const href = link.getAttribute("href") || "";
      const local = byPath.get(normalizeLocalPath(href));
      if (local !== undefined && !isExternal(href)) {
        const style = doc.createElement("style");
        style.textContent = local;
        link.replaceWith(style);
      }
    }
    for (const script of [...doc.querySelectorAll("script[src]")]) {
      const src = script.getAttribute("src") || "";
      const local = byPath.get(normalizeLocalPath(src));
      if (local !== undefined && !isExternal(src)) {
        const inline = doc.createElement("script");
        inline.textContent = local;
        script.replaceWith(inline);
      }
    }
    return "<!doctype html>\n" + doc.documentElement.outerHTML;
  }

  function safeFileName(name, extension) {
    const base = String(name || "deve-ai-proje").normalize("NFKD")
      .replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "deve-ai-proje";
    return base + extension;
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  $("appBuilderGenerate").addEventListener("click", async () => {
    const prompt = $("appBuilderPrompt").value.trim();
    const type = $("appBuilderType").value;
    const status = $("appBuilderStatus");
    const button = $("appBuilderGenerate");
    if (!prompt) { status.textContent = "Önce ne oluşturmak istediğini yaz."; return; }
    button.disabled = true;
    button.textContent = "Oluşturuluyor…";
    status.textContent = "Deve AI projenin dosyalarını hazırlıyor…";
    $("appBuilderResult").hidden = true;
    try {
      const response = await fetch("/api/generate-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, type })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Proje oluşturulamadı.");
      const preview = buildPreview(data.files);
      currentProject = { ...data, preview };
      $("appBuilderName").textContent = data.name;
      $("appBuilderDescription").textContent = data.description;
      $("appBuilderFiles").textContent = "Dosyalar: " + data.files.map(file => file.path).join(" · ");
      $("appBuilderPreview").srcdoc = preview;
      $("appBuilderResult").hidden = false;
      status.textContent = "Proje hazır! Canlı önizleyebilir, HTML veya ZIP indirebilirsin.";
    } catch (error) {
      status.textContent = "Hata: " + error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Oluştur ✨";
    }
  });

  $("appBuilderHtml").addEventListener("click", () => {
    if (!currentProject) return;
    download(new Blob([currentProject.preview], { type: "text/html;charset=utf-8" }), safeFileName(currentProject.name, ".html"));
  });
  $("appBuilderZip").addEventListener("click", async () => {
    const status = $("appBuilderStatus");
    if (!currentProject) return;
    if (!window.JSZip) { status.textContent = "ZIP aracı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile."; return; }
    const button = $("appBuilderZip");
    button.disabled = true;
    try {
      const zip = new JSZip();
      currentProject.files.forEach(file => zip.file(file.path, file.content));
      const blob = await zip.generateAsync({ type: "blob" });
      download(blob, safeFileName(currentProject.name, ".zip"));
      status.textContent = "ZIP dosyan hazır.";
    } catch {
      status.textContent = "ZIP hazırlanırken hata oluştu.";
    } finally {
      button.disabled = false;
    }
  });
})();
