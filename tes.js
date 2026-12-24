// Setelan: cek PIN di Vercel dan sambungan Apps Script
(() => {
  const box = document.getElementById('sheetCfgBox');
  box.insertAdjacentHTML('beforeend', `<button type="button" id="tesBtn" class="bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">Tes Koneksi</button>
    <ul id="tesHasil" class="text-xs space-y-1" role="status"></ul>`);
  const $ = id => document.getElementById(id);
  const baris = (ok, teks) => {
    const li = document.createElement('li');
    li.style.color = ok ? '#047857' : '#b91c1c';
    li.textContent = `${ok ? '✅' : '❌'} ${teks}`;
    $('tesHasil').appendChild(li);
  };

  async function cekVercel(pin) {
    try {
      const r = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-pin': pin }, body: JSON.stringify({ mode: 'ping' }), signal: AbortSignal.timeout(20000) });
      if (r.status === 401) return baris(false, 'PIN tidak cocok dengan APP_PIN di Vercel (atau belum Redeploy).');
      const d = await r.json();
      if (!d.pong) return baris(false, 'Server Vercel belum versi terbaru. Upload api/generate.js.');
      baris(true, 'PIN cocok dengan Vercel.');
      baris(d.gemini, d.gemini ? 'Key Gemini tersedia.' : 'GEMINI_API_KEY belum diset di Vercel.');
    } catch { baris(false, 'Server Vercel tidak bisa dihubungi.'); }
  }

  async function cekSheet(url, pin) {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) return baris(false, 'URL Sheet harus diawali script.google.com dan diakhiri /exec.');
    const panggil = async p => (await fetch(`${url}?pin=${encodeURIComponent(p)}`, { signal: AbortSignal.timeout(20000) })).json();
    try {
      const d = await panggil(pin);
      if (!d.ok) return baris(false, /PIN/i.test(d.error) ? 'Sheet tersambung, tapi PIN tidak cocok dengan APP_PIN di Script properties.' : `Script error: ${d.error}`);
      // PIN asal-asalan harus ditolak; kalau lolos, script lama yang belum dikunci
      const asal = await panggil(pin + '-salah');
      if (asal.ok) return baris(false, 'Sheet tersambung, tapi belum dikunci PIN. Tempel Code.gs baru, lalu deploy New version.');
      baris(true, 'Sheet tersambung dan PIN cocok.');
    } catch {
      baris(false, 'Sheet tidak bisa dibaca. Cek di Apps Script: Execute as "Me", Who has access "Anyone", lalu deploy New version.');
    }
  }

  $('tesBtn').addEventListener('click', async () => {
    const btn = $('tesBtn'), pin = $('pinInput').value.trim(), url = $('sheetWebhookInput').value.trim();
    $('tesHasil').textContent = '';
    if (!pin) return baris(false, 'Isi PIN dulu.');
    $('saveSheetUrlBtn').click(); // yang dites = yang tersimpan
    btn.disabled = true; btn.textContent = 'Mengetes...';
    await cekVercel(pin);
    await cekSheet(url, pin);
    btn.disabled = false; btn.textContent = 'Tes Koneksi';
  });
})();
