const form=document.getElementById("chatForm");
const input=document.getElementById("chatInput");
const messagesEl=document.getElementById("messages");
const welcome=document.getElementById("welcome");
const sendBtn=document.getElementById("sendBtn");
const imageInput=document.getElementById("imageInput");
const imagePreview=document.getElementById("imagePreview");
const previewImg=document.getElementById("previewImg");
let selectedImage=null;
let codingMode=false;
const codingModeBtn=document.getElementById("codingModeBtn");
if(codingModeBtn){
  codingModeBtn.addEventListener("click",()=>{
    codingMode=!codingMode;
    const chat=activeChat();
    if(chat){chat.codingMode=codingMode;saveChats();}
    syncCodingModeUI();
  });
}
const chatList=document.getElementById("chatList");
const sidebar=document.getElementById("sidebar");
const STORAGE_KEY="deve-ai-chats-v1";
let chats=loadChats();
let activeId=chats[0]?.id||null;

function loadChats(){
  try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");}catch{return [];}
}
function saveChats(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(chats));}
  catch{addNotice("Sohbet kaydedilemedi: tarayıcı depolama alanı dolu. Eski sohbetlerden bazılarını silebilirsin.","error");}
}
function makeChat(){
  const chat={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),title:"Yeni sohbet",messages:[],codingMode:false,updated:Date.now()};
  chats.unshift(chat);activeId=chat.id;codingMode=false;saveChats();renderAll();input.focus();
}
function activeChat(){return chats.find(c=>c.id===activeId);}
function syncCodingModeUI(){
  if(codingModeBtn){
    codingModeBtn.classList.toggle("active",codingMode);
    codingModeBtn.setAttribute("aria-pressed",String(codingMode));
    const label=codingModeBtn.querySelector("span");
    if(label)label.textContent=codingMode?"Kodlama açık":"Kodlama modu";
  }
  const status=document.getElementById("codingModeStatus");
  if(status)status.textContent=codingMode?"Bu sohbette kodlama modu etkin":"";
}
function titleFrom(text){return String(text||"Yeni sohbet").replace(/\s+/g," ").slice(0,34)||"Yeni sohbet";}
function renderList(){
  chatList.replaceChildren();
  chats.forEach(chat=>{
    const row=document.createElement("div");row.className="chat-item";
    const open=document.createElement("button");open.className="chat-open"+(chat.id===activeId?" active":"");open.textContent=chat.title||"Yeni sohbet";open.title=chat.title;
    open.addEventListener("click",()=>{activeId=chat.id;codingMode=chat.codingMode===true;renderAll();sidebar.classList.remove("open");});
    const del=document.createElement("button");del.className="delete-chat";del.textContent="×";del.title="Sohbeti sil";
    del.addEventListener("click",()=>{chats=chats.filter(c=>c.id!==chat.id);if(activeId===chat.id){activeId=chats[0]?.id||null;codingMode=activeChat()?.codingMode===true;}saveChats();if(!chats.length)makeChat();else renderAll();});
    row.append(open,del);chatList.append(row);
  });
}
function renderMessages(){
  messagesEl.replaceChildren();
  const chat=activeChat();
  const list=chat?.messages||[];
  welcome.style.display=list.length?"none":"block";
  list.forEach(message=>drawMessage(message));
  messagesEl.scrollTop=messagesEl.scrollHeight;
}
function renderMessageText(container,content){
  const source=String(content||"");
  const pattern=/```([\w+#.-]*)\n([\s\S]*?)```/g;
  let cursor=0,match;
  while((match=pattern.exec(source))){
    if(match.index>cursor){
      const plain=document.createElement("div");plain.className="message-text";
      plain.textContent=source.slice(cursor,match.index);container.append(plain);
    }
    const block=document.createElement("div");block.className="code-block";
    const bar=document.createElement("div");bar.className="code-block-bar";
    const language=document.createElement("span");language.textContent=match[1]||"Kod";
    const copy=document.createElement("button");copy.type="button";copy.className="copy-code-btn";copy.textContent="Kodu kopyala";
    const code=document.createElement("code");code.textContent=match[2].replace(/\n$/,"");
    copy.addEventListener("click",async()=>{
      try{
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent="Kopyalandı ✓";
        setTimeout(()=>{copy.textContent="Kodu kopyala";},1400);
      }catch{copy.textContent="Kopyalanamadı";}
    });
    bar.append(language,copy);
    const pre=document.createElement("pre");pre.append(code);
    block.append(bar,pre);container.append(block);
    cursor=pattern.lastIndex;
  }
  if(cursor<source.length||!cursor){
    const plain=document.createElement("div");plain.className="message-text";
    plain.textContent=source.slice(cursor);container.append(plain);
  }
}
function drawMessage(message){
  const el=document.createElement("div");el.className="msg "+(message.role==="user"?"user":message.role==="error"?"error":"bot");
  if(message.text)renderMessageText(el,message.text);
  if(message.image){const img=document.createElement("img");img.className="msg-image";img.src=message.image;img.alt="Sohbetteki görsel";el.append(img);}
  if(Array.isArray(message.sources)&&message.sources.length){
    const sourceBox=document.createElement("div");sourceBox.className="message-sources";
    const heading=document.createElement("strong");heading.textContent="Kaynaklar";sourceBox.append(heading);
    message.sources.forEach(source=>{
      try{
        const url=new URL(source.url);
        if(!["https:","http:"].includes(url.protocol))return;
        const link=document.createElement("a");link.href=url.href;link.target="_blank";link.rel="noopener noreferrer";link.textContent=source.title||url.hostname;sourceBox.append(link);
      }catch{}
    });
    if(sourceBox.querySelector("a"))el.append(sourceBox);
  }
  messagesEl.append(el);messagesEl.scrollTop=messagesEl.scrollHeight;
}
function addMessage(text,role="assistant",image=null,sources=[]){
  const chat=activeChat()||createIfNeeded();
  const message={role,text:String(text||""),...(image?{image}:{}),...(sources?.length?{sources}:{})};
  chat.messages.push(message);chat.updated=Date.now();
  if(chat.title==="Yeni sohbet"&&(text||image))chat.title=titleFrom(text||"Görsel sohbeti");
  saveChats();renderList();welcome.style.display="none";drawMessage(message);
}
function createIfNeeded(){makeChat();return activeChat();}
function compressImage(dataUrl,maxSide=1280,quality=.82){
  return new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>{
      const scale=Math.min(1,maxSide/Math.max(img.width,img.height));
      const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      resolve(canvas.toDataURL("image/jpeg",quality));
    };img.onerror=reject;img.src=dataUrl;
  });
}
function readFile(file){
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
}
function showSelectedImage(data){selectedImage=data;previewImg.src=data;imagePreview.hidden=false;}
function clearSelectedImage(){selectedImage=null;imageInput.value="";imagePreview.hidden=true;previewImg.removeAttribute("src");}
imageInput.addEventListener("change",async()=>{
  const file=imageInput.files?.[0];if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)){addNotice("PNG, JPG veya WEBP görsel seçebilirsin.");imageInput.value="";return;}
  if(file.size>8*1024*1024){addNotice("Görsel en fazla 8 MB olabilir.");imageInput.value="";return;}
  try{showSelectedImage(await compressImage(await readFile(file)));}catch{addNotice("Görsel okunamadı. Başka bir görsel dene.");}
});
document.getElementById("removeImageBtn").addEventListener("click",clearSelectedImage);

function addNotice(text,kind="error"){drawMessage({role:kind,text});}
function renderAll(){syncCodingModeUI();renderList();renderMessages();}
async function send(text){
  const value=String(text||"").trim();
  if((!value&&!selectedImage)||sendBtn.disabled)return;
  const image=selectedImage;
  if(typeof recognition!=="undefined"&&recognition&&listening)stopSpeechInput();
  speechBaseText="";interimText="";
  addMessage(value||(image?"Bu görselde ne var?":""),"user",image);
  clearSelectedImage();input.value="";sendBtn.disabled=true;sendBtn.textContent="…";
  const waiting=document.createElement("div");waiting.className="msg bot";waiting.textContent="Deve AI düşünüyor…";messagesEl.append(waiting);messagesEl.scrollTop=messagesEl.scrollHeight;
  try{
    const chat=activeChat();
    const history=(chat?.messages||[]).filter(m=>m.role==="user"||m.role==="assistant").slice(0,-1).map(m=>({role:m.role,text:m.text}));
    const body={messages:history,prompt:value||"Bu görselde ne var?",image:image?{mimeType:"image/jpeg",data:image}:undefined,codingMode,stream:true};
    const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!r.ok){
      const errorData=await r.json().catch(()=>({}));
      throw new Error(errorData.error||"Bir hata oluştu.");
    }
    const reader=r.body.getReader();
    const decoder=new TextDecoder();
    let buffer="";
    let reply="";
    while(true){
      const {value:chunk,done}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(chunk,{stream:true});
      let boundary;
      while((boundary=buffer.indexOf("\n\n"))!==-1){
        const event=buffer.slice(0,boundary);
        buffer=buffer.slice(boundary+2);
        const payload=event.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).join("\n");
        if(!payload)continue;
        const item=JSON.parse(payload);
        if(item.error)throw new Error(item.error);
        if(item.text){
          reply+=item.text;
          waiting.textContent=reply;
          messagesEl.scrollTop=messagesEl.scrollHeight;
        }
      }
    }
    buffer+=decoder.decode();
    if(buffer.trim()){
      const payload=buffer.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).join("\n");
      if(payload){const item=JSON.parse(payload);if(item.error)throw new Error(item.error);if(item.text)reply+=item.text;}
    }
    waiting.remove();
    if(!reply.trim())throw new Error("Model boş cevap döndürdü. Tekrar dener misin?");
    addMessage(reply,"assistant");
  }catch(e){waiting.remove();addMessage("Hata: "+e.message,"error");}
  finally{sendBtn.disabled=false;sendBtn.textContent="➤";input.focus();}
}
form.addEventListener("submit",e=>{e.preventDefault();send(input.value);});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>send(b.dataset.prompt)));
document.getElementById("newChatBtn").addEventListener("click",()=>{makeChat();sidebar.classList.remove("open");});
document.getElementById("mobileHistoryBtn").addEventListener("click",()=>sidebar.classList.toggle("open"));
document.addEventListener("click",e=>{if(window.innerWidth<=760&&sidebar.classList.contains("open")&&!sidebar.contains(e.target)&&e.target.id!=="mobileHistoryBtn")sidebar.classList.remove("open");});

if(!chats.length)makeChat();else{codingMode=activeChat()?.codingMode===true;renderAll();}


// Türkçe canlı konuşmayı yazıya dönüştürür; sesli yanıt üretmez.
const micBtn=document.getElementById("micBtn");
const micStatus=document.getElementById("micStatus");
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null;
let listening=false;
let manuallyStopped=false;
let speechBaseText="";
let interimText="";
if(!SpeechRecognition){
  micBtn.disabled=true;
  micStatus.textContent="Bu tarayıcı sesli yazmayı desteklemiyor. Chrome veya Edge kullan.";
}else{
  recognition=new SpeechRecognition();
  recognition.lang="tr-TR";
  recognition.continuous=true;
  recognition.interimResults=true;
  recognition.maxAlternatives=1;
  recognition.onstart=()=>{listening=true;micBtn.classList.add("listening");micBtn.setAttribute("aria-pressed","true");micBtn.querySelector("span").textContent="Dinlemeyi bitir";micStatus.textContent="Dinliyorum…";};
  recognition.onresult=(event)=>{
    interimText="";
    let finalChunk="";
    for(let i=event.resultIndex;i<event.results.length;i++){
      const phrase=event.results[i][0].transcript;
      if(event.results[i].isFinal) finalChunk+=phrase;
      else interimText+=phrase;
    }
    if(finalChunk){speechBaseText=(speechBaseText+" "+finalChunk).trim();}
    input.value=(speechBaseText+(interimText?" "+interimText:"")).trim();
    input.dispatchEvent(new Event("input",{bubbles:true}));
  };
  recognition.onerror=(event)=>{
    const messages={"not-allowed":"Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon izni ver.","service-not-allowed":"Tarayıcı ses tanımaya izin vermiyor.","no-speech":"Ses algılanmadı. Yeniden konuşabilirsin.","audio-capture":"Mikrofon bulunamadı veya kullanılamıyor.","network":"Ses tanıma bağlantısında sorun oluştu."};
    micStatus.textContent=messages[event.error]||("Ses tanıma hatası: "+event.error);
  };
  recognition.onend=()=>{
    listening=false;interimText="";micBtn.classList.remove("listening");micBtn.setAttribute("aria-pressed","false");micBtn.querySelector("span").textContent="Konuşarak yaz";
    if(!manuallyStopped&&micStatus.textContent==="Dinliyorum…")micStatus.textContent="Dinleme durdu. Yeniden başlatabilirsin.";
  };
}
function stopSpeechInput(){
  if(recognition&&listening){manuallyStopped=true;recognition.stop();}
}
micBtn.addEventListener("click",()=>{
  if(!recognition)return;
  if(listening){stopSpeechInput();micStatus.textContent="Dinleme durduruldu.";return;}
  speechBaseText=input.value.trim();interimText="";manuallyStopped=false;
  try{recognition.start();}catch(error){micStatus.textContent="Mikrofon başlatılamadı. Birkaç saniye sonra tekrar dene.";}
});


// PWA installation: show the native Android/Chrome install prompt when available.
let deferredInstallPrompt=null;
const installAppBtn=document.getElementById("installAppBtn");
const installHelpDialog=document.getElementById("installHelpDialog");
const installHelpClose=document.getElementById("installHelpClose");
if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("/sw.js").catch(error=>{
      console.warn("Deve AI service worker registration failed:",error);
    });
  });
}
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  if(installAppBtn)installAppBtn.textContent="📲 Deve AI'yi yükle";
});
window.addEventListener("appinstalled",()=>{
  deferredInstallPrompt=null;
  if(installAppBtn){
    installAppBtn.textContent="✓ Deve AI yüklendi";
    installAppBtn.disabled=true;
  }
});
if(installAppBtn){
  installAppBtn.addEventListener("click",async()=>{
    if(deferredInstallPrompt){
      deferredInstallPrompt.prompt();
      const choice=await deferredInstallPrompt.userChoice;
      if(choice?.outcome==="accepted")installAppBtn.textContent="Yükleniyor…";
      deferredInstallPrompt=null;
      return;
    }
    if(installHelpDialog?.showModal)installHelpDialog.showModal();
    else alert("Android'de Chrome menüsünden 'Uygulamayı yükle' veya 'Ana ekrana ekle' seçeneğini kullan. iPhone'da Safari > Paylaş > Ana Ekrana Ekle.");
  });
}
installHelpClose?.addEventListener("click",()=>installHelpDialog.close());
installHelpDialog?.addEventListener("click",event=>{
  if(event.target===installHelpDialog)installHelpDialog.close();
});
