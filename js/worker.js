/* Worker: semua pemrosesan PDF berjalan di sini (off-main-thread)
   agar UI tidak freeze saat memproses PDF dengan ribuan halaman.
   pdf-lib di-load via importScripts agar bisa dipakai di dalam worker. */
importScripts('../vendor/pdf-lib.min.js');

const { PDFDocument } = PDFLib;

async function getInfo(file) {
  const bytes = await file.arrayBuffer();
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return { pageCount: doc.getPageCount(), size: file.size };
}

async function buildFromPages(srcDoc, pageIndices, onProgress) {
  const out = await PDFDocument.create();
  const CHUNK = 500;
  let done = 0;
  for (let i = 0; i < pageIndices.length; i += CHUNK) {
    const batch = pageIndices.slice(i, i + CHUNK);
    const copied = await out.copyPages(srcDoc, batch);
    copied.forEach((p) => out.addPage(p));
    done += batch.length;
    if (onProgress) onProgress(done / pageIndices.length);
  }
  return out;
}

async function extract(file, pages) {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await buildFromPages(srcDoc, pages, (p) =>
    self.postMessage({ type: 'progress', value: p * 0.9, label: 'Menyalin halaman…' })
  );
  self.postMessage({ type: 'progress', value: 0.95, label: 'Menyusun file…' });
  const outBytes = await out.save();
  return [{ name: makeName(file.name, 'extract'), bytes: outBytes }];
}

async function split(file, groups) {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = groups.reduce((s, g) => s + g.pages.length, 0) || 1;
  let done = 0;
  const files = [];
  for (const g of groups) {
    const out = await buildFromPages(srcDoc, g.pages);
    const outBytes = await out.save();
    files.push({ name: g.name || makeName(file.name, 'part'), bytes: outBytes });
    done += g.pages.length;
    self.postMessage({ type: 'progress', value: (done / total) * 0.95, label: `Memproses ${g.name || 'bagian'}…` });
  }
  return files;
}

function makeName(src, suffix) {
  const base = (src || 'document.pdf').replace(/\.pdf$/i, '');
  return `${base}_${suffix}.pdf`;
}

self.onmessage = async (e) => {
  const { id, action, file, pages, groups } = e.data;
  try {
    let files;
    if (action === 'info') {
      const info = await getInfo(file);
      self.postMessage({ id, type: 'info', info });
      return;
    } else if (action === 'extract') {
      files = await extract(file, pages);
    } else if (action === 'split') {
      files = await split(file, groups);
    }
    self.postMessage({ type: 'progress', value: 1, label: 'Selesai' });
    // transfer buffer agar tidak copy memori
    const transfer = files.map((f) => f.bytes.buffer);
    self.postMessage({ id, type: 'done', files }, transfer);
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message || String(err) });
  }
};
