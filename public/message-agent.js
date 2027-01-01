export function normalizeWhatsAppPhone(value) {
  let phone = String(value ?? "").trim().replace(/[\\s().-]/g, "");
  if (phone.startsWith("00")) phone = phone.slice(2);
  if (phone.startsWith("+")) phone = phone.slice(1);
  if (!/^[1-9]\\d{7,14}$/.test(phone)) {
    throw new Error("Telefon numarasını ülke koduyla, yalnızca rakam olarak gir. Örnek: 905xxxxxxxxx");
  }
  return phone;
}

export function buildMessageTarget({ channel, recipient, message, subject = "" }) {
  const body = String(message ?? "").trim();
  if (!body) throw new Error("Mesaj alanı boş olamaz.");
  if (body.length > 5000) throw new Error("Mesaj en fazla 5000 karakter olabilir.");

  if (channel === "whatsapp") {
    const phone = normalizeWhatsAppPhone(recipient);
    return { url: "https://wa.me/" + phone + "?text=" + encodeURIComponent(body), label: "WhatsApp" };
  }
  if (channel === "email") {
    const email = String(recipient ?? "").trim();
    if (email.length > 254 || !/^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(email)) {
      throw new Error("Geçerli bir e-posta adresi gir.");
    }
    const params = new URLSearchParams();
    if (String(subject).trim()) params.set("subject", String(subject).trim().slice(0, 160));
    params.set("body", body);
    return { url: "mailto:" + email + "?" + params.toString(), label: "e-posta uygulaması" };
  }
  throw new Error("Desteklenmeyen gönderim kanalı.");
}

const dialog = document.getElementById("agentDialog");
if (dialog) {
  const openBtn = document.getElementById("agentOpenBtn");
  const closeBtn = document.getElementById("agentCloseBtn");
  const cancelBtn = document.getElementById("agentCancelBtn");
  const form = document.getElementById("agentForm");
  const channel = document.getElementById("agentChannel");
  const recipient = document.getElementById("agentRecipient");
  const hint = document.getElementById("agentRecipientHint");
  const subjectWrap = document.getElementById("agentSubjectWrap");
  const subject = document.getElementById("agentSubject");
  const message = document.getElementById("agentMessage");
  const mode = document.getElementById("agentMode");
  const submit = document.getElementById("agentSubmitBtn");
  const status = document.getElementById("agentStatus");

  function syncChannel() {
    const isEmail = channel.value === "email";
    subjectWrap.hidden = !isEmail;
    hint.textContent = isEmail ? "E-posta adresi" : "Telefon numarası (ülke koduyla)";
    recipient.placeholder = isEmail ? "ornek@eposta.com" : "905xxxxxxxxx";
    submit.textContent = isEmail ? "E-posta uygulamasında aç" : "WhatsApp'ta aç";
    recipient.type = isEmail ? "email" : "tel";
  }
  function closeDialog() {
    if (dialog.open) dialog.close();
    status.textContent = "";
  }
  openBtn?.addEventListener("click", () => {
    syncChannel();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else status.textContent = "Bu tarayıcı pencereyi açmayı desteklemiyor.";
  });
  closeBtn?.addEventListener("click", closeDialog);
  cancelBtn?.addEventListener("click", closeDialog);
  channel.addEventListener("change", syncChannel);
  form.addEventListener("submit", event => {
    event.preventDefault();
    status.textContent = "";
    try {
      const target = buildMessageTarget({
        channel: channel.value,
        recipient: recipient.value,
        message: message.value,
        subject: subject.value
      });
      if (mode.value === "safe") {
        const preview = "Alıcı: " + recipient.value.trim() + "\\nKanal: " + target.label +
          (channel.value === "email" && subject.value.trim() ? "\\nKonu: " + subject.value.trim() : "") +
          "\\n\\nMesaj:\\n" + message.value.trim() +
          "\\n\\nTaslağı uygulamada açalım mı? Son gönderme işlemini sen yapacaksın.";
        if (!window.confirm(preview)) return;
      }
      const link = document.createElement("a");
      link.href = target.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "none";
      document.body.append(link);
      link.click();
      link.remove();
      status.textContent = "Taslak " + target.label + " içinde açılıyor. Göndermeden önce alıcıyı ve mesajı kontrol et.";
      closeDialog();
    } catch (error) {
      status.textContent = error.message || "Mesaj hazırlanamadı.";
    }
  });
  syncChannel();
}
