// Menu "Tim AI": alat dikelompokkan per kerjaan
(() => {
  const GRUP = [['agent', 'Agent 24/7', 'Jalan terus di server'], ['coding', 'Coding', 'Nulis dan benerin kode'], ['riset', 'Riset', 'Cari dan rangkum sumber'], ['oto', 'Otomatisasi', 'Sambungkan alur kerja'], ['model', 'Akses Model', 'Banyak model, satu tempat']];
  const BAWAAN = [
    ['agent', 'Hermes Agent', 'Agen mandiri, butuh server sendiri', 'https://github.com/NousResearch/hermes-agent'],
    ['agent', 'Manus', 'Titip tugas panjang, gratis terbatas', 'https://manus.im'],
    ['coding', 'Antigravity', 'Agen coding dari Google', 'https://antigravity.google'],
    ['coding', 'Codex', 'Tugas coding cepat lewat ChatGPT', 'https://chatgpt.com/codex'],
    ['coding', 'OpenCode', 'Agen terminal open source', 'https://opencode.ai'],
    ['coding', 'Cline', 'Ekstensi VS Code', 'https://cline.bot'],
    ['riset', 'Gemini', 'Tanya, cari, buat gambar', 'https://gemini.google.com'],
    ['riset', 'ChatGPT', 'Tanya dan susun tulisan', 'https://chatgpt.com'],
    ['riset', 'Perplexity', 'Jawaban disertai sumber', 'https://www.perplexity.ai'],
    ['riset', 'NotebookLM', 'Rangkum dokumen sendiri', 'https://notebooklm.google.com'],
    ['oto', 'Apps Script', 'Otomatisasi Sheet, bisa dijadwal', 'https://script.google.com'],
    ['oto', 'n8n', 'Alur kerja, gratis kalau self-host', 'https://n8n.io'],
    ['model', 'AI Studio (app ini)', 'Prompt, MOM, PPT', '#studio'],
    ['model', 'OpenRouter', 'Ada model gratis', 'https://openrouter.ai'],
    ['model', 'Ollama', 'Model di komputer sendiri', 'https://ollama.com']
  ];
  const $ = id => document.getElementById(id);
  const punyaku = () => { try { return JSON.parse(localStorage.getItem('ugc_tim')) || []; } catch { return []; } };
  const simpan = l => { try { localStorage.setItem('ugc_tim', JSON.stringify(l)); } catch {} };
  const el = (tag, cls, teks) => { const e = document.createElement(tag); e.className = cls || ''; if (teks) e.textContent = teks; return e; };
  const isian = 'w-full border border-slate-700 rounded-lg px-3 py-2 text-xs';

  document.head.insertAdjacentHTML('beforeend', '<style>#timSection{display:none}body[data-view="tim"]>main>#timSection{display:flex}body[data-view="tim"]>main>:not(#judul):not(#timSection){display:none!important}</style>');
  document.querySelector('#side [data-nav="studio"]').insertAdjacentHTML('afterend', '<button type="button" data-nav="tim">Tim AI</button>');
  document.querySelector('body > main').insertAdjacentHTML('beforeend', `<div id="timSection" class="flex-col gap-4">
    <div id="timGrup" class="space-y-4"></div>
    <details class="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs">
      <summary class="font-semibold">Tambah alat sendiri</summary>
      <div class="space-y-2 pt-3">
        <select id="tGrup" aria-label="Kelompok" class="${isian}">${GRUP.map(g => `<option value="${g[0]}">${g[1]}</option>`).join('')}</select>
        <input id="tNama" placeholder="Nama, contoh: App Prosesing" class="${isian}">
        <input id="tGuna" placeholder="Dipakai buat apa" class="${isian}">
        <input id="tUrl" type="url" placeholder="https://..." class="${isian}">
        <button type="button" id="tSimpan" class="bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg">Simpan</button>
        <p id="tInfo" role="status"></p>
      </div>
    </details></div>`);

  function gambar() {
    const wadah = $('timGrup'); wadah.textContent = '';
    const semua = [...BAWAAN.map(([g, nama, guna, url]) => ({ g, nama, guna, url })), ...punyaku()];
    GRUP.forEach(([id, judul, ket], n) => {
      const kotak = el('section', 'bg-slate-900 border border-slate-800 rounded-xl p-4');
      kotak.appendChild(el('h2', 'text-base font-semibold', `0${n + 1}  ${judul}`));
      kotak.appendChild(el('p', 'text-xs text-slate-400 mb-3', ket));
      const grid = el('div', 'grid grid-cols-2 sm:grid-cols-4 gap-2');
      semua.filter(a => a.g === id).forEach(a => {
        const kartu = el('div', 'border border-slate-700 rounded-lg p-3 flex flex-col gap-1');
        const buka = el('a', 'block flex-1');
        buka.href = a.url;
        if (a.url === '#studio') buka.onclick = e => { e.preventDefault(); document.querySelector('#side [data-nav="studio"]').click(); };
        else { buka.target = '_blank'; buka.rel = 'noopener'; }
        buka.append(el('b', 'block text-sm', a.nama), el('span', 'text-xs text-slate-400', a.guna));
        kartu.appendChild(buka);
        if (a.id) {
          const hapus = el('button', 'text-xs text-slate-400 self-start', 'Hapus');
          hapus.type = 'button';
          hapus.onclick = () => {
            if (hapus.textContent === 'Hapus') { hapus.textContent = 'Yakin hapus?'; return; }
            simpan(punyaku().filter(x => x.id !== a.id)); gambar();
          };
          kartu.appendChild(hapus);
        }
        grid.appendChild(kartu);
      });
      kotak.appendChild(grid); wadah.appendChild(kotak);
    });
  }

  $('tSimpan').onclick = () => {
    const nama = $('tNama').value.trim(), url = $('tUrl').value.trim();
    if (!nama || !/^https?:\/\//.test(url)) { $('tInfo').textContent = 'Isi nama dan alamat yang diawali https://'; return; }
    simpan([...punyaku(), { id: Date.now(), g: $('tGrup').value, nama, guna: $('tGuna').value.trim(), url }]);
    ['tNama', 'tGuna', 'tUrl'].forEach(i => $(i).value = '');
    $('tInfo').textContent = 'Tersimpan.'; gambar();
  };

  const tombol = document.querySelector('#side [data-nav="tim"]');
  tombol.onclick = () => {
    document.body.classList.remove('studio');
    document.body.dataset.view = 'tim';
    $('judul').textContent = 'Tim AI';
    document.querySelectorAll('#side button').forEach(x => x.removeAttribute('aria-current'));
    tombol.setAttribute('aria-current', 'page');
    window.scrollTo(0, 0);
  };
  gambar();
})();
