const form=document.getElementById("chatForm");
const input=document.getElementById("chatInput");
const messagesEl=document.getElementById("messages");
const welcome=document.getElementById("welcome");
const sendBtn=document.getElementById("sendBtn");
const imageInput=document.getElementById("imageInput");
const imagePreview=document.getElementById("imagePreview");
const previewImg=document.getElementById("previewImg");
const chatList=document.getElementById("chatList");
const sidebar=document.getElementById("sidebar");
const STORAGE_KEY="deve-ai-chats-v1";
let selectedImage=null;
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
  const chat={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),title:"Yeni sohbet",messages:[],updated:Date.now()};
  chats.unshift(chat);activeId=chat.id;saveChats();renderAll();input.focus();
}
function activeChat(){return chats.find(c=>c.id===activeId);}
function titleFrom(text){return String(text||"Yeni sohbet").replace(/\s+/g," ").slice(0,34)||"Yeni sohbet";}
function renderList(){
  chatList.replaceChildren();
  chats.forEach(chat=>{
    const row=document.createElement("div");row.className="chat-item";
    const open=document.createElement("button");open.className="chat-open"+(chat.id===activeId?" active":"");open.textContent=chat.title||"Yeni sohbet";open.title=chat.title;
    open.addEventListener("click",()=>{activeId=chat.id;renderAll();sidebar.classList.remove("open");});
    const del=document.createElement("button");del.className="delete-chat";del.textContent="×";del.title="Sohbeti sil";
    del.addEventListener("click",()=>{chats=chats.filter(c=>c.id!==chat.id);if(activeId===chat.id)activeId=chats[0]?.id||null;saveChats();renderAll();});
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
function drawMessage(message){
  const el=document.createElement("div");el.className="msg "+(message.role==="user"?"user":message.role==="error"?"error":"bot");
  if(message.text){const text=document.createElement("div");text.textContent=message.text;el.append(text);}
  if(message.image){const img=document.createElement("img");img.className="msg-image";img.src=message.image;img.alt="Sohbetteki görsel";el.append(img);}
  messagesEl.append(el);messagesEl.scrollTop=messagesEl.scrollHeight;
}
function addMessage(text,role="assistant",image=null){
  const chat=activeChat()||createIfNeeded();
  const message={role,text:String(text||""),...(image?{image}:{})};
  chat.messages.push(message);chat.updated=Date.now();
  if(chat.title==="Yeni sohbet"&&(text||image))chat.title=titleFrom(text||"Görsel sohbeti");
  saveChats();renderList();welcome.style.display="none";drawMessage(message);
}
function createIfNeeded(){makeChat();return activeChat();}
function addNotice(text,kind="error"){drawMessage({role:kind,text});}
function renderAll(){renderList();renderMessages();}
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
function showSelectedImage(data){
  selectedImage=data;previewImg.src=data;imagePreview.hidden=false;
}
function clearSelectedImage(){selectedImage=null;imageInput.value="";imagePreview.hidden=true;previewImg.removeAttribute("src");}
imageInput.addEventListener("change",async()=>{
  const file=imageInput.files?.[0];if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)){addNotice("PNG, JPG veya WEBP görsel seçebilirsin.");imageInput.value="";return;}
  if(file.size>8*1024*1024){addNotice("Görsel en fazla 8 MB olabilir.");imageInput.value="";return;}
  try{showSelectedImage(await compressImage(await readFile(file)));}catch{addNotice("Görsel okunamadı. Başka bir görsel dene.");}
});
document.getElementById("removeImageBtn").addEventListener("click",clearSelectedImage);

async function send(text){
  const value=String(text||"").trim();
  if((!value&&!selectedImage)||sendBtn.disabled)return;
  const image=selectedImage;
  const wasVoiceChat=voiceChatActive;
  if(wasVoiceChat)voiceRequestInProgress=true;
  // Stop live speech and clear its accumulated transcript when a message is sent.
  if(typeof recognition!=="undefined"&&recognition&&listening)stopSpeechInput();
  speechBaseText="";interimText="";
  addMessage(value||(image?"Bu görselde ne var?":""),"user",image);
  clearSelectedImage();input.value="";sendBtn.disabled=true;sendBtn.textContent="…";
  const waiting=document.createElement("div");waiting.className="msg bot";waiting.textContent="Deve AI düşünüyor…";messagesEl.append(waiting);messagesEl.scrollTop=messagesEl.scrollHeight;
  try{
    const chat=activeChat();
    const history=(chat?.messages||[]).filter(m=>m.role==="user"||m.role==="assistant").slice(0,-1).map(m=>({role:m.role,text:m.text}));
    const body={messages:history,prompt:value||"Bu görselde ne var?","image":image?{mimeType:"image/jpeg",data:image}:undefined};
    const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await r.json();waiting.remove();
    if(!r.ok)throw new Error(data.error||"Bir hata oluştu.");
    addMessage(data.reply,"assistant");
    if(voiceChatActive)speakAssistant(data.reply);
  }catch(e){waiting.remove();addMessage("Hata: "+e.message,"error");}
  finally{sendBtn.disabled=false;sendBtn.textContent="➤";input.focus();if(wasVoiceChat)voiceRequestInProgress=false;if(voiceChatActive&&!assistantSpeaking)scheduleVoiceListening(350);}
}
form.addEventListener("submit",e=>{e.preventDefault();send(input.value);});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>send(b.dataset.prompt)));
document.getElementById("newChatBtn").addEventListener("click",()=>{makeChat();sidebar.classList.remove("open");});
document.getElementById("mobileHistoryBtn").addEventListener("click",()=>sidebar.classList.toggle("open"));
document.addEventListener("click",e=>{if(window.innerWidth<=760&&sidebar.classList.contains("open")&&!sidebar.contains(e.target)&&e.target.id!=="mobileHistoryBtn")sidebar.classList.remove("open");});

if(!chats.length)makeChat();else renderAll();


// Türkçe ses tanıma ve isteğe bağlı eller serbest sesli sohbet.
const micBtn=document.getElementById("micBtn");
const micStatus=document.getElementById("micStatus");
const voiceChatBtn=document.getElementById("voiceChatBtn");
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null;
let listening=false;
let manuallyStopped=false;
let speechBaseText="";
let interimText="";
let voiceChatActive=false;
let voiceChatPendingSend=false;
let voiceRequestInProgress=false;
let assistantSpeaking=false;
let voiceResultTimer=null;
let voiceRestartTimer=null;

function updateVoiceChatButton(active){
  voiceChatBtn.classList.toggle("active",active);
  voiceChatBtn.setAttribute("aria-pressed",String(active));
  voiceChatBtn.querySelector("span").textContent=active?"Sohbeti bitir":"Sesli sohbet";
}
function scheduleVoiceListening(delay=350){
  clearTimeout(voiceRestartTimer);
  voiceRestartTimer=setTimeout(startVoiceListening,delay);
}
function startVoiceListening(){
  if(!voiceChatActive||!recognition||listening||assistantSpeaking||voiceRequestInProgress)return;
  speechBaseText="";interimText="";input.value="";manuallyStopped=false;
  try{recognition.start();}
  catch(error){scheduleVoiceListening(700);}
}
function stopVoiceChat(){
  voiceChatActive=false;
  voiceChatPendingSend=false;
  clearTimeout(voiceResultTimer);
  clearTimeout(voiceRestartTimer);
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
  assistantSpeaking=false;
  updateVoiceChatButton(false);
  if(recognition&&listening){manuallyStopped=true;recognition.stop();}
  micBtn.classList.remove("listening");
  micBtn.setAttribute("aria-pressed","false");
  micBtn.querySelector("span").textContent="Konuşarak yaz";
  micStatus.textContent="Sesli sohbet kapatıldı.";
}
function speakAssistant(text){
  if(!voiceChatActive||!("speechSynthesis" in window))return;
  const spoken=String(text||"").trim().slice(0,5000);
  if(!spoken)return;
  if(recognition&&listening){manuallyStopped=true;recognition.stop();}
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(spoken);
  utterance.lang="tr-TR";
  utterance.rate=1;
  utterance.pitch=.96;
  const voices=window.speechSynthesis.getVoices();
  const turkishVoice=voices.find(v=>/^tr([-_]|$)/i.test(v.lang));
  if(turkishVoice)utterance.voice=turkishVoice;
  assistantSpeaking=true;
  micStatus.textContent="Deve AI konuşuyor…";
  utterance.onend=()=>{
    assistantSpeaking=false;
    if(voiceChatActive){micStatus.textContent="Seni dinliyorum…";scheduleVoiceListening(350);}
  };
  utterance.onerror=()=>{
    assistantSpeaking=false;
    if(voiceChatActive){micStatus.textContent="Sesli okuma yapılamadı; dinlemeye devam ediyorum.";scheduleVoiceListening(500);}
  };
  window.speechSynthesis.speak(utterance);
}

if(!SpeechRecognition){
  micBtn.disabled=true;
  voiceChatBtn.disabled=true;
  micStatus.textContent="Bu tarayıcı sesli konuşmayı desteklemiyor. Chrome veya Edge kullan.";
}else{
  recognition=new SpeechRecognition();
  recognition.lang="tr-TR";
  recognition.continuous=true;
  recognition.interimResults=true;
  recognition.maxAlternatives=1;
  recognition.onstart=()=>{
    listening=true;
    micBtn.classList.add("listening");
    micBtn.setAttribute("aria-pressed","true");
    micBtn.querySelector("span").textContent=voiceChatActive?"Dinliyorum…":"Dinlemeyi bitir";
    micStatus.textContent=voiceChatActive?"Sesli sohbet açık · Seni dinliyorum…":"Dinliyorum…";
  };
  recognition.onresult=(event)=>{
    interimText="";
    let finalChunk="";
    for(let i=event.resultIndex;i<event.results.length;i++){
      const phrase=event.results[i][0].transcript;
      if(event.results[i].isFinal)finalChunk+=phrase;
      else interimText+=phrase;
    }
    if(finalChunk){
      speechBaseText=(speechBaseText+" "+finalChunk).trim();
      if(voiceChatActive){
        voiceChatPendingSend=true;
        clearTimeout(voiceResultTimer);
        voiceResultTimer=setTimeout(()=>{
          if(voiceChatActive&&listening){manuallyStopped=true;recognition.stop();}
        },1000);
      }
    }
    input.value=(speechBaseText+(interimText?" "+interimText:"")).trim();
    input.dispatchEvent(new Event("input",{bubbles:true}));
  };
  recognition.onerror=(event)=>{
    const messages={"not-allowed":"Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon izni ver.","service-not-allowed":"Tarayıcı ses tanımaya izin vermiyor.","no-speech":"Ses algılanmadı. Yeniden konuşabilirsin.","audio-capture":"Mikrofon bulunamadı veya kullanılamıyor.","network":"Ses tanıma bağlantısında sorun oluştu."};
    micStatus.textContent=messages[event.error]||("Ses tanıma hatası: "+event.error);
    if(voiceChatActive&&["not-allowed","service-not-allowed","audio-capture"].includes(event.error))stopVoiceChat();
  };
  recognition.onend=()=>{
    listening=false;
    interimText="";
    micBtn.classList.remove("listening");
    micBtn.setAttribute("aria-pressed","false");
    micBtn.querySelector("span").textContent=voiceChatActive?"Sesli sohbet açık":"Konuşarak yaz";
    if(voiceChatActive){
      if(voiceChatPendingSend){
        voiceChatPendingSend=false;
        const spoken=input.value.trim();
        speechBaseText="";interimText="";
        if(spoken){send(spoken);return;}
      }
      if(!voiceRequestInProgress&&!assistantSpeaking){
        micStatus.textContent="Sesli sohbet açık · Seni dinliyorum…";
        scheduleVoiceListening(400);
      }
      return;
    }
    if(!manuallyStopped&&micStatus.textContent==="Dinliyorum…")micStatus.textContent="Dinleme durdu. Yeniden başlatabilirsin.";
  };
}
function stopSpeechInput(){
  if(recognition&&listening){manuallyStopped=true;recognition.stop();}
}
micBtn.addEventListener("click",()=>{
  if(!recognition||voiceChatActive)return;
  if(listening){stopSpeechInput();micStatus.textContent="Dinleme durduruldu.";return;}
  speechBaseText=input.value.trim();interimText="";manuallyStopped=false;
  try{recognition.start();}catch(error){micStatus.textContent="Mikrofon başlatılamadı. Birkaç saniye sonra tekrar dene.";}
});
voiceChatBtn.addEventListener("click",()=>{
  if(voiceChatActive){stopVoiceChat();return;}
  if(!recognition){micStatus.textContent="Bu tarayıcı sesli sohbeti desteklemiyor.";return;}
  if(!("speechSynthesis" in window)){micStatus.textContent="Bu tarayıcı sesli yanıt vermeyi desteklemiyor.";return;}
  voiceChatActive=true;
  updateVoiceChatButton(true);
  speechBaseText="";interimText="";input.value="";
  micStatus.textContent="Sesli sohbet açıldı. Konuşabilirsin.";
  startVoiceListening();
});
