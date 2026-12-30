# PDF Split & Cut — Local & Private

A **purely client-side** web app for cutting/extracting PDF pages.
All processing runs in your browser via a **Web Worker** — the PDF file is
never uploaded anywhere, not even to a server. Ideal for confidential documents.

## Features
- ✂️ **Extract specific pages** — select via text (`1,3,5, 8-10, 15-`) or check boxes per page.
- 📚 **Split by ranges** — split into multiple files (`1-10 Chapter1`, `11-25 Chapter2`, …) or "split evenly into N parts".
- ⚡ **Powerful** — handles thousands of pages without freezing the UI (processed in a Web Worker + virtual list).
- 🔒 **Fully offline** — `pdf-lib` is vendored locally; no internet connection needed while in use.

## Running Locally
Open via a local static server (recommended so the Web Worker works optimally):

```bash
cd pdf-split-local
python3 -m http.server 8000
# then open http://localhost:8000
```

Or simply **double-click `index.html`** (some browsers block Web Workers
from `file://`; if the Process button errors, use the server command above).

## Structure
```
pdf-split-local/
├── index.html
├── css/styles.css
├── js/app.js        # UI, virtual list, range parser
├── js/worker.js     # PDF processing (pdf-lib) in a background thread
└── vendor/pdf-lib.min.js
```
