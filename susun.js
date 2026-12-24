// Susun Storyboard: foto per scene -> satu lembar PNG / PPT (tanpa AI)
(() => {
  const list = document.getElementById('resScenes');
  list.parentElement.insertAdjacentHTML('afterend', `<div class="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
    <h3 class="text-sm font-semibold text-white">Susun Storyboard</h3>
    <p class="text-slate-400">Upload foto tiap scene, lalu unduh sebagai satu lembar. Scene tanpa foto dibiarkan kosong.</p>
    <div id="susunSlot" class="grid grid-cols-3 gap-2"></div>
    <div class="flex gap-2">
      <button type="button" id="susunPng" class="bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg">Unduh PNG</button>
      <button type="button" id="susunPpt" class="bg-emerald-600 text-white font-semibold px-4 py-2 rounded-lg">Unduh PPT</button>
    </div>
    <p id="susunInfo" class="text-slate-400"></p>
  </div>`);
  const $ = id => document.getElementById(id);
  let foto = [], kunci = '';
  const scenes = () => state.lastResult?.scenes || [];
  const judul = () => state.lastPayload?.productName || 'Storyboard';
  const waktu = i => {
    const total = parseInt(state.lastPayload?.duration) || 10, n = scenes().length;
    const d = k => +(k * total / n).toFixed(1);
    return `${d(i)}-${d(i + 1)} detik`;
  };

  function isiSlot() {
    // foto dipertahankan selama cerita dan alur scene-nya sama
    const k = judul() + '|' + scenes().map(s => s.visualAction).join('|');
    if (k !== kunci) { kunci = k; foto = []; }
    $('susunSlot').innerHTML = scenes().map((s, i) => `<label class="block border border-slate-700 rounded-lg p-1 text-center cursor-pointer">
      ${foto[i] ? `<img src="${foto[i].src}" alt="" class="w-full aspect-[9/16] object-cover rounded">` : '<span class="flex items-center justify-center aspect-[9/16] bg-slate-950 rounded text-slate-400">+ Foto</span>'}
      Scene ${i + 1}<input type="file" accept="image/*" data-i="${i}" class="sr-only"></label>`).join('');
  }
  new MutationObserver(isiSlot).observe(list, { childList: true });
  isiSlot();

  $('susunSlot').addEventListener('change', async e => {
    const file = e.target.files[0], i = +e.target.dataset.i;
    if (!file) return;
    try {
      const im = await createImageBitmap(file), s = Math.min(1, 1280 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(im, 0, 0, c.width, c.height);
      foto[i] = { src: c.toDataURL('image/jpeg', 0.9), w: c.width, h: c.height };
      isiSlot();
    } catch { $('susunInfo').textContent = 'Foto tidak bisa dibaca, pakai JPG atau PNG.'; }
  });

  // ukuran foto agar utuh (tidak terpotong) di dalam kotak
  const pas = (f, bw, bh) => { const s = Math.min(bw / f.w, bh / f.h); return { w: f.w * s, h: f.h * s, x: (bw - f.w * s) / 2, y: (bh - f.h * s) / 2 }; };

  function baris(x, teks, lebar) {
    const out = [''];
    for (const k of String(teks).split(/\s+/)) {
      const coba = (out[out.length - 1] + ' ' + k).trim();
      if (x.measureText(coba).width > lebar && out[out.length - 1]) out.push(k); else out[out.length - 1] = coba;
    }
    return out;
  }

  async function lembar() {
    const sc = scenes(), n = sc.length, kol = n <= 5 ? n : Math.ceil(n / 2), W = 360, H = 640, gap = 24;
    const c = document.createElement('canvas'), x = c.getContext('2d');
    x.font = '22px sans-serif';
    const teks = sc.map(s => baris(x, `VO: ${s.voiceOver || '-'}`, W));
    const tinggi = H + 60 + Math.max(...teks.map(t => t.length)) * 30, row = Math.ceil(n / kol);
    c.width = Math.max(kol * (W + gap) + gap, 900); c.height = 110 + row * (tinggi + gap);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#1e1b2e'; x.font = 'bold 40px sans-serif';
    x.fillText(`STORYBOARD: ${judul().toUpperCase()}`, gap, 68, c.width - gap * 2);
    for (let i = 0; i < n; i++) {
      const px = gap + (i % kol) * (W + gap), py = 110 + Math.floor(i / kol) * (tinggi + gap);
      x.fillStyle = '#f1eeff'; x.fillRect(px, py, W, H);
      if (foto[i]) {
        const im = new Image(); im.src = foto[i].src; await im.decode();
        const p = pas(foto[i], W, H);
        x.drawImage(im, px + p.x, py + p.y, p.w, p.h);
      }
      x.fillStyle = '#6d4aff'; x.font = 'bold 24px sans-serif';
      x.fillText(`${i + 1}  |  ${waktu(i)}`, px, py + H + 34);
      x.fillStyle = '#1e1b2e'; x.font = '22px sans-serif';
      teks[i].forEach((t, j) => x.fillText(t, px, py + H + 70 + j * 30, W));
    }
    return c.toDataURL('image/png');
  }

  $('susunPng').onclick = async () => {
    if (!scenes().length) return;
    const a = document.createElement('a');
    a.download = `storyboard-${judul().replace(/\W+/g, '-')}.png`;
    a.href = await lembar(); a.click();
  };

  $('susunPpt').onclick = async () => {
    if (!scenes().length) return;
    $('susunInfo').textContent = 'Menyusun PPT...';
    try {
      if (!window.PptxGenJS) await new Promise((ok, gagal) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
        s.onload = ok; s.onerror = gagal; document.head.appendChild(s);
      });
      const ppt = new PptxGenJS();
      ppt.layout = 'LAYOUT_16x9'; // 10 x 5.625 inci
      scenes().forEach((s, i) => {
        const sl = ppt.addSlide();
        if (foto[i]) { const p = pas(foto[i], 2.9, 5.1); sl.addImage({ data: foto[i].src, x: 0.3 + p.x, y: 0.26 + p.y, w: p.w, h: p.h }); }
        sl.addText(`Scene ${i + 1} (${waktu(i)})`, { x: 3.5, y: 0.4, w: 6.1, h: 0.6, fontSize: 24, bold: true, color: '6D4AFF' });
        sl.addText(`Adegan: ${s.visualAction || '-'}\n\nTeks layar: ${s.onScreenText || '-'}\n\nVO: ${s.voiceOver || '-'}`, { x: 3.5, y: 1.2, w: 6.1, h: 4, fontSize: 16, color: '1E1B2E', valign: 'top' });
      });
      await ppt.writeFile({ fileName: `storyboard-${judul().replace(/\W+/g, '-')}.pptx` });
      $('susunInfo').textContent = 'PPT terunduh.';
    } catch { $('susunInfo').textContent = 'PPT gagal dibuat. Cek internet, lalu coba lagi.'; }
  };
})();
