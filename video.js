// Pabrik video: produk + foto -> naskah -> suara -> video jadi (direkam di browser)
(() => {
  const $ = id => document.getElementById(id);
  const baca = () => { try { return JSON.parse(localStorage.getItem('ugc_produk')) || []; } catch { return []; } };
  const tulis = l => localStorage.setItem('ugc_produk', JSON.stringify(l));
  const isian = 'w-full border border-slate-700 rounded-lg px-3 py-2 text-sm';
  let pilih = baca()[0]?.id, hasilUrl = '';

  document.head.insertAdjacentHTML('beforeend', '<style>#pabrik{display:none}body[data-view="pabrik"]>main>#pabrik{display:flex}body[data-view="pabrik"]>main>:not(#judul):not(#pabrik){display:none!important}</style>');
  document.querySelector('#side [data-nav="produk"]').insertAdjacentHTML('beforebegin', '<button type="button" data-nav="pabrik">Buat Video</button>');
  document.querySelector('body > main').insertAdjacentHTML('beforeend', `<div id="pabrik" class="flex-col gap-4">
    <div class="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
      <p class="text-sm font-semibold">Produk atau topik</p>
      <div id="vProduk" class="flex flex-wrap gap-2"></div>
      <details id="vBaru" class="text-xs"><summary>+ Produk baru</summary><div class="space-y-2 pt-3">
        <input id="vNama" placeholder="Nama produk atau topik" class="${isian}">
        <textarea id="vDesk" rows="3" placeholder="Keterangan yang benar: keunggulan, ukuran, dan lain-lain" class="${isian}"></textarea>
        <label class="block">Foto (1 sampai 4)<input id="vFoto" type="file" accept="image/*" multiple class="block pt-1"></label>
        <button type="button" id="vSimpan" class="bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg">Simpan produk</button>
      </div></details>
      <label class="block text-xs">Pembawa acara<select id="vTokoh" class="${isian}"></select></label>
      <label class="block text-xs">Arahan khusus (boleh kosong)<input id="vArah" placeholder="misal: bahas bahannya yang adem" class="${isian}"></label>
      <button type="button" id="vBuat" class="w-full bg-blue-600 text-white font-bold py-3 rounded-xl">Buat video</button>
      <p id="vInfo" class="text-sm" role="status"></p>
    </div>
    <div id="vHasil" class="hidden bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-center">
      <video id="vPutar" controls playsinline class="mx-auto rounded-lg" style="max-height:60vh"></video>
      <a id="vUnduh" class="inline-block bg-emerald-600 text-white font-semibold px-4 py-2 rounded-lg text-sm">Unduh video</a>
      <a id="vDrive" target="_blank" rel="noopener" class="hidden inline-block bg-slate-800 px-4 py-2 rounded-lg text-sm">Buka di Drive</a>
    </div>
    <canvas id="vKanvas" width="720" height="1280" class="hidden mx-auto rounded-lg" style="max-height:60vh"></canvas></div>`);
  const info = t => $('vInfo').textContent = t;

  function daftar() {
    const l = baca(); $('vProduk').textContent = '';
    if (!l.some(p => p.id === pilih)) pilih = l[0]?.id;
    l.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip flex items-center gap-2 border border-slate-700 rounded-lg px-2 py-1 text-sm' + (p.id === pilih ? ' chip-active' : '');
      const im = new Image(); im.src = p.foto[0]; im.alt = ''; im.style.cssText = 'width:36px;height:36px;object-fit:cover;border-radius:6px';
      b.append(im, p.nama); b.onclick = () => { pilih = p.id; daftar(); };
      $('vProduk').appendChild(b);
    });
    if (!l.length) $('vBaru').open = true;
    const lama = $('vTokoh').value;
    $('vTokoh').textContent = '';
    [{ id: '', nama: 'Tanpa karakter' }, ...KARAKTER].forEach(k => $('vTokoh').add(new Option(k.nama, k.id)));
    $('vTokoh').value = lama;
  }

  const gambar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function kecil(file) {
    const im = await createImageBitmap(file), s = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * s; c.height = im.height * s;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  }
  $('vSimpan').onclick = async () => {
    const nama = $('vNama').value.trim(), desk = $('vDesk').value.trim(), files = [...$('vFoto').files].slice(0, 4);
    if (!nama || !desk || !files.length) return info('Isi nama, keterangan, dan minimal 1 foto.');
    try {
      const p = { id: Date.now(), nama, desk, foto: await Promise.all(files.map(kecil)) };
      tulis([...baca(), p]); pilih = p.id; $('vBaru').open = false;
      ['vNama', 'vDesk', 'vFoto'].forEach(i => $(i).value = ''); daftar(); info('Produk tersimpan.');
    } catch { info('Gagal menyimpan. Coba foto lain atau kurangi jumlahnya.'); }
  };

  async function api(body) {
    const r = await fetch('/api/generate', { method: 'POST', headers: apiHeaders(), body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Server menolak permintaan.');
    return d;
  }
  async function suara(ac, teks) {
    const d = await api({ mode: 'tts', text: teks });
    const b = Uint8Array.from(atob(d.audio), c => c.charCodeAt(0));
    if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF') return ac.decodeAudioData(b.buffer);
    const rate = +(/rate=(\d+)/.exec(d.mime || '')?.[1] || 24000), n = new Int16Array(b.buffer, 0, b.length >> 1);
    const buf = ac.createBuffer(1, n.length, rate), ch = buf.getChannelData(0);
    n.forEach((v, i) => ch[i] = v / 32768);
    return buf;
  }

  function teksBungkus(x, teks, y) {
    const baris = [''];
    teks.split(/\s+/).forEach(k => {
      const c = (baris[baris.length - 1] + ' ' + k).trim();
      if (x.measureText(c).width > 620 && baris[baris.length - 1]) baris.push(k); else baris[baris.length - 1] = c;
    });
    baris.forEach((t, i) => { x.strokeText(t, 360, y + i * 62); x.fillText(t, 360, y + i * 62); });
  }

  function bingkai(x, o, t) {
    let i = 0; while (i < o.akhir.length - 1 && t > o.akhir[i]) i++;
    const mulai = i ? o.akhir[i - 1] : 0, p = Math.min(1, (t - mulai) / (o.akhir[i] - mulai));
    const f = o.foto[i % o.foto.length], s = o.scenes[i];
    // latar: foto diperbesar dan diburamkan
    x.filter = 'blur(30px) brightness(0.55)';
    const b = Math.max(720 / f.width, 1280 / f.height) * 1.15;
    x.drawImage(f, (720 - f.width * b) / 2, (1280 - f.height * b) / 2, f.width * b, f.height * b);
    x.filter = 'none';
    // foto produk utuh, zoom pelan
    const u = Math.min(660 / f.width, 640 / f.height) * (1 + 0.08 * p);
    x.globalAlpha = Math.min(1, p * 6 + 0.15);
    x.drawImage(f, (720 - f.width * u) / 2, 540 - f.height * u / 2, f.width * u, f.height * u);
    x.globalAlpha = 1;
    if (o.tokoh) {
      const h = 230, w = o.tokoh.width * h / o.tokoh.height;
      x.drawImage(o.tokoh, 20, 1040 + Math.sin(t * 6) * 8, w, h);
    }
    x.textAlign = 'center'; x.lineJoin = 'round'; x.strokeStyle = '#14142b'; x.lineWidth = 12;
    x.font = 'bold 56px sans-serif'; x.fillStyle = '#ffd84d'; teksBungkus(x, s.onScreenText || o.nama, 110);
    x.font = 'bold 44px sans-serif'; x.fillStyle = '#fff'; teksBungkus(x, s.voiceOver || '', 930);
  }

  $('vBuat').onclick = async () => {
    const p = baca().find(x => x.id === pilih), btn = $('vBuat');
    if (!p) return info('Simpan satu produk dulu.');
    if (!getPin()) return info('Isi PIN di menu Setelan dulu.');
    if (!window.MediaRecorder) return info('Browser ini tidak bisa merekam. Pakai Chrome.');
    const ac = new AudioContext(); // dibuat saat tombol ditekan supaya suara diizinkan
    btn.disabled = true; $('vHasil').classList.add('hidden');
    try {
      info('1/3 Menulis naskah...');
      const naskah = await api({ mode: 'generate', provider: 'gemini', productName: p.nama, productDesc: `${p.desk}\n${$('vArah').value}`, duration: '10 detik', platform: 'TikTok / Shopee (9:16)', model: 'Tanpa Model', bg: 'Foto produk', vibe: 'Natural / UGC', ugcType: 'Review Jujur' });
      const scenes = (naskah.scenes || []).filter(s => s.voiceOver);
      if (!scenes.length) throw new Error('Naskah kosong, coba lagi.');
      info('2/3 Membuat suara...');
      const audio = await suara(ac, scenes.map(s => s.voiceOver).join(' '));
      info('3/3 Merekam video, biarkan layar ini terbuka...');
      const foto = await Promise.all(p.foto.map(gambar));
      const k = KARAKTER.find(x => x.id === $('vTokoh').value);
      const total = scenes.reduce((n, s) => n + s.voiceOver.length, 0);
      let jalan = 0;
      const o = { nama: p.nama, scenes, foto, tokoh: k && await gambar(k.img), akhir: scenes.map(s => (jalan += s.voiceOver.length) / total * audio.duration) };
      const c = $('vKanvas'), x = c.getContext('2d');
      c.classList.remove('hidden'); bingkai(x, o, 0);
      const tujuan = ac.createMediaStreamDestination(), sumber = ac.createBufferSource();
      sumber.buffer = audio; sumber.connect(tujuan); sumber.connect(ac.destination);
      const tipe = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const rek = new MediaRecorder(new MediaStream([...c.captureStream(30).getVideoTracks(), ...tujuan.stream.getAudioTracks()]), { mimeType: tipe, videoBitsPerSecond: 4e6 });
      const data = [];
      rek.ondataavailable = e => data.push(e.data);
      const selesai = new Promise(ok => rek.onstop = ok);
      await ac.resume(); rek.start(); sumber.start();
      const awal = ac.currentTime;
      await new Promise(ok => (function putar() {
        const t = ac.currentTime - awal;
        bingkai(x, o, Math.min(t, audio.duration));
        t < audio.duration + 0.4 ? requestAnimationFrame(putar) : ok();
      })());
      rek.stop(); await selesai;
      URL.revokeObjectURL(hasilUrl);
      const blob = new Blob(data, { type: tipe.split(';')[0] });
      hasilUrl = URL.createObjectURL(blob);
      const ext = tipe.includes('mp4') ? 'mp4' : 'webm';
      $('vPutar').src = hasilUrl;
      $('vUnduh').href = hasilUrl; $('vUnduh').download = `${p.nama.replace(/\W+/g, '-')}.${ext}`;
      $('vHasil').classList.remove('hidden'); c.classList.add('hidden');
      $('vDrive').classList.add('hidden');
      info(`Video jadi (${ext}). Menyimpan ke Drive...`);
      try {
        $('vDrive').href = await keDrive(blob, $('vUnduh').download);
        $('vDrive').classList.remove('hidden');
        info(`Video jadi (${ext}) dan tersimpan di Drive.`);
      } catch (e) { info(`Video jadi (${ext}), tapi belum masuk Drive: ${e.message}. Unduh sebelum halaman ditutup.`); }
    } catch (e) { info(`Gagal: ${e.message}`); }
    ac.close(); btn.disabled = false;
  };

  // Simpan ke Google Drive lewat Apps Script
  async function keDrive(blob, nama) {
    const url = localStorage.getItem('ugc_sheet_webhook_url') || $('sheetWebhookInput').value.trim();
    // cek dulu: script lama akan menganggap kiriman ini sebagai baris riwayat
    const cek = await (await fetch(`${url}?type=video&pin=${encodeURIComponent(getPin())}`)).json();
    if (!cek.ok) throw new Error(cek.error || 'ditolak');
    if (!cek.drive) throw new Error('Code.gs belum diperbarui');
    const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
    const r = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'videoSimpan', pin: getPin(), nama, tipe: blob.type, data }) })).json();
    if (!r.ok) throw new Error(r.error || 'ditolak');
    return r.url;
  }

  const tombol = document.querySelector('#side [data-nav="pabrik"]');
  tombol.onclick = () => {
    document.body.classList.remove('studio'); document.body.dataset.view = 'pabrik';
    $('judul').textContent = 'Mau bikin video apa hari ini?';
    document.querySelectorAll('#side button').forEach(x => x.removeAttribute('aria-current'));
    tombol.setAttribute('aria-current', 'page'); daftar(); window.scrollTo(0, 0);
  };
  tombol.click();
})();
