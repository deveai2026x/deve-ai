const form=document.getElementById("chatForm");
const input=document.getElementById("chatInput");
const messagesEl=document.getElementById("messages");
const welcome=document.getElementById("welcome");
const sendBtn=document.getElementById("sendBtn");
const history=[];
function addMessage(text,kind="bot"){
  welcome.style.display="none";
  const el=document.createElement("div");
  el.className="msg "+kind; el.textContent=text;
  messagesEl.appendChild(el); messagesEl.scrollTop=messagesEl.scrollHeight;
}
async function send(text){
  const value=String(text||"").trim(); if(!value||sendBtn.disabled)return;
  addMessage(value,"user"); history.push({role:"user",text:value}); input.value="";
  sendBtn.disabled=true; sendBtn.textContent="…";
  const waiting=document.createElement("div"); waiting.className="msg bot"; waiting.textContent="Deve AI düşünüyor…"; messagesEl.appendChild(waiting);
  try{
    const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:history})});
    const data=await r.json(); waiting.remove();
    if(!r.ok) throw new Error(data.error||"Bir hata oluştu.");
    addMessage(data.reply,"bot"); history.push({role:"assistant",text:data.reply});
  }catch(e){waiting.remove();addMessage("Hata: "+e.message,"error");}
  finally{sendBtn.disabled=false;sendBtn.textContent="➤";input.focus();}
}
form.addEventListener("submit",e=>{e.preventDefault();send(input.value);});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>send(b.dataset.prompt)));