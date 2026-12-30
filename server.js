import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "API anahtarı bulunamadı. Render Environment ayarlarında GEMINI_API_KEY tanımla." });
    const messages = Array.isArray(req.body.messages) ? req.body.messages : [];
    const contents = messages.slice(-20).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.text || "").slice(0, 4000) }]
    })).filter(m => m.parts[0].text.trim());

    // Önce yüksek hacimli Flash-Lite modelini dene; yoğunluk varsa 3.8 Flash'a geç.
    const modelIds = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
    let response;
    let data;
    for (const modelId of modelIds) {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + modelId + ":generateContent?key=" + encodeURIComponent(apiKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: "Sen Deve AI adlı, samimi ve yardımcı bir Türkçe yapay zekâ asistansın. Kullanıcı Türkçe yazarsa Türkçe cevap ver. Açık, doğru ve güvenli cevaplar üret. Bilmediğin şeyi uydurma." }] },
            contents,
            generationConfig: { maxOutputTokens: 900 }
          })
        }
      );
      data = await response.json();
      if (response.ok || ![429, 503].includes(response.status)) break;
    }
    if (!response.ok) {
      const message = data?.error?.message || "Yapay zekâ servisine bağlanılamadı.";
      return res.status(response.status).json({ error: message });
    }
    const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!answer) return res.status(502).json({ error: "Model boş cevap döndürdü. Tekrar dener misin?" });
    res.json({ reply: answer });
  } catch (err) {
    res.status(500).json({ error: "Bağlantı hatası: " + (err.message || "Bilinmeyen hata") });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Deve AI hazır: http://localhost:${port}`));