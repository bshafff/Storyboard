export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!process.env.APP_PIN || req.headers['x-pin'] !== process.env.APP_PIN) {
    return res.status(401).json({ error: 'PIN salah atau APP_PIN belum diset di Vercel.' });
  }

  if (req.body?.mode === 'ping') {
    return res.status(200).json({ pong: true, gemini: !!process.env.GEMINI_API_KEY });
  }

  // Suara narasi (Gemini TTS)
  if (req.body?.mode === 'tts') {
    try {
      let r, d;
      for (const m of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${process.env.GEMINI_API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: String(req.body.text || '').slice(0, 1500) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }) });
        d = await r.json();
        if (r.ok) break;
      }
      const a = d.candidates?.[0]?.content?.parts?.find(x => x.inlineData)?.inlineData;
      if (!a) throw new Error(d.error?.message || 'Suara tidak dihasilkan.');
      return res.status(200).json({ audio: a.data, mime: a.mimeType });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // AI Studio: chat bebas memakai key yang sama
  if (req.body?.mode === 'chat') {
    try {
      const { system = '', prompt = '', provider: p = 'gemini' } = req.body;
      const gemini = p === 'gemini';
      const key = gemini ? process.env.GEMINI_API_KEY : process.env.OPENROUTER_API_KEY;
      if (!key) throw new Error('API key belum diset di Vercel.');
      let r, d;
      for (const gm of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
        r = gemini
          ? await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }] }) })
          : await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ model: 'openrouter/free', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }) });
        d = await r.json();
        if (!gemini || ![429, 500, 503].includes(r.status)) break;
      }
      if (!r.ok) throw new Error(d.error?.message || 'Error dari API');
      const text = gemini ? d.candidates?.[0]?.content?.parts?.map(x => x.text || '').join('') : d.choices?.[0]?.message?.content;
      return res.status(200).json({ text: text || '' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // Baca foto acuan sekali, hasilnya JSON teks yang dipakai ulang
  if (req.body?.mode === 'vision') {
    try {
      const parts = [{ text: 'Deskripsikan foto kebun stroberi ini untuk acuan gambar kartun. Abaikan orang. Balas JSON saja: {"latar":"maks 40 kata","alat":[{"kata":"kata kunci dipisah |","bentuk":"maks 20 kata"}]}. Bahasa Indonesia, hanya yang terlihat.' }];
      for (const data of (req.body.images || []).slice(0, 4)) parts.push({ inlineData: { mimeType: 'image/jpeg', data } });
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error?.message || 'Error dari Gemini API');
      return res.status(200).json(JSON.parse(d.candidates[0].content.parts[0].text));
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  const {
    mode = 'generate',
    existingDna = null,
    patchInstruction = '',
    provider = 'gemini',
    productName,
    productDesc,
    duration = '10 detik',
    platform = 'TikTok & Shopee Video (9:16)',
    model,
    bg,
    vibe,
    ugcType,
    imageBase64,
    imageMime
  } = req.body || {};

  const systemInstruction = `Kamu adalah Creative Director video affiliate profesional.
Balas HANYA dalam JSON valid (tanpa markdown code block) dengan struktur tepat:
{
  "analysis": {
    "productType": "string",
    "targetMarket": "string",
    "painPoints": ["string", "string", "string", "string", "string"]
  },
  "imageDnaJson": {
    "aspect_ratio": "9:16",
    "grid_layout": "storyboard_panels",
    "product_lock": { "name": "string", "preserve_packaging_and_cut": true, "notes": "string" },
    "model_identity": { "profile": "string", "expression_style": "string", "keep_consistent": true },
    "environment": { "setting": "string", "lighting": "string", "palette": ["string", "string"] },
    "camera": { "lens": "string", "framing": "string", "motion": "string" },
    "text_overlay_rules": { "language": "id", "placement": "clean_safe_zone", "style": "bold_readable" }
  },
  "imageStoryboardPrompt": "Prompt ringkas bahasa Indonesia untuk generate grid storyboard ${duration}",
  "finalVideoPrompt": "Prompt siap paste ke AI Video (Veo/Kling/Hailuo) lengkap dengan VO bahasa Indonesia",
  "scenes": [
    {
      "time": "0-2s",
      "label": "Hook",
      "visualAction": "string",
      "onScreenText": "string",
      "voiceOver": "string"
    }
  ]
}`;

  const kartunPrompt = `Ini BUKAN video jualan. Buat video motion graphic kartun edukasi tentang kebun stroberi.
Tema: ${productName}
Cerita/poin/alur dari pembuat (ikuti jika ada urutan scene): ${productDesc}
Karakter utama: ${model}
Latar: ${bg}
Durasi: ${duration}. Label scene: Hook, isi, penutup. Jumlah scene tepat ${parseInt(duration) >= 30 ? 8 : parseInt(duration) >= 15 ? 6 : 5}. voiceOver tiap scene maksimal 8 kata. Tiap scene wajib punya field tambahan "cast": array berisi huruf karakter yang tampil (${req.body.castList || 'A=Grower GH, B=Ahli Hama, C=QC Buah, D=Fertigasi, E=Kru Packing, F=Maskot Stroberi'}), hanya dari karakter utama di atas.
visualAction berisi aksi karakter dan latar. Voice over bahasa Indonesia santai, maksimal 2 kata per detik. Jangan mengarang dosis, bahan aktif, atau fakta teknis yang tidak ada di cerita.`;

  const userPrompt =
    mode === 'patch' && existingDna
      ? `Patch JSON DNA berikut sesuai instruksi: "${patchInstruction}".
Pertahankan product_lock dan struktur JSON.
EXISTING_DNA: ${JSON.stringify(existingDna)}
Update juga imageStoryboardPrompt dan finalVideoPrompt jika relevan.`
      : ugcType === 'Kartun Farm'
      ? kartunPrompt
      : `Produk: ${productName}
Deskripsi: ${productDesc}
Durasi: ${duration}
Platform: ${platform}
Profil Model: ${model}
Background: ${bg}
Karakter/Vibe: ${vibe}
Tipe Video UGC: ${ugcType}
Buat 5 scene berurutan (Hook, Problem, Introduce Product, Benefit, CTA) sesuai durasi ${duration}.
Voice over harus muat diucapkan: maksimal 2 kata per detik durasi scene. Jangan mengarang klaim (bahan, penjualan, garansi, keawetan) yang tidak ada di deskripsi.`;

  try {
    let rawText = '';

    if (provider === 'gemini') {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error('GEMINI_API_KEY belum diset di Environment Variables Vercel.');

      const parts = [{ text: `${systemInstruction}\n\n${userPrompt}` }];
      if (imageBase64 && imageMime && mode !== 'patch') {
        parts.push({ inlineData: { mimeType: imageMime, data: imageBase64 } });
      }

      // Kalau model penuh (429/500/503), coba model cadangan
      let r, data;
      for (const gm of ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']) {
        r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${gm}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts }],
              generationConfig: { responseMimeType: 'application/json' }
            })
          }
        );
        data = await r.json();
        if (![429, 500, 503].includes(r.status)) break;
      }
      if (!r.ok) throw new Error(data.error?.message || 'Error dari Gemini API');
      rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const apiKey = process.env.OPENROUTER_API_KEY;
      if (!apiKey) throw new Error('OPENROUTER_API_KEY belum diset di Environment Variables Vercel.');

      const modelMap = {
        'openrouter-auto': 'openrouter/free'
      };

      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelMap[provider] || 'openrouter/free',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error?.message || 'Error dari OpenRouter API');
      rawText = data.choices?.[0]?.message?.content || '';
    }

    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
