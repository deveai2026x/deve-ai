
(() => {
  const modal=document.getElementById("projectBuilderModal");
  if(!modal)return;
  const openBtn=document.getElementById("projectBuilderBtn");
  const closeBtn=document.getElementById("projectBuilderClose");
  const form=document.getElementById("projectBuilderForm");
  const promptEl=document.getElementById("projectPrompt");
  const status=document.getElementById("projectBuilderStatus");
  const generateBtn=document.getElementById("projectGenerateBtn");
  const result=document.getElementById("projectResult");
  const nameEl=document.getElementById("projectName");
  const descriptionEl=document.getElementById("projectDescription");
  const fileList=document.getElementById("projectFileList");
  const frame=document.getElementById("projectPreviewFrame");
  let currentProject=null;
  function close(){modal.hidden=true;}
  openBtn?.addEventListener("click",()=>{modal.hidden=false;promptEl.focus();});
  closeBtn?.addEventListener("click",close);
  modal.addEventListener("click",event=>{if(event.target===modal)close();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!modal.hidden)close();});

  function findFile(files,path){
    const normalized=path.replace(/^\.\//,"").replace(/\\/g,"/");
    return files.find(file=>file.path===normalized)||files.find(file=>file.path.split("/").pop()===normalized.split("/").pop());
  }
  function makePreview(files){
    const main=findFile(files,"index.html");
    const parser=new DOMParser();
    const doc=parser.parseFromString(main.content,"text/html");
    doc.querySelectorAll('link[rel="stylesheet"][href]').forEach(link=>{
      const file=findFile(files,link.getAttribute("href"));
      if(file){const style=doc.createElement("style");style.textContent=file.content;link.replaceWith(style);}
    });
    doc.querySelectorAll("script[src]").forEach(script=>{
      const file=findFile(files,script.getAttribute("src"));
      if(file){const inline=doc.createElement("script");inline.textContent=file.content;script.replaceWith(inline);}
    });
    return "<!doctype html>\n"+doc.documentElement.outerHTML;
  }
  function downloadBlob(blob,name){
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function safeName(value){return String(value||"deve-ai-projesi").toLowerCase().replace(/[^a-z0-9ğüşöçıİ-]+/gi,"-").replace(/^-+|-+$/g,"").slice(0,50)||"deve-ai-projesi";}
  function renderProject(project){
    currentProject=project;nameEl.textContent=project.name;descriptionEl.textContent=project.description||"Projen hazır. Önizleyebilir veya indirebilirsin.";
    fileList.replaceChildren();
    project.files.forEach(file=>{const item=document.createElement("div");item.className="project-file";item.textContent="▤ "+file.path;fileList.append(item);});
    frame.srcdoc=makePreview(project.files);
    result.hidden=false;
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const prompt=promptEl.value.trim();if(!prompt)return;
    generateBtn.disabled=true;generateBtn.textContent="Oluşturuluyor…";status.textContent="Deve AI projeyi planlıyor ve dosyaları yazıyor…";result.hidden=true;
    try{
      const response=await fetch("/api/generate-project",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"Proje oluşturulamadı.");
      if(!Array.isArray(data.files)||!data.files.length)throw new Error("Proje dosyaları alınamadı.");
      renderProject(data);status.textContent="Proje hazır. Önizleme çalışıyor; ZIP veya HTML olarak indirebilirsin.";
    }catch(error){status.textContent="Hata: "+error.message;}
    finally{generateBtn.disabled=false;generateBtn.textContent="Projeyi oluştur ✨";}
  });
  document.getElementById("projectDownloadHtml").addEventListener("click",()=>{
    if(!currentProject)return;
    const html=makePreview(currentProject.files);
    downloadBlob(new Blob([html],{type:"text/html;charset=utf-8"}),safeName(currentProject.name)+".html");
  });
  document.getElementById("projectDownloadZip").addEventListener("click",async()=>{
    if(!currentProject)return;
    if(!window.JSZip){status.textContent="ZIP aracı yüklenemedi. Sayfayı yenileyip tekrar dene.";return;}
    const button=document.getElementById("projectDownloadZip");button.disabled=true;button.textContent="Hazırlanıyor…";
    try{
      const zip=new JSZip();currentProject.files.forEach(file=>zip.file(file.path,file.content));
      const blob=await zip.generateAsync({type:"blob"});
      downloadBlob(blob,safeName(currentProject.name)+".zip");
      status.textContent="ZIP dosyası hazır.";
    }catch(error){status.textContent="ZIP oluşturulamadı: "+error.message;}
    finally{button.disabled=false;button.textContent="ZIP indir";}
  });
})();
