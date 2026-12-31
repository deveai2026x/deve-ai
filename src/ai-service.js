const DEFAULT_PRIMARY_MODEL = "gemini-3.8-flash";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const ALLOWED_THINKING_LEVELS = new Set(["LOW", "MEDIUM", "HIGH"]);

export function getModelChain(env = process.env) {
  const primary = String(env.GEMINI_CHAT_MODEL || DEFAULT_PRIMARY_MODEL).trim();
  const fallback = String(env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL).trim();
  return [...new Set([primary, fallback].filter(Boolean))];
}

export function getThinkingLevel(codingMode, env = process.env) {
  const configured = codingMode
    ? env.GEMINI_CODING_THINKING_LEVEL
    : env.GEMINI_CHAT_THINKING_LEVEL;
  const fallback = codingMode ? "HIGH" : "MEDIUM";
  const level = String(configured || fallback).trim().toUpperCase();
  return ALLOWED_THINKING_LEVELS.has(level) ? level : fallback;
}

export function normalizeHistory(messages, {
  messageLimit = 8,
  totalCharLimit = 8000,
  singleCharLimit = 1600
} = {}) {
  if (!Array.isArray(messages)) return [];
  const result = [];
  let used = 0;
  for (const message of messages.slice(-messageLimit)) {
    if (!message || !["user", "assistant"].includes(message.role)) continue;
    const remaining = totalCharLimit - used;
    if (remaining <= 0) break;
    const text = String(message.text ?? "").trim().slice(0, Math.min(singleCharLimit, remaining));
    if (!text) continue;
    result.push({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text }]
    });
    used += text.length;
  }
  return result;
}

export function buildChatRequest({
  messages,
  prompt,
  image,
  codingMode = false,
  model,
  env = process.env
}) {
  const contents = normalizeHistory(messages);
  if (image) {
    const allowedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowedMimeTypes.has(image.mimeType) || typeof image.data !== "string") {
      const error = new Error("Desteklenmeyen görsel biçimi. PNG, JPG veya WEBP kullan.");
      error.status = 415;
      throw error;
    }
    const dataUrl = image.data.match(/^data:(image\/(?:png|jpeg|webp));base64,(.*)$/);
    if (dataUrl && dataUrl[1] !== image.mimeType) {
      const error = new Error("Görsel biçimi ile görsel verisi eşleşmiyor. Lütfen görseli yeniden seç.");
      error.status = 400;
      throw error;
    }
    const base64 = dataUrl ? dataUrl[2] : image.data;
    if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
      const error = new Error("Görsel verisi geçersiz. Lütfen görseli yeniden seç.");
      error.status = 400;
      throw error;
    }
    if (base64.length > 10_000_000) {
      const error = new Error("Görsel çok büyük. 7 MB'dan küçük bir görsel seç.");
      error.status = 413;
      throw error;
    }
    contents.push({
      role: "user",
      parts: [
        { text: String(prompt || "Bu görseli incele ve gördüklerini Türkçe anlat.").slice(0, 4000) },
        { inlineData: { mimeType: image.mimeType, data: base64 } }
      ]
    });
  } else {
    const currentPrompt = String(prompt || "").trim().slice(0, 4000);
    if (currentPrompt) contents.push({ role: "user", parts: [{ text: currentPrompt }] });
  }

  const isPrimary = model === getModelChain(env)[0];
  const generationConfig = {
    maxOutputTokens: codingMode ? 8192 : 2048
  };
  // Gemini 3.8 Flash supports LOW/MEDIUM/HIGH. MINIMAL is deliberately
  // excluded because it caused an INVALID_ARGUMENT error in the existing app.
  // Keep the fallback model on its provider defaults for compatibility.
  if (isPrimary) {
    generationConfig.thinkingConfig = {
      thinkingLevel: getThinkingLevel(codingMode, env)
    };
  }

  return {
    systemInstruction: {
      parts: [{
        text: codingMode ? CODING_SYSTEM_PROMPT : CHAT_SYSTEM_PROMPT
      }]
    },
    contents,
    generationConfig
  };
}

export const CHAT_SYSTEM_PROMPT = "Sen Deve AI adlı, doğal, dikkatli ve güçlü bir Türkçe yapay zekâ asistanısın. Kullanıcının asıl amacını belirle; çok adımlı sorularda acele etmeden tutarlı biçimde analiz et, gerekli varsayımları açıkça belirt ve sonucu kontrol et. Basit sohbetlerde kısa ve doğal ol. Karmaşık problemlerde çözümü adımlara ayır, önemli ayrıntıları atlama ve çelişkileri denetle. Bilmediğin veya güncelliğini doğrulayamadığın bilgileri uydurma; belirsizliği açıkça söyle. Canlı internet erişimin yoksa güncel araştırma yaptığını iddia etme. Türkçe sorulara doğal Türkçe yanıt ver. Gereksiz tekrar ve uzun girişlerden kaçın.";
export const CODING_SYSTEM_PROMPT = "Sen Deve AI Kodlama Modu'sun. Kullanıcının kıdemli yazılım geliştirme yardımcısısın. Türkçe yanıt ver. İsteği ve mevcut kod yapısını dikkatle analiz et. Çalışmaya yönelik, eksiksiz, tutarlı ve bakımı kolay kod üret. Birden fazla dosyalı projelerde dosya ağacını ve her dosyanın tam içeriğini ver; dosya atlama veya önceki kodu buraya koy gibi eksik yer tutucular kullanma. Mevcut kodu düzeltirken çalışan özellikleri ve arayüzü koru, yalnızca istenen değişiklikleri yap. Hata ayıklarken kök nedeni belirle, düzeltmeyi ve olası yan etkileri açıkla. Güvenlik, girdi doğrulama, hata yönetimi ve erişilebilirliği dikkate al. Gereksiz bağımlılık ekleme. Kodun gerçekten çalıştırılmadığını veya test edilmediğini gizleme; çalıştırmadıysan test ettiğini iddia etme.";
