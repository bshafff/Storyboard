export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!process.env.APP_PIN || req.headers['x-pin'] !== process.env.APP_PIN) {
    return res.status(401).json({ error: 'PIN salah atau APP_PIN belum diset di Vercel.' });
  }

  if (req.body?.mode === 'vision') {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error('GEMINI_API_KEY belum diset di Environment Variables Vercel.');

      const parts = [
        {
          text: 'Deskripsikan foto kebun stroberi ini untuk acuan gambar kartun. Abaikan orang. Balas JSON saja: {"latar":"maks 40 kata","alat":[{"kata":"kata kunci dipisah |","bentuk":"maks 20 kata"}]}. Bahasa Indonesia, hanya yang terlihat.'
        }
      ];
      for (const data of (req.body.images || []).slice(0, 4)) {
        parts.push({ inlineData: { mimeType: 'image/jpeg', data } });
      }

      let r, d;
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
        d = await r.json();
        if (![429, 500, 503].includes(r.status)) break;
      }
      if (!r?.ok) throw new Error(d?.error?.message || 'Error dari Gemini API');
      const txt = d?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return res.status(200).json(JSON.parse(txt.replace(/```json|```/g, '').trim()));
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
    stylePreset = 'Editorial Clean + Safe Zone 9:16',
    safeZone = { top: 180, bottom: 320, right: 140, left: 64 },
    model,
    bg,
    vibe,
    ugcType,
    imageBase64,
    imageMime
  } = req.body || {};

  const isKartun = ugcType === 'Kartun Farm';

  const systemInstruction = `Kamu adalah Creative Director video affiliate & motion graphic berbasis kode.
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
    "safe_zone_px": { "top": 180, "bottom": 320, "right": 140, "left": 64 },
    "clean_output_rules": { "no_scene_labels": true, "no_timer": true, "no_code_overlay": true },
    "product_lock": { "name": "string", "preserve_packaging_and_cut": true, "notes": "string" },
    "model_identity": { "profile": "string", "expression_style": "string", "keep_consistent": true },
    "environment": { "setting": "string", "lighting": "string", "palette": ["string", "string"] },
    "camera": { "lens": "string", "framing": "string", "motion": "string" },
    "text_overlay_rules": { "language": "id", "placement": "clean_safe_zone", "style": "bold_readable" }
  },
  "imageStoryboardPrompt": "Prompt ringkas bahasa Indonesia untuk generate grid storyboard ${duration}",
  "finalVideoPrompt": "Prompt siap paste ke AI / kode animasi lengkap dengan VO bahasa Indonesia",
  "scenes": [
    {
      "time": "0-15s",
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
Preset Style: ${stylePreset}
Karakter utama: ${model}
Latar: ${bg}
Durasi: ${duration}. Safe Zone 9:16: ${JSON.stringify(safeZone)}.
ATURAN WAJIB (CLEAN OUTPUT): Dilarang menampilkan label scene, timer/stopwatch, FPS, atau kode apa pun di dalam frame video.
Label scene: Hook, isi, penutup. Jumlah scene tepat ${parseInt(duration, 10) >= 60 ? 6 : parseInt(duration, 10) >= 30 ? 8 : parseInt(duration, 10) >= 15 ? 6 : 5}. voiceOver tiap scene maksimal 8 kata. Tiap scene wajib punya field tambahan "cast": array berisi huruf karakter yang tampil (A=Grower GH, B=Ahli Hama, C=QC Buah, D=Fertigasi, E=Kru Packing, F=Maskot Stroberi), hanya dari karakter utama di atas.
visualAction berisi aksi karakter dan latar. Voice over bahasa Indonesia santai, maksimal 2 kata per detik. Jangan mengarang dosis, bahan aktif, atau fakta teknis yang tidak ada di cerita.
${mode === 'code_anim' ? 'Isi "finalVideoPrompt" dengan master prompt 1 file HTML/JS animasi >60 detik (HTML5 Canvas + CSS easing + Web Audio API SFX sinkron + VO Indonesia).' : ''}`;

  const codeAnimPrompt = `Buat spesifikasi & prompt kode animasi berbasis kode (HTML5 Canvas + CSS easing + Web Audio API SFX sinkron + naskah VO Indonesia) berdurasi ${duration} untuk "${productName}".
Konteks/deskripsi: ${productDesc}
Platform: ${platform} | Preset Style: ${stylePreset} | Vibe: ${vibe}
Safe Zone 9:16: ${JSON.stringify(safeZone)}
ATURAN WAJIB (CLEAN OUTPUT):
- Dilarang menampilkan label scene, timer/stopwatch, FPS, atau kode apa pun di dalam frame video.
- Gunakan perubahan state aset, parallax, dan transisi yang bervariasi agar tidak monoton.
- Isi "finalVideoPrompt" dengan master prompt siap copy-paste ke Gemini Free / Claude AI agar menghasilkan 1 file HTML/JS animasi lengkap >60 detik dengan Web Audio API SFX + naskah VO Bahasa Indonesia.
- Buat 5-6 scene berurutan yang mencakup seluruh durasi ${duration}.`;

  const userPrompt =
    mode === 'patch' && existingDna
      ? `Patch JSON DNA berikut sesuai instruksi: "${patchInstruction}".
Pertahankan product_lock dan struktur JSON.
EXISTING_DNA: ${JSON.stringify(existingDna)}
Update juga imageStoryboardPrompt dan finalVideoPrompt jika relevan.`
      : isKartun
      ? kartunPrompt
      : mode === 'code_anim'
      ? codeAnimPrompt
      : `Produk: ${productName}
Deskripsi: ${productDesc}
Durasi: ${duration}
Platform: ${platform}
Style Preset: ${stylePreset}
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
      if (imageBase64 && imageMime && mode !== 'patch' && !isKartun) {
        parts.push({ inlineData: { mimeType: imageMime, data: imageBase64 } });
      }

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
      if (!r?.ok) throw new Error(data?.error?.message || 'Error dari Gemini API');
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const apiKey = process.env.OPENROUTER_API_KEY;
      if (!apiKey) throw new Error('OPENROUTER_API_KEY belum diset di Environment Variables Vercel.');

      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error?.message || 'Error dari OpenRouter API');
      rawText = data?.choices?.[0]?.message?.content || '';
    }

    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
