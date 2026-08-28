'use strict';

const $ = (id) => document.getElementById(id);
const ROW = 30;

let worker = null;
let currentFile = null;
let pageCount = 0;
let selected = new Set(); // 0-indexed
let mode = 'extract';

/* ---------- Worker ---------- */
function initWorker() {
  try {
    worker = new Worker('js/worker.js');
    return true;
  } catch (e) {
    showFatal(
      'Web Worker tidak bisa dijalankan. Buka lewat server lokal agar fitur pemrosesan ribuan halaman optimal: ' +
      '<br><code>python3 -m http.server 8000</code> lalu buka <code>http://localhost:8000</code>'
    );
    return false;
  }
}

/* ---------- File handling ---------- */
function handleFile(file) {
  if (!file || file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    alert('File harus PDF.');
    return;
  }
  currentFile = file;
  selected = new Set();
  $('workspace').classList.remove('hidden');
  $('dropzone').classList.add('hidden');
  $('fileName').textContent = file.name;
  $('fileMeta').textContent = '· memuat…';
  $('result').classList.add('hidden');
  resetProgress();

  postToWorker({ action: 'info', file }, (msg) => {
    if (msg.type === 'info') {
      pageCount = msg.info.pageCount;
      $('fileMeta').textContent = `· ${pageCount} halaman · ${fmtSize(msg.info.size)}`;
      buildList();
      updateSelCount();
    } else if (msg.type === 'error') {
      showFatal('Gagal membaca PDF: ' + msg.message);
    }
  });
}

function postToWorker(payload, onMessage) {
  const id = Date.now() + Math.random();
  const handler = (e) => {
    const d = e.data;
    if (d.id !== id) return;
    if (d.type === 'error') {
      worker.removeEventListener('message', handler);
      onMessage(d);
      return;
    }
    onMessage(d);
    if (d.type === 'done' || d.type === 'error' || d.type === 'info') {
      worker.removeEventListener('message', handler);
    }
  };
  worker.addEventListener('message', handler);
  worker.postMessage({ ...payload, id });
}

/* ---------- Page spec parser ---------- */
function parseSpec(spec, max) {
  const set = new Set();
  const parts = spec.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map((s) => s.trim());
      let start = a === '' ? 1 : parseInt(a, 10);
      let end = b === '' ? max : parseInt(b, 10);
      if (isNaN(start)) start = 1;
      if (isNaN(end)) end = max;
      if (start > end) [start, end] = [end, start];
      for (let i = start; i <= end; i++) set.add(i);
    } else {
      const n = parseInt(part, 10);
      if (!isNaN(n)) set.add(n);
    }
  }
  const out = [];
  set.forEach((p) => { if (p >= 1 && p <= max) out.push(p - 1); });
  return out.sort((a, b) => a - b);
}

/* ---------- Virtual list ---------- */
function buildList() {
  const inner = $('pageListInner');
  inner.style.height = pageCount * ROW + 'px';
  renderList();
}

function renderList() {
  const listEl = $('pageList');
  const inner = $('pageListInner');
  const scrollTop = listEl.scrollTop;
  const start = Math.max(0, Math.floor(scrollTop / ROW) - 2);
  const visible = Math.ceil(listEl.clientHeight / ROW) + 4;
  const end = Math.min(pageCount, start + visible);
  let html = '';
  for (let i = start; i < end; i++) {
    const checked = selected.has(i) ? 'checked' : '';
    const top = i * ROW;
    html += `<label class="page-row" style="position:absolute;top:${top}px;height:${ROW}px;width:100%" data-idx="${i}">` +
      `<input type="checkbox" ${checked} data-idx="${i}"/> Halaman ${i + 1}</label>`;
  }
  inner.innerHTML = html;
}

$('pageList').addEventListener('scroll', renderList);
$('pageListInner').addEventListener('change', (e) => {
  const idx = parseInt(e.target.dataset.idx, 10);
  if (e.target.checked) selected.add(idx); else selected.delete(idx);
  updateSelCount();
});

function updateSelCount() {
  const n = selected.size;
  $('selCount').textContent = `${n} halaman dipilih`;
}

/* ---------- Buttons ---------- */
$('browseBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', (e) => handleFile(e.target.files[0]));
$('resetBtn').addEventListener('click', () => location.reload());

const dz = $('dropzone');
['dragover', 'dragenter'].forEach((ev) =>
  dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); })
);
['dragleave', 'drop'].forEach((ev) =>
  dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); })
);
dz.addEventListener('drop', (e) => {
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
dz.addEventListener('click', () => $('fileInput').click());

document.querySelectorAll('.tab').forEach((t) =>
  t.addEventListener('click', () => {
    mode = t.dataset.mode;
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
    t.classList.add('active');
    $('panel-extract').classList.toggle('hidden', mode !== 'extract');
    $('panel-split').classList.toggle('hidden', mode !== 'split');
    $('runBtn').textContent = mode === 'extract' ? 'Ekstrak' : 'Split';
  })
);

$('applySpec').addEventListener('click', () => {
  const idx = parseSpec($('specInput').value, pageCount);
  selected = new Set(idx);
  renderList();
  updateSelCount();
});
$('selAll').addEventListener('click', () => {
  selected = new Set(Array.from({ length: pageCount }, (_, i) => i));
  renderList(); updateSelCount();
});
$('selClear').addEventListener('click', () => { selected.clear(); renderList(); updateSelCount(); });
$('selInvert').addEventListener('click', () => {
  const next = new Set();
  for (let i = 0; i < pageCount; i++) if (!selected.has(i)) next.add(i);
  selected = next; renderList(); updateSelCount();
});

$('applyEven').addEventListener('click', () => {
  const n = Math.max(2, parseInt($('splitEven').value, 10) || 2);
  const size = Math.ceil(pageCount / n);
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = i * size + 1;
    const b = Math.min(pageCount, (i + 1) * size);
    if (a > pageCount) break;
    lines.push(`${a}-${b} Bagian${i + 1}`);
  }
  $('splitSpec').value = lines.join('\n');
});

/* ---------- Run ---------- */
$('runBtn').addEventListener('click', () => {
  if (!currentFile) return;
  if (mode === 'extract') {
    if (selected.size === 0) { alert('Pilih minimal 1 halaman.'); return; }
    runJob({ action: 'extract', file: currentFile, pages: [...selected].sort((a, b) => a - b) });
  } else {
    const groups = parseSplitSpec($('splitSpec').value);
    if (!groups.length) { alert('Tentukan range split yang valid.'); return; }
    runJob({ action: 'split', file: currentFile, groups });
  }
});

function parseSplitSpec(text) {
  const groups = [];
  text.split('\n').map((s) => s.trim()).filter(Boolean).forEach((line) => {
    const m = line.match(/^(\d+)\s*-\s*(\d+)(?:\s+(.*))?$/);
    if (!m) return;
    let a = parseInt(m[1], 10), b = parseInt(m[2], 10);
    if (a > b) [a, b] = [b, a];
    const pages = [];
    for (let i = a; i <= b; i++) if (i >= 1 && i <= pageCount) pages.push(i - 1);
    if (pages.length) groups.push({ name: (m[3] || `part${groups.length + 1}`).trim(), pages });
  });
  return groups;
}

function runJob(payload) {
  $('runBtn').disabled = true;
  showProgress(0, 'Memulai…');
  postToWorker(payload, (msg) => {
    if (msg.type === 'progress') {
      showProgress(msg.value, msg.label || '');
    } else if (msg.type === 'done') {
      hideProgress();
      showResult(msg.files);
      $('runBtn').disabled = false;
    } else if (msg.type === 'error') {
      hideProgress();
      showFatal('Gagal memproses: ' + msg.message);
      $('runBtn').disabled = false;
    }
  });
}

/* ---------- Result / download ---------- */
function showResult(files) {
  const box = $('result');
  box.classList.remove('hidden');
  box.innerHTML = `<p><strong>${files.length} file siap diunduh:</strong></p>` +
    files.map((f, i) => `<div class="file-out">📄 ${f.name} <span class="muted">(${fmtSize(f.bytes.length)})</span>` +
      ` <button class="btn small" data-i="${i}">Unduh</button></div>`).join('');
  box.querySelectorAll('button[data-i]').forEach((b) =>
    b.addEventListener('click', () => downloadFile(files[+b.dataset.i]))
  );
  if (files.length === 1) downloadFile(files[0]);
}

function downloadFile(f) {
  const blob = new Blob([f.bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- Progress / misc UI ---------- */
function showProgress(v, label) {
  $('progressWrap').classList.remove('hidden');
  $('progressBar').style.setProperty('--w', Math.round(v * 100) + '%');
  $('progressLabel').textContent = label;
}
function resetProgress() { $('progressWrap').classList.add('hidden'); $('progressBar').style.setProperty('--w', '0%'); }
function hideProgress() { $('progressBar').style.setProperty('--w', '100%'); setTimeout(() => $('progressWrap').classList.add('hidden'), 600); }

function fmtSize(b) {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}

function showFatal(html) {
  const box = $('result');
  box.classList.remove('hidden');
  box.innerHTML = `<div class="error">⚠️ ${html}</div>`;
}

/* ---------- Boot ---------- */
if (initWorker()) {
  $('runBtn').textContent = 'Ekstrak';
}
