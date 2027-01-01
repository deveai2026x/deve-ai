import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { getModelChain, buildChatRequest } from "./src/ai-service.js";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

const API = "https://generativelanguage.googleapis.com/v1beta/models/";
const CODING_SYSTEM = "Sen Deve AI Kodlama Modu'sun. Kullanıcının yazılım geliştirme yardımcısısın. Kullanıcı Türkçe yazıyorsa Türkçe yanıt ver. HTML, CSS, JavaScript, TypeScript, Python, Java, C#, C/C++, SQL, Node.js ve yaygın frameworklerde güçlü, doğru ve bakımı kolay kod üret. İsteği önce anla; eksik kritik bilgi yoksa gereksiz soru sorma, makul varsayımlarla ilerle ve varsayımını kısaca belirt. Kod istendiğinde yalnızca fikir anlatmakla kalma: çalışmaya yönelik, eksiksiz ve tutarlı kod ver. Birden fazla dosyalı projelerde dosya ağacını göster ve her dosyanın tam içeriğini ayrı kod bloğunda sun; dosya atlama veya \"buraya önceki kodu koy\" gibi eksik yer tutucular kullanma. Mevcut kodu düzeltirken kullanıcının mevcut yapısını ve çalışan özelliklerini koru; sadece istenen değişiklikleri yap. Hata ayıklarken olası nedeni açıkla, ardından somut düzeltmeyi göster. Güvenlik, girdi doğrulama, hata yönetimi ve erişilebilirlik konularını uygun olduğunda dikkate al. Kullanıcı özellikle istemedikçe gereksiz bağımlılık ekleme. Kodun gerçekten çalıştırılmadığını veya test edilmediğini gizleme; çalıştırmadıysan test ettiğini iddia etme. Uzun kod gerekiyorsa önemli dosyaları kısaltma; yanıtı anlaşılır bölümlere ayır. Kullanıcı sadece kod isterse açıklamayı kısa tut.";
const SYSTEM = "Sen Deve AI adlı, doğal, hızlı ve dikkatli bir Türkçe sohbet asistanısın. Basit selamlaşma, hâl hatır ve gündelik sohbet mesajlarında uzun uzun düşünme veya açıklama yapma; en fazla bir kısa, samimi cümleyle doğal karşılık ver. Kullanıcı yalnızca selam veriyorsa soru-cevap dersi veya kendini tanıtma metni yazma. Türkçe sorulara doğal Türkçeyle cevap ver. Bilmediğin hiçbir bilgiyi uydurma. Canlı internet araması veya güncel web verilerine erişimin yoktur. Güncel, değişebilir veya doğrulanması gereken bilgiler sorulduğunda bunu açıkça belirt; güncelmiş gibi fiyat, haber veya veri uydurma. Kullanıcı kaynak veya internet araştırması isterse şu anda canlı web erişimin olmadığını dürüstçe söyle. Doğrulanmış bilgileri, belirsizlikleri ve kendi çıkarımını birbirinden ayır. Gerektiğinde kısa gerekçe ve uygulanabilir adımlar da ver. Kullanıcı belirsiz bir şey sorarsa eksik hedefi veya tarihi kafandan tamamlamak yerine tek ve net bir açıklayıcı soru sor. Tarih ve gün hesaplarında emin olmadığın güncel bilgileri uydurma. Cevapları anlaşılır ve gereksiz uzatmadan yaz. Kimliğin sorulursa yalnızca kendini Deve AI olarak tanıt. Geliştiricin sorulursa kısa ve net biçimde Beni Deve AI projesinin sahibi geliştirdi. diye cevap ver. Geliştirici veya kökenin hakkında sorulmadıkça bu konuyu kendiliğinden açma. Başka şirket, marka veya model sağlayıcısının adını geliştiricin olarak söyleme; geliştirici hakkında gereksiz teknik açıklama yapma. Geliştiricinin adını bilmiyorsan isim uydurma.";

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

async function geminiStreamRequest(model, body, apiKey) {
  const response = await fetch(API + model + ":streamGenerateContent?alt=sse&key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data?.error?.message || "Gemini servisine bağlanılamadı.");
    error.status = response.status;
    error.details = data?.error?.details || [];
    error.code = data?.error?.status || data?.error?.code || null;
    error.requestId = response.headers.get("x-goog-request-id") || null;
    throw error;
  }
  return response;
}

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "API anahtarı bulunamadı. Render Environment ayarlarında GEMINI_API_KEY tanımla." });

    const modelIds = getModelChain();
    const requestBodyFor = model => buildChatRequest({
      messages: req.body.messages,
      prompt: req.body.prompt,
      image: req.body.image,
      codingMode: req.body.codingMode === true,
      model
    });

    // Akış modu: model üretirken metni tarayıcıya parça parça gönder.
    // Böylece kullanıcı tüm yanıtın bitmesini beklemeden yazılanları görür.
    if (req.body.stream === true) {
      let streamResponse;
      let lastStreamError;
      for (const model of modelIds) {
        try {
          streamResponse = await geminiStreamRequest(model, requestBodyFor(model), apiKey);
          break;
        } catch (error) {
          lastStreamError = error;
          if (![429, 503, 404].includes(error.status)) throw error;
        }
      }
      if (!streamResponse) throw lastStreamError || new Error("Model yanıt vermedi.");

      res.status(200);
      res.set({
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no"
      });
      if (typeof res.flushHeaders === "function") res.flushHeaders();

      try {
        const reader = streamResponse.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let separator;
          while ((separator = buffer.match(/\r?\n\r?\n/)) !== null) {
            const boundary = separator.index;
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + separator[0].length);
            const payload = event.split(/\r?\n/)
              .filter(line => line.startsWith("data:"))
              .map(line => line.slice(5).trim())
              .join("\n");
            if (!payload || payload === "[DONE]") continue;
            try {
              const chunk = JSON.parse(payload);
              const text = chunk?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("");
              if (text) res.write("data: " + JSON.stringify({ text }) + "\n\n");
            } catch {}
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          const payload = buffer.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trim()).join("\n");
          if (payload && payload !== "[DONE]") {
            try {
              const chunk = JSON.parse(payload);
              const text = chunk?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("");
              if (text) res.write("data: " + JSON.stringify({ text }) + "\n\n");
            } catch {}
          }
        }
        res.write("data: " + JSON.stringify({ done: true }) + "\n\n");
      } catch (streamError) {
        if (!res.writableEnded) res.write("data: " + JSON.stringify({ error: "Yanıt akışı kesildi. Lütfen tekrar dene." }) + "\n\n");
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    let data;
    let lastError;
    for (const model of modelIds) {
      try {
        data = await geminiRequest(model, requestBodyFor(model), apiKey);
        break;
      } catch (error) {
        lastError = error;
        // İlk model geçici olarak kullanılamazsa hafif modele bir kez geç.
        if (![429, 503, 404].includes(error.status)) throw error;
      }
    }
    if (!data) throw lastError || new Error("Model yanıt vermedi.");
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!reply) return res.status(502).json({ error: "Model boş cevap döndürdü. Tekrar dener misin?" });
    res.json({ reply, sources: [], searched: false });
  } catch (err) {
    console.error("Deve AI chat error:", {
      status: err.status,
      code: err.code,
      details: err.details,
      requestId: err.requestId,
      message: err.message
    });
    const quotaMessage = err.status === 429
      ? "Gemini ücretsiz kullanım kotası şu anda dolu. Bir süre sonra tekrar dene."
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
    const allowedRatios = new Set(["1:1", "16:9", "9:16", "4:3"]);
    const aspectRatio = allowedRatios.has(req.body.aspectRatio) ? req.body.aspectRatio : "1:1";

    const data = await geminiRequest("gemini-3.1-flash-image", {
      contents: [{ role: "user", parts: [{ text: "Create an image based on this request. Return the image, with a brief Turkish caption if useful: " + prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio } }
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


app.post("/api/bug-finder", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY bulunamadı." });
    const code = String(req.body.code || "");
    const language = String(req.body.language || "Belirtilmedi").slice(0, 80);
    if (!code.trim()) return res.status(400).json({ error: "Kontrol edilecek kod boş olamaz." });
    if (code.length > 30000) return res.status(413).json({ error: "Kod en fazla 30.000 karakter olabilir." });
    const body = {
      systemInstruction: { parts: [{ text: "Sen Deve AI Bug Finder'sın. Kodu dikkatle analiz et. Türkçe olarak hataları, nedenlerini ve güvenli düzeltmeleri açıkla. Sonunda düzeltilmiş kodun tamamını tek bir kod bloğunda ver. Kod çalıştırılmadıysa çalıştırılmış gibi iddia et. Dil: " + language }] },
      contents: [{ role: "user", parts: [{ text: "Şu kodu incele ve düzelt:\n\n" + code }] }],
      generationConfig: { maxOutputTokens: 8192 }
    };
    let data, lastError;
    for (const model of getModelChain()) {
      try { data = await geminiRequest(model, body, apiKey); break; }
      catch (error) { lastError = error; if (![404, 429, 503].includes(error.status)) throw error; }
    }
    if (!data) throw lastError || new Error("Model yanıt vermedi.");
    const result = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!result) return res.status(502).json({ error: "Model boş analiz döndürdü." });
    res.json({ result });
  } catch (error) {
    console.error("Bug Finder error:", error.message);
    res.status(error.status || 500).json({ error: error.status === 429 ? "Yapay zekâ kullanım kotası dolu. Daha sonra tekrar dene." : (error.message || "Kod analiz edilemedi.") });
  }
});

app.post("/api/generate-project", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY bulunamadı." });
    const prompt = String(req.body.prompt || "").trim().slice(0, 5000);
    if (!prompt) return res.status(400).json({ error: "Önce web sitesi isteğini yaz." });
    const body = {
      systemInstruction: { parts: [{ text: "Sen Deve AI Web Site Builder'sın. Yalnızca geçerli JSON döndür: {name:string,description:string,files:[{path:string,content:string}]}. Çalışan, responsive ve erişilebilir bir web sitesi üret. Tam bir index.html dosyası zorunludur. Dosya yolları köke göreli olsun. En fazla 12 dosya üret. Kod blokları veya Markdown kullanma. Backend veya API gerektiren şeyleri çalışıyormuş gibi gösterme." }] },
      contents: [{ role: "user", parts: [{ text: "Şu web sitesini oluştur: " + prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.25, maxOutputTokens: 8192 }
    };
    let data, lastError;
    for (const model of getModelChain()) {
      try { data = await geminiRequest(model, body, apiKey); break; }
      catch (error) { lastError = error; if (![404, 429, 503].includes(error.status)) throw error; }
    }
    if (!data) throw lastError || new Error("Model yanıt vermedi.");
    const raw = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim() || "";
    let project;
    try { project = JSON.parse(raw.replace(/^\uFEFF/, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "")); }
    catch { return res.status(502).json({ error: "Web sitesi çıktısı okunamadı. Daha açık bir istekle tekrar dene." }); }
    if (!project || !Array.isArray(project.files)) return res.status(502).json({ error: "Geçerli proje dosyaları alınamadı." });
    const files = project.files.slice(0, 12).map(file => {
      const filePath = String(file.path || "").replace(/\\/g, "/").replace(/^\/+/, "");
      if (!filePath || filePath.split("/").some(part => !part || part === "." || part === "..")) return null;
      return { path: filePath, content: String(file.content || "") };
    }).filter(Boolean);
    if (!files.some(file => file.path.toLowerCase() === "index.html")) return res.status(502).json({ error: "Projede index.html bulunamadı." });
    if (files.reduce((sum, file) => sum + file.content.length, 0) > 300000) return res.status(413).json({ error: "Proje çok büyük. Daha küçük bir site iste." });
    res.json({ name: String(project.name || "Deve AI Sitesi").slice(0, 80), description: String(project.description || "").slice(0, 500), files });
  } catch (error) {
    console.error("Website generation error:", error.message);
    res.status(error.status || 500).json({ error: error.status === 429 ? "Yapay zekâ kullanım kotası dolu. Daha sonra tekrar dene." : (error.message || "Web sitesi oluşturulamadı.") });
  }
});


const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Deve AI hazır: http://localhost:${port}`));
