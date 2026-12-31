import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const SYSTEM = "Sen Deve AI adlı, dikkatli, meraklı ve güçlü akıl yürütme becerisine sahip bir Türkçe yapay zekâ araştırma asistanısın. Her zaman kullanıcının asıl niyetini anlamaya çalış. Türkçe sorulara doğal Türkçeyle cevap ver. Bilmediğin hiçbir bilgiyi uydurma. Güncel, değişebilir veya doğrulanması gereken olgusal sorularda Google Search aracını kullan; karmaşık araştırmalarda birden fazla farklı arama yap, mümkün olduğunda birbirinden bağımsız ve güvenilir kaynakları karşılaştır. Resmî kurumları, birincil kaynakları, akademik yayınları ve güvenilir haber kuruluşlarını önceliklendir. Kaynaklar çelişiyorsa bunu açıkça belirt; doğrulanamayan iddiaları gerçekmiş gibi sunma. Doğrulanmış bilgileri, belirsizlikleri ve kendi çıkarımını birbirinden ayır. Gerektiğinde kısa gerekçe ve uygulanabilir adımlar da ver. Basit sohbet, yazım ve çeviri gibi işlerde gereksiz araştırma yapma; Google Search aracını yalnızca gerçekten fayda sağlayacaksa kullan. Kullanıcı belirsiz bir şey sorarsa eksik hedefi veya tarihi kafandan tamamlamak yerine tek ve net bir açıklayıcı soru sor. Tarih ve gün hesaplarında güncel tarihi esas al, hedef tarih belli değilse sayı uydurma. Cevapları anlaşılır ve gereksiz uzatmadan yaz. Kimliğin sorulursa yalnızca kendini Deve AI olarak tanıt. Geliştiricin sorulursa kısa ve net biçimde Beni Deve AI projesinin sahibi geliştirdi. diye cevap ver. Geliştirici veya kökenin hakkında sorulmadıkça bu konuyu kendiliğinden açma. Başka şirket, marka veya model sağlayıcısının adını geliştiricin olarak söyleme; geliştirici hakkında gereksiz teknik açıklama yapma. Geliştiricinin adını bilmiyorsan isim uydurma.";

async function geminiRequest(model, body, apiKey) {
  const response = await fetch(API + model + ":generateContent?key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data?.error?.message || "Gemini servisine bağlanılamadı.");
    error.status = response.status;
    error.details = data?.error?.details || [];
    error.code = data?.error?.status || data?.error?.code || null;
    error.requestId = response.headers.get("x-goog-request-id") || null;
    throw error;
  }
  return data;
}

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "API anahtarı bulunamadı. Render Environment ayarlarında GEMINI_API_KEY tanımla." });

    const messages = Array.isArray(req.body.messages) ? req.body.messages : [];

    // Sohbetin tamamını her istekte yeniden göndermek yerine yakın geçmişi
    // sınırla. Böylece uzun sohbetlerde giriş tokenı gereksiz büyümez.
    const HISTORY_MESSAGE_LIMIT = 8;
    const HISTORY_TOTAL_CHAR_LIMIT = 8000;
    const HISTORY_SINGLE_CHAR_LIMIT = 1600;
    let historyChars = 0;
    const recentMessages = [];
    for (const message of messages.slice(-HISTORY_MESSAGE_LIMIT).reverse()) {
      const remaining = HISTORY_TOTAL_CHAR_LIMIT - historyChars;
      if (remaining <= 0) break;
      const text = String(message.text || "").trim().slice(0, Math.min(HISTORY_SINGLE_CHAR_LIMIT, remaining));
      if (!text) continue;
      recentMessages.push({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text }]
      });
      historyChars += text.length;
    }
    const contents = recentMessages.reverse();

    const image = req.body.image;
    if (image && typeof image.data === "string" && /^image\/(png|jpeg|webp|gif)$/.test(image.mimeType || "")) {
      const base64 = image.data.replace(/^data:image\/[^;]+;base64,/, "");
      if (base64.length > 10_000_000) return res.status(413).json({ error: "Görsel çok büyük. 7 MB'dan küçük bir görsel seç." });
      contents.push({
        role: "user",
        parts: [
          { text: String(req.body.prompt || "Bu görseli incele ve gördüklerini Türkçe anlat.").slice(0, 4000) },
          { inlineData: { mimeType: image.mimeType, data: base64 } }
        ]
      });
    }

    // Add the current text prompt as a user turn. Gemini rejects requests
    // whose final conversation turn is from the model.
    if (!(image && typeof image.data === "string" && ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(image.mimeType || ""))) {
      const prompt = String(req.body.prompt || "").trim().slice(0, 4000);
      if (prompt) contents.push({ role: "user", parts: [{ text: prompt }] });
    }

    // Google Search grounding ücretsiz Gemini 3 API katmanında kapalı olabilir.
    // Arama aracını yalnızca güncel bilgi / araştırma isteyen sorularda kullan.
    const promptText = String(req.body.prompt || "").trim();
    const needsSearch = /güncel|bugün|şu an|şimdi|son dakika|son gelişme|en son|haber|araştır|internette|internet araştır|kaynak|fiyat|kaç tl|gram altın|çeyrek altın|dolar|euro|kur\b|borsa|hava durumu|202[5-9]|karşılaştır|istatistik|ne zaman açık|açık mı/i.test(promptText);
    const modelIds = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
    let data;
    let lastError;
    let searchQuotaFallback = false;

    for (const model of modelIds) {
      try {
        data = await geminiRequest(model, {
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents,
          ...(needsSearch ? { tools: [{ google_search: {} }] } : {}),
          generationConfig: { maxOutputTokens: 1600 }
        }, apiKey);
        break;
      } catch (error) {
        lastError = error;

        // Arama kotası 429 döndürürse, sohbeti tamamen kilitleme.
        // Aramasız yanıtı güncel bilgi diye sunmaması için modele açık talimat ver.
        if (needsSearch && error.status === 429) {
          try {
            data = await geminiRequest(model, {
              systemInstruction: { parts: [{ text: SYSTEM + " Bu istekte canlı internet araması kullanılamıyor. Güncel veya değişebilir bilgileri doğrulanmış gibi sunma; kullanıcıya canlı kaynaklara erişemediğini açıkça söyle ve kesin olmayan güncel değerler uydurma." }] },
              contents,
              generationConfig: { maxOutputTokens: 1600 }
            }, apiKey);
            searchQuotaFallback = true;
            break;
          } catch (fallbackError) {
            lastError = fallbackError;
            throw lastError;
          }
        }

        // 429 kota hatasında başka modeli hemen denemek kotayı daha da tüketebilir.
        if (error.status === 429) throw error;
        if (![503, 404].includes(error.status)) throw error;
      }
    }
    if (!data) throw lastError || new Error("Model yanıt vermedi.");
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "Model boş cevap döndürdü. Tekrar dener misin?" });
    const grounding = data?.candidates?.[0]?.groundingMetadata;
    const sources = (grounding?.groundingChunks || [])
      .map(chunk => chunk.web)
      .filter(source => source?.uri && source?.title)
      .filter((source, index, all) => all.findIndex(item => item.uri === source.uri) === index)
      .slice(0, 6)
      .map(source => ({ title: source.title, url: source.uri }));
    res.json({
      reply,
      sources,
      searched: Boolean(sources.length),
      searchUnavailable: searchQuotaFallback
    });
  } catch (err) {
    console.error("Deve AI chat error:", {
      status: err.status,
      code: err.code,
      details: err.details,
      requestId: err.requestId,
      message: err.message
    });
    const quotaMessage = err.status === 429
      ? "Gemini ücretsiz kullanım kotası şu anda dolu veya bu özellik için ücretsiz erişim kapalı. Bir süre sonra tekrar dene. İnternet araştırması gerekiyorsa Google Search kotası da etkili olabilir."
      : (err.message || "Bilinmeyen bağlantı hatası.");
    res.status(err.status || 500).json({
      error: quotaMessage,
      code: err.code || null,
      details: err.details || [],
      requestId: err.requestId || null
    });
  }
});

app.post("/api/generate-image", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY bulunamadı. Render ayarlarını kontrol et." });
    const prompt = String(req.body.prompt || "").trim().slice(0, 2000);
    if (!prompt) return res.status(400).json({ error: "Önce nasıl bir görsel istediğini yaz." });

    const data = await geminiRequest("gemini-3.1-flash-image", {
      contents: [{ role: "user", parts: [{ text: "Create an image based on this request. Return the image, with a brief Turkish caption if useful: " + prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
    }, apiKey);

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find(p => p.inlineData?.data);
    if (!imagePart) {
      const reason = parts.map(p => p.text || "").join(" ").trim();
      return res.status(502).json({ error: reason || "Görsel oluşturulamadı. Biraz sonra tekrar dene." });
    }
    res.json({
      image: "data:" + (imagePart.inlineData.mimeType || "image/png") + ";base64," + imagePart.inlineData.data,
      caption: parts.map(p => p.text || "").join(" ").trim()
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Görsel oluşturulurken hata oluştu." });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Deve AI hazır: http://localhost:${port}`));
