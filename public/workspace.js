(() => {
"use strict";
const $ = id => document.getElementById(id);
const trigger = $("openDevCenter");
if (!trigger) return;

const overlay = document.createElement("section");
overlay.id = "devCenter";
overlay.className = "dev-center";
overlay.innerHTML = '<div class="dev-shell" role="dialog" aria-modal="true" aria-label="Deve AI Geliştirme Merkezi"><div class="dev-head"><div><h2>⌘ Deve AI Geliştirme Merkezi</h2><p>Projelerini oluştur, kodla, test et ve yönet.</p></div><button class="dev-close" id="devClose" type="button">Kapat ✕</button></div><nav class="dev-tabs"><button class="dev-tab active" data-tab="workspace" type="button">AI Workspace</button><button class="dev-tab" data-tab="bugs" type="button">Bug Finder</button><button class="dev-tab" data-tab="projects" type="button">Project Center</button><button class="dev-tab" data-tab="website" type="button">AI Web Sitesi</button></nav><section class="dev-body active" id="dev-workspace"><div class="workspace-layout"><div class="editor-pane"><div class="pane-toolbar"><strong id="currentProjectName">Yeni proje</strong><div class="pane-actions"><button class="dev-btn" id="saveProject" type="button">Kaydet</button><button class="dev-btn primary" id="runPreview" type="button">▶ Önizle</button></div></div><textarea id="devCode" spellcheck="false" aria-label="HTML kod editörü"></textarea></div><div class="preview-pane"><div class="pane-toolbar"><strong>Canlı önizleme</strong><span id="previewStatus">Hazır</span></div><iframe id="devPreview" title="Proje canlı önizlemesi" sandbox="allow-scripts"></iframe></div></div></section><section class="dev-body" id="dev-bugs"><div class="bug-pane"><strong>AI ile kod hatalarını bul</strong><p style="color:#a99fbe">Kodunu analiz et; sorunları açıkla ve düzeltilmiş sürümü hazırla.</p><div class="pane-actions"><label for="bugLanguage">Dil:</label><select id="bugLanguage" class="dev-btn"><option>HTML/CSS/JavaScript</option><option>JavaScript</option><option>TypeScript</option><option>Python</option><option>Java</option><option>C#</option><option>SQL</option><option>Diğer</option></select><button class="dev-btn primary" id="analyzeBugs" type="button">Hataları tara</button></div><textarea id="bugCode" spellcheck="false" placeholder="Kontrol edilecek kodu buraya yapıştır..."></textarea><div class="bug-result" id="bugResult" aria-live="polite">Analiz sonucu burada görünecek.</div><div class="pane-actions"><button class="dev-btn" id="applyFix" type="button" disabled>Düzeltilmiş kodu Workspace alanına aktar</button></div></div></section><section class="dev-body" id="dev-projects"><div class="project-pane"><strong>Projelerin</strong><p style="color:#a99fbe">Projeler bu tarayıcıda saklanır.</p><div class="project-create"><input id="newProjectName" placeholder="Proje adı" maxlength="60"><button class="dev-btn primary" id="createProject" type="button">＋ Yeni proje</button></div><div class="project-list" id="projectList"></div></div></section><section class="dev-body" id="dev-website"><div class="project-pane"><strong>🌐 AI Web Sitesi Oluşturucu</strong><p style="color:#a99fbe">Bir açıklama yaz; Deve AI web siteni oluşturup canlı önizleme ve HTML/ZIP indirme seçenekleri sunsun.</p><div class="project-actions"><button class="dev-btn primary" id="openWebsiteBuilder" type="button">Web sitesi oluşturmaya başla ✨</button></div></div></section></div>';
document.body.append(overlay);

const sample = "<!doctype html>\n<html lang='tr'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>İlk Projem</title><style>body{font-family:Arial;padding:32px;background:#f3f0fa;color:#24183b}button{padding:10px 16px;border:0;border-radius:8px;background:#7952b8;color:white;cursor:pointer}</style></head><body><h1>Merhaba Deve AI! 🐪</h1><p>İlk web projen hazır. Kodu değiştirip önizleyebilirsin.</p><button id='demo'>Bana tıkla</button><script>document.getElementById('demo').onclick=()=>document.querySelector('p').textContent='Buton çalışıyor! 🎉';</script></body></html>";
const KEY = "deve-ai-projects-v1";
let projects = loadProjects();
let activeId = null;
let lastFixed = "";
let previewTimer = null;

function loadProjects() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value.filter(p => p && typeof p.id === "string" && typeof p.name === "string" && typeof p.code === "string") : [];
  } catch { return []; }
}
function persist(nextProjects) {
  try {
    localStorage.setItem(KEY, JSON.stringify(nextProjects));
    return true;
  } catch {
    alert("Projeler kaydedilemedi. Tarayıcı depolama alanı dolu veya kapalı olabilir; mevcut kayıtlar korunuyor.");
    return false;
  }
}
function preview() {
  $("devPreview").srcdoc = $("devCode").value || "<!doctype html><html><body></body></html>";
  $("previewStatus").textContent = "Önizleme güncellendi";
}
function schedulePreview() {
  $("previewStatus").textContent = "Önizleme hazırlanıyor…";
  clearTimeout(previewTimer);
  previewTimer = setTimeout(preview, 350);
}
function tab(name) {
  overlay.querySelectorAll(".dev-tab").forEach(button => button.classList.toggle("active", button.dataset.tab === name));
  overlay.querySelectorAll(".dev-body").forEach(panel => panel.classList.toggle("active", panel.id === "dev-" + name));
  if (name === "projects") renderProjects();
}
function openProject(id) {
  const project = projects.find(item => item.id === id);
  if (!project) return;
  activeId = id;
  $("currentProjectName").textContent = project.name;
  $("devCode").value = project.code;
  preview();
  tab("workspace");
}
function createProject(name, code = sample) {
  const project = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: String(name || "Adsız proje").trim().slice(0, 60) || "Adsız proje", code, updated: Date.now() };
  const next = [project, ...projects];
  if (!persist(next)) return false;
  projects = next;
  activeId = project.id;
  $("currentProjectName").textContent = project.name;
  $("devCode").value = code;
  preview();
  renderProjects();
  tab("workspace");
  return true;
}
function saveProject() {
  const current = projects.find(item => item.id === activeId);
  if (!current) {
    createProject($("currentProjectName").textContent, $("devCode").value);
    return;
  }
  const next = projects.map(item => item.id === activeId ? { ...item, code: $("devCode").value, updated: Date.now() } : item);
  if (!persist(next)) return;
  projects = next;
  renderProjects();
  $("previewStatus").textContent = "Kaydedildi ✓";
}
function renderProjects() {
  const list = $("projectList");
  list.replaceChildren();
  if (!projects.length) { list.textContent = "Henüz proje yok."; return; }
  projects.forEach(project => {
    const card = document.createElement("article");
    card.className = "project-card";
    const title = document.createElement("strong");
    title.textContent = project.name;
    const date = document.createElement("small");
    date.textContent = "Son kayıt: " + new Date(project.updated || Date.now()).toLocaleString("tr-TR");
    const actions = document.createElement("div");
    actions.className = "project-actions";
    const open = document.createElement("button");
    open.className = "dev-btn primary"; open.type = "button"; open.textContent = "Aç";
    open.onclick = () => openProject(project.id);
    const rename = document.createElement("button");
    rename.className = "dev-btn"; rename.type = "button"; rename.textContent = "Yeniden adlandır";
    rename.onclick = () => {
      const value = prompt("Yeni proje adı:", project.name);
      if (!value || !value.trim()) return;
      const next = projects.map(item => item.id === project.id ? { ...item, name: value.trim().slice(0, 60), updated: Date.now() } : item);
      if (!persist(next)) return;
      projects = next;
      if (activeId === project.id) $("currentProjectName").textContent = next.find(item => item.id === project.id).name;
      renderProjects();
    };
    const remove = document.createElement("button");
    remove.className = "dev-btn"; remove.type = "button"; remove.textContent = "Sil";
    remove.onclick = () => {
      if (!confirm('"' + project.name + '" projesi silinsin mi?')) return;
      const next = projects.filter(item => item.id !== project.id);
      if (!persist(next)) return;
      projects = next;
      if (activeId === project.id) {
        activeId = null;
        $("currentProjectName").textContent = "Yeni proje";
        $("devCode").value = sample;
        preview();
      }
      renderProjects();
    };
    actions.append(open, rename, remove);
    card.append(title, date, actions);
    list.append(card);
  });
}

trigger.onclick = () => overlay.classList.add("open");
$("devClose").onclick = () => overlay.classList.remove("open");
overlay.addEventListener("click", event => { if (event.target === overlay) overlay.classList.remove("open"); });
document.addEventListener("keydown", event => { if (event.key === "Escape") overlay.classList.remove("open"); });
overlay.querySelectorAll(".dev-tab").forEach(button => button.onclick = () => tab(button.dataset.tab));
$("runPreview").onclick = preview;
$("devCode").addEventListener("input", schedulePreview);
$("saveProject").onclick = saveProject;
$("createProject").onclick = () => { if (createProject($("newProjectName").value)) $("newProjectName").value = ""; };
$("openWebsiteBuilder").onclick = () => { const builder = $("projectBuilderBtn"); if (builder) builder.click(); };
$("newProjectName").onkeydown = event => { if (event.key === "Enter") $("createProject").click(); };

$("analyzeBugs").onclick = async () => {
  const code = $("bugCode").value.trim();
  if (!code) { $("bugResult").textContent = "Önce kontrol edilecek kodu gir."; return; }
  const button = $("analyzeBugs");
  button.disabled = true;
  button.textContent = "Taranıyor…";
  $("bugResult").textContent = "Deve AI kodunu inceliyor…";
  $("applyFix").disabled = true;
  lastFixed = "";
  try {
    const response = await fetch("/api/bug-finder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, language: $("bugLanguage").value })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Analiz başarısız.");
    const resultText = String(data.result || "");
    $("bugResult").textContent = resultText || "Analiz sonucu alınamadı.";
    const blocks = [...resultText.matchAll(/```[^\n]*\n([\s\S]*?)\n```/g)];
    if (blocks.length === 1 && blocks[0][1].trim()) {
      lastFixed = blocks[0][1].replace(/\n$/, "");
      $("applyFix").disabled = false;
    } else if (blocks.length > 1) {
      $("bugResult").textContent += "\n\nGüvenlik için otomatik aktarım kapatıldı: yanıtta birden fazla kod bloğu var. Düzeltilmiş kodu tek kod bloğu olarak isteyip tekrar tara.";
    } else {
      $("bugResult").textContent += "\n\nOtomatik aktarım için tek ve açık bir kod bloğu bulunamadı.";
    }
  } catch (error) {
    $("bugResult").textContent = "Hata: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Hataları tara";
  }
};
$("applyFix").onclick = () => {
  if (!lastFixed) return;
  $("devCode").value = lastFixed;
  activeId = null;
  $("currentProjectName").textContent = "AI tarafından düzeltilen kod";
  preview();
  tab("workspace");
};
if (projects.length) openProject(projects[0].id);
else createProject("İlk projem", sample);
renderProjects();
})();