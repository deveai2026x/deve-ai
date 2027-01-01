(()=>{
"use strict";
const $=id=>document.getElementById(id);
const dialog=$("devCenterDialog"),open=$("devCenterOpen");
if(!dialog||!open)return;
let lastFix="",project=null;
const STORE="deve-ai-workspace-v1";
function readProjects(){try{const v=JSON.parse(localStorage.getItem(STORE)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function setTab(name){document.querySelectorAll("[data-dev-tab]").forEach(b=>b.classList.toggle("active",b.dataset.devTab===name));document.querySelectorAll(".dev-tab-panel").forEach(p=>p.classList.toggle("active",p.id==="dev-"+name+"-panel"))}
document.querySelectorAll("[data-dev-tab]").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.devTab)));
open.addEventListener("click",()=>dialog.showModal());
const composerImageGenerateBtn=$("composerImageGenerateBtn");
if(composerImageGenerateBtn)composerImageGenerateBtn.addEventListener("click",()=>{dialog.showModal();setTab("images");$("imagePrompt").focus()});
$("devCenterClose").addEventListener("click",()=>dialog.close());
$("devPreview").addEventListener("click",()=>{$("devPreviewFrame").srcdoc=$("devCode").value||"<!doctype html><html><body></body></html>"});
$("devSave").addEventListener("click",()=>{const items=readProjects();items.unshift({name:$("devProjectName").value.trim().slice(0,60)||"Adsız proje",code:$("devCode").value,updated:Date.now()});try{localStorage.setItem(STORE,JSON.stringify(items.slice(0,30)));renderSaved();}catch{$("devSavedList").textContent="Kaydedilemedi: tarayıcı depolama alanı dolu."}});
function renderSaved(){const list=$("devSavedList");list.replaceChildren();readProjects().forEach((p,i)=>{const b=document.createElement("button");b.type="button";b.textContent="Aç: "+p.name;b.addEventListener("click",()=>{$("devProjectName").value=p.name;$("devCode").value=p.code;$("devPreviewFrame").srcdoc=p.code});list.append(b)})}
$("bugAnalyze").addEventListener("click",async()=>{const code=$("bugCode").value.trim();if(!code){$("bugResult").textContent="Önce kodunu gir.";return}const b=$("bugAnalyze");b.disabled=true;b.textContent="Analiz ediliyor…";$("bugResult").textContent="Deve AI kodunu inceliyor…";$("bugApply").disabled=true;lastFix="";try{const r=await fetch("/api/bug-finder",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,language:$("bugLanguage").value})});const d=await r.json();if(!r.ok)throw Error(d.error||"Analiz başarısız");$("bugResult").textContent=d.result||"Sonuç alınamadı.";const blocks=[...String(d.result||"").matchAll(/```[^\n]*\n([\s\S]*?)\n```/g)];if(blocks.length===1){lastFix=blocks[0][1];$("bugApply").disabled=false}else if(blocks.length>1){$("bugResult").textContent+="\n\nBirden fazla kod bloğu bulundu; otomatik aktarım güvenlik için kapatıldı."}}catch(e){$("bugResult").textContent="Hata: "+e.message}finally{b.disabled=false;b.textContent="Hataları bul ve düzelt"}});
$("bugApply").addEventListener("click",()=>{if(!lastFix)return;$("devCode").value=lastFix;$("devProjectName").value="AI tarafından düzeltilen kod";setTab("workspace");$("devPreviewFrame").srcdoc=lastFix});
function normalizeAssetPath(value){
 try{
  const path=new URL(value,"https://deve-ai.local/").pathname;
  return decodeURIComponent(path).replace(/^\/+|\/+$/g,"").replace(/^\.\//,"").toLowerCase();
 }catch{return String(value||"").split(/[?#]/)[0].replace(/^\.\//,"").replace(/^\/+|\/+$/g,"").toLowerCase()}
}
function previewFiles(files){
 const entry=files.find(f=>normalizeAssetPath(f.path)==="index.html");
 if(!entry)return "<!doctype html><html><body>index.html bulunamadı</body></html>";
 const doc=new DOMParser().parseFromString(entry.content,"text/html");
 for(const file of files){
  if(normalizeAssetPath(file.path)==="index.html")continue;
  if(/\.css$/i.test(file.path)){
   const link=[...doc.querySelectorAll('link[rel="stylesheet"][href]')].find(el=>normalizeAssetPath(el.getAttribute("href"))===normalizeAssetPath(file.path));
   if(link){const style=doc.createElement("style");style.textContent=file.content;link.replaceWith(style);}
  }else if(/\.js$/i.test(file.path)){
   const script=[...doc.querySelectorAll("script[src]")].find(el=>normalizeAssetPath(el.getAttribute("src"))===normalizeAssetPath(file.path));
   if(script){const inline=doc.createElement("script");inline.textContent=file.content;script.replaceWith(inline);}
  }
 }
 return "<!doctype html>\n"+doc.documentElement.outerHTML;
}
$("websiteGenerate").addEventListener("click",async()=>{const prompt=$("websitePrompt").value.trim();if(!prompt){$("websiteStatus").textContent="Önce web sitesi tarifini yaz.";return}const b=$("websiteGenerate");b.disabled=true;b.textContent="Oluşturuluyor…";$("websiteStatus").textContent="Deve AI siteni hazırlıyor…";$("websiteResult").hidden=true;try{const r=await fetch("/api/generate-project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt})});const d=await r.json();if(!r.ok)throw Error(d.error||"Site oluşturulamadı");project=d;$("websiteName").textContent=d.name;$("websiteDescription").textContent=d.description;$("websiteFiles").textContent="Dosyalar: "+d.files.map(f=>f.path).join(" · ");$("websitePreview").srcdoc=previewFiles(d.files);$("websiteResult").hidden=false;$("websiteStatus").textContent="Web sitesi hazır. Önizleyebilir ve indirebilirsin."}catch(e){$("websiteStatus").textContent="Hata: "+e.message}finally{b.disabled=false;b.textContent="Web sitesini oluştur ✨"}});
$("imageGenerate").addEventListener("click",async()=>{
 const prompt=$("imagePrompt").value.trim();
 if(!prompt){$("imageStatus").textContent="Önce oluşturmak istediğin görseli tarif et.";return}
 const b=$("imageGenerate");b.disabled=true;b.textContent="Görsel hazırlanıyor…";$("imageStatus").textContent="Deve AI görselini oluşturuyor…";$("imageResult").hidden=true;
 const fullPrompt=$("imageKind").value+"; "+$("imageRatio").value+" oranında. Görsel isteği: "+prompt;
 try{
  const r=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:fullPrompt,aspectRatio:$("imageRatio").value})});
  const d=await r.json();if(!r.ok)throw Error(d.error||"Görsel oluşturulamadı.");
  if(!d.image||!d.image.startsWith("data:image/")||!d.image.includes(";base64,"))throw Error("Sunucudan geçerli bir görsel alınamadı.");
  $("generatedImage").src=d.image;$("imageCaption").textContent=d.caption||"Görsel hazır.";$("imageResult").hidden=false;$("imageStatus").textContent="Görsel başarıyla oluşturuldu.";
 }catch(e){$("imageStatus").textContent="Hata: "+e.message}
 finally{b.disabled=false;b.textContent="Görsel oluştur ✨"}
});
$("imageDownload").addEventListener("click",()=>{
 const src=$("generatedImage").src;if(!src.startsWith("data:image/"))return;
 const a=document.createElement("a");a.href=src;a.download="deve-ai-gorsel.png";document.body.append(a);a.click();a.remove();
});
$("websiteHtml").addEventListener("click",()=>{if(!project)return;download(new Blob([previewFiles(project.files)],{type:"text/html;charset=utf-8"}),(project.name||"deve-ai-site").replace(/[^a-z0-9-_]/gi,"-")+".html")});
$("websiteZip").addEventListener("click",async()=>{if(!project||!window.JSZip){$("websiteStatus").textContent="ZIP aracı yüklenemedi. Sayfayı yenileyip tekrar dene.";return}const zip=new JSZip();project.files.forEach(f=>zip.file(f.path,f.content));const blob=await zip.generateAsync({type:"blob"});download(blob,(project.name||"deve-ai-site").replace(/[^a-z0-9-_]/gi,"-")+".zip")});
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
renderSaved();
})();