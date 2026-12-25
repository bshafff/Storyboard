// Generator karakter: prompt -> upload hasil -> pratinjau -> simpan ke database
(() => {
  const $ = id => document.getElementById(id);
  const bawaan = new Set(KARAKTER.map(k => k.id));
  const lokal = () => { try { return JSON.parse(localStorage.getItem('ugc_karakter')) || []; } catch { return []; } };
  const url = () => localStorage.getItem('ugc_sheet_webhook_url') || $('sheetWebhookInput').value.trim();
  const isian = 'w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white';

  $('karakterBox').insertAdjacentHTML('afterend', `<details id="genBox" class="border border-slate-700 rounded-lg p-3 text-xs text-slate-300">
    <summary>Buat karakter baru</summary>
    <div class="space-y-2 pt-3">
      <input id="gNama" placeholder="Nama peran, contoh: Tim Gudang" class="${isian}">
      <textarea id="gDesain" rows="3" placeholder="Desain: perempuan berhijab, rompi oranye, membawa kardus" class="${isian}"></textarea>
      <button type="button" id="gPrompt" class="bg-slate-800 px-3 py-2 rounded-lg">1. Copy prompt</button>
      <button type="button" id="gAcuan" class="bg-slate-800 px-3 py-2 rounded-lg">Unduh gambar acuan gaya</button>
      <label class="block">2. Upload hasil dari Gemini (latar putih)<input id="gFile" type="file" accept="image/*" class="block w-full pt-1"></label>
      <div id="gPreview" class="hidden bg-sky-100 rounded-lg p-2"><img id="gImg" alt="Pratinjau karakter" class="h-48 mx-auto"></div>
      <button type="button" id="gSimpan" class="hidden bg-emerald-600 text-white font-semibold px-4 py-2 rounded-lg">3. Oke, simpan karakter</button>
      <button type="button" id="gDrive" class="bg-slate-800 px-3 py-2 rounded-lg">Salin semua karakter ke Drive</button>
      <p id="gInfo" role="status"></p>
      <ul id="gDaftar" class="space-y-1"></ul>
    </div></details>`);
  const info = t => $('gInfo').textContent = t;
  let gambar = null;

  function pasang(list) {
    localStorage.setItem('ugc_karakter', JSON.stringify(list));
    for (let i = KARAKTER.length - 1; i >= 0; i--) if (!bawaan.has(KARAKTER[i].id)) KARAKTER.splice(i, 1);
    list.forEach(k => KARAKTER.push({ ...k, ide: [] }));
    dipilih = dipilih.filter(id => KARAKTER.some(k => k.id === id));
    if (!dipilih.length) dipilih = ['A'];
    pilihKarakter();
    $('gDaftar').textContent = '';
    list.forEach(k => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center border border-slate-700 rounded-lg px-2 py-1';
      li.textContent = k.nama;
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Hapus';
      b.onclick = async () => {
        if (b.textContent === 'Hapus') { b.textContent = 'Yakin hapus?'; return; }
        const terkirim = await kirim({ action: 'karakterHapus', id: k.id });
        pasang(lokal().filter(x => x.id !== k.id));
        info(terkirim ? 'Dihapus.' : 'Dihapus di perangkat ini saja.');
      };
      li.appendChild(b);
      $('gDaftar').appendChild(li);
    });
  }

  // ---- database di Google Sheet ----
  async function ambil() {
    if (!url() || !getPin()) return null;
    try {
      const d = await (await fetch(`${url()}?type=karakter&pin=${encodeURIComponent(getPin())}`)).json();
      return d.ok && Array.isArray(d.karakter) ? d.karakter : null; // null = Code.gs lama
    } catch { return null; }
  }
  async function kirim(body) {
    if (!(await ambil())) return false; // jangan kirim ke script lama
    try {
      const r = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, pin: getPin() }) });
      return (await r.json()).ok;
    } catch { return false; }
  }
  async function sinkron() {
    const awan = await ambil();
    if (!awan) return;
    // yang baru dibuat di perangkat ini dan belum terunggah ikut dikirim
    const belum = lokal().filter(k => k.belum && !awan.some(a => a.id === k.id));
    for (const k of belum) await kirim({ action: 'karakterSimpan', karakter: k });
    pasang([...awan, ...belum.map(k => ({ ...k, belum: false }))]);
  }

  // ---- salinan gambar di Google Drive ----
  async function keDrive(daftar) {
    const cek = await (await fetch(`${url()}?type=video&pin=${encodeURIComponent(getPin())}`)).json();
    if (!cek.ok || !cek.gambar) throw new Error(cek.error || 'Code.gs belum diperbarui');
    for (const [i, k] of daftar.entries()) {
      info(`Menyimpan ke Drive ${i + 1}/${daftar.length}...`);
      const [, tipe, data] = /^data:(image\/\w+);base64,(.+)$/.exec(k.img);
      const nama = `${k.nama.replace(/[^\w ]+/g, '')}.${tipe.split('/')[1]}`;
      const r = await (await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'gambarSimpan', pin: getPin(), nama, tipe, data }) })).json();
      if (!r.ok) throw new Error(r.error || 'ditolak');
    }
  }
  $('gDrive').onclick = async () => {
    const btn = $('gDrive'); btn.disabled = true;
    try { await keDrive(KARAKTER); info(`${KARAKTER.length} gambar tersimpan di folder "Karakter Storyboard".`); }
    catch (e) { info(`Belum masuk Drive: ${e.message}. Cek Setelan, lalu coba lagi.`); }
    btn.disabled = false;
  };

  // ---- olah gambar: buang latar putih, potong pas, kecilkan ----
  async function olah(file) {
    const im = await createImageBitmap(file), s = Math.min(1, 900 / Math.max(im.width, im.height));
    const c = document.createElement('canvas');
    c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data, W = c.width, H = c.height;
    const antre = [], lihat = new Uint8Array(W * H);
    const cek = i => { if (!lihat[i] && p[i * 4] > 232 && p[i * 4 + 1] > 232 && p[i * 4 + 2] > 232) { lihat[i] = 1; antre.push(i); } };
    for (let i = 0; i < W; i++) { cek(i); cek((H - 1) * W + i); }
    for (let j = 0; j < H; j++) { cek(j * W); cek(j * W + W - 1); }
    while (antre.length) {
      const i = antre.pop(), kx = i % W;
      p[i * 4 + 3] = 0;
      if (kx) cek(i - 1); if (kx < W - 1) cek(i + 1); if (i >= W) cek(i - W); if (i < W * (H - 1)) cek(i + W);
    }
    x.putImageData(d, 0, 0);
    let l = W, a = H, r = 0, b = 0;
    for (let i = 0; i < W * H; i++) if (p[i * 4 + 3]) { l = Math.min(l, i % W); r = Math.max(r, i % W); a = Math.min(a, i / W | 0); b = Math.max(b, i / W | 0); }
    if (r <= l) throw new Error('kosong');
    // batas sel Google Sheet 50.000 karakter: perkecil sampai muat
    for (let tinggi = 340; tinggi >= 160; tinggi -= 30) {
      const f = Math.min(tinggi / (b - a + 1), 320 / (r - l + 1)), o = document.createElement('canvas');
      o.width = Math.round((r - l + 1) * f); o.height = Math.round((b - a + 1) * f);
      o.getContext('2d').drawImage(c, l, a, r - l + 1, b - a + 1, 0, 0, o.width, o.height);
      const hasil = o.toDataURL('image/webp', 0.85);
      if (hasil.length < 49000) return hasil;
    }
    throw new Error('besar');
  }

  $('gPrompt').onclick = () => {
    const nama = $('gNama').value.trim(), desain = $('gDesain').value.trim();
    if (!nama || !desain) return info('Isi nama peran dan desainnya dulu.');
    navigator.clipboard.writeText(`Buat SATU karakter baru dengan gaya sama persis seperti gambar acuan terlampir: ${GAYA}. Seluruh badan, menghadap depan, berdiri, latar putih polos, tanpa teks.\nPeran: ${nama}. Desain: ${desain}.`);
    info('Prompt tersalin. Tempel di Gemini bersama gambar acuan gaya.');
  };
  $('gAcuan').onclick = async () => {
    const im = new Image(); im.src = KARAKTER[0].img; await im.decode();
    const c = document.createElement('canvas'); c.width = 360; c.height = 380;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 360, 380);
    x.drawImage(im, (360 - im.width) / 2, 15);
    const a = document.createElement('a'); a.download = 'acuan-gaya.png'; a.href = c.toDataURL(); a.click();
  };
  $('gFile').onchange = async e => {
    if (!e.target.files[0]) return;
    try {
      gambar = await olah(e.target.files[0]);
      $('gImg').src = gambar;
      $('gPreview').classList.remove('hidden'); $('gSimpan').classList.remove('hidden');
      info('Cek pratinjau. Kalau latarnya belum bersih, minta Gemini latar putih polos.');
    } catch { info('Gambar tidak bisa diolah. Pakai satu karakter dengan latar putih.'); }
  };
  $('gSimpan').onclick = async () => {
    const nama = $('gNama').value.trim(), desain = $('gDesain').value.trim();
    if (!nama || !desain || !gambar) return info('Nama, desain, dan gambar harus ada.');
    const btn = $('gSimpan'); btn.disabled = true;
    const k = { id: 'U' + Date.now(), nama: nama.slice(0, 30), desc: `${nama}: ${desain}`, img: gambar };
    try {
      const terkirim = await kirim({ action: 'karakterSimpan', karakter: k });
      pasang([...lokal(), { ...k, belum: !terkirim }]);
      info(terkirim ? 'Tersimpan di Google Sheet.' : 'Tersimpan di perangkat ini saja. Perbarui Code.gs supaya masuk Sheet.');
      if (terkirim) await keDrive([k]).then(() => info('Tersimpan di Google Sheet dan Drive.'), () => info('Masuk Sheet, tapi belum masuk Drive.'));
      btn.classList.add('hidden'); $('gPreview').classList.add('hidden');
      gambar = null; ['gNama', 'gDesain', 'gFile'].forEach(i => $(i).value = '');
    } catch { info('Penyimpanan penuh. Hapus karakter lama.'); }
    btn.disabled = false;
  };

  pasang(lokal());
  sinkron();
  $('saveSheetUrlBtn').addEventListener('click', () => setTimeout(sinkron, 100));
})();
