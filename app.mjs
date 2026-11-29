import mermaid from './vendor/mermaid/mermaid.esm.min.mjs';

/* ------------------------------------------------------------------ *
 * Elemen & konstanta
 * ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);

const editor = $('editor');
const preview = $('preview');
const exportRoot = $('export-root');
const toastEl = $('toast');

const STORAGE_DOC = 'mdlp:document';
const STORAGE_SETTINGS = 'mdlp:settings';

const DEFAULTS = {
  fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  fontFamilyCustom: '',
  fontSize: 16,
  lineHeight: 1.65,
  syncScroll: true,
  colorText: '#1f2937',
  colorBg: '#ffffff',
  colorLink: '#2563eb',
  colorCodeBg: '#f3f4f6',
  darkMode: false,
  pageFormat: 'a4',
  pageOrientation: 'portrait',
  margin: 12,
  pdfScale: 2,
  pdfFilename: 'dokumen',
  mermaidTheme: 'default',
  mermaidTransparent: true,
};

const PAGE_MM = {
  a4: [210, 297],
  letter: [215.9, 279.4],
  legal: [216, 356],
};

const SAMPLE = `# Contoh Dokumen Markdown

Selamat datang di **MD → PDF lokal**. Semua proses berjalan di browser kamu — tanpa internet, tanpa upload.

## Fitur utama

- Live preview saat mengetik
- Tabel, blok kode, blockquote, dan daftar
- Diagram **Mermaid** langsung di dalam Markdown
- Kustomisasi font, warna, dan ukuran halaman
- Export ke PDF dengan satu klik

## Tabel

| Fitur | Status | Catatan |
| :--- | :---: | ---: |
| Markdown | ✅ | Markdown-it |
| Mermaid | ✅ | Flowchart, sequence, dll. |
| Export PDF | ✅ | html2pdf.js |
| Offline | ✅ | Library dibundle lokal |

## Diagram alur (Mermaid)

\`\`\`mermaid
flowchart TD
    A[Tulis Markdown] --> B{Preview?}
    B -- Ya --> C[Periksa hasil]
    B -- Tidak --> D[Perbaiki teks]
    D --> A
    C --> E[Export PDF]
    E --> F[Selesai ✅]
\`\`\`

## Diagram sekuens

\`\`\`mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant M as Mermaid
    U->>B: Buka file .md
    B->>M: Render diagram
    M-->>B: SVG
    B-->>U: Tampil di preview
\`\`\`

## Kode

\`\`\`js
function halo(nama) {
  console.log(\`Halo, \${nama}!\`);
}
halo('dunia');
\`\`\`

> Tips: gunakan panel **Pengaturan** untuk mengubah font, warna, margin, dan tema diagram.

---

Ubah settings sesuka hati, lalu tekan **Export PDF**.`;

/* ------------------------------------------------------------------ *
 * State
 * ------------------------------------------------------------------ */
let settings = { ...DEFAULTS };
let renderSeq = 0;
let toastTimer;

const md = window.markdownit({
  html: true,
  linkify: true,
  typographer: true,
  breaks: false,
});

// Beri tahu setiap blok hasil render nomor baris Markdown asalnya.
// Dipakai untuk mensinkronkan posisi scroll editor ↔ preview.
const LINE_RULES = [
  'heading_open', 'paragraph_open', 'bullet_list_open', 'ordered_list_open',
  'list_item_open', 'blockquote_open', 'table_open', 'fence', 'code_block', 'hr',
];
for (const name of LINE_RULES) {
  const original = md.renderer.rules[name]
    || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules[name] = (tokens, idx, options, env, self) => {
    const map = tokens[idx].map;
    if (map && !tokens[idx].attrGet('data-md-line')) {
      tokens[idx].attrSet('data-md-line', String(map[0]));
    }
    return original(tokens, idx, options, env, self);
  };
}

/* ------------------------------------------------------------------ *
 * Utilitas
 * ------------------------------------------------------------------ */
function toast(message, isError = false) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.toggle('error', isError);
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

function readStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeFilename(name) {
  return (name || 'dokumen').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim() || 'dokumen';
}

function fontValue() {
  return settings.fontFamily === 'custom'
    ? settings.fontFamilyCustom || DEFAULTS.fontFamily
    : settings.fontFamily;
}

function applyPaperStyles(el) {
  el.style.setProperty('--md-text', settings.darkMode ? '#e5e7eb' : settings.colorText);
  el.style.setProperty('--md-bg', settings.darkMode ? '#111827' : settings.colorBg);
  el.style.setProperty('--md-link', settings.colorLink);
  el.style.setProperty('--md-code-bg', settings.darkMode ? '#1f2937' : settings.colorCodeBg);
  el.style.setProperty('--md-border', settings.darkMode ? '#374151' : '#e5e7eb');
  el.style.setProperty('--md-muted', settings.darkMode ? '#9ca3af' : '#6b7280');
  el.style.setProperty('--md-stripe', settings.darkMode ? '#1b2434' : '#f9fafb');
  el.style.fontFamily = fontValue();
  el.style.fontSize = `${settings.fontSize}px`;
  el.style.lineHeight = String(settings.lineHeight);
  el.classList.toggle('dark', settings.darkMode);
}

function configureMermaid() {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: settings.mermaidTheme,
    fontFamily: fontValue(),
    themeVariables: {
      fontFamily: fontValue(),
      background: settings.mermaidTransparent ? 'transparent' : (settings.darkMode ? '#111827' : '#ffffff'),
      primaryTextColor: settings.darkMode ? '#e5e7eb' : '#1f2937',
    },
  });
}

/* ------------------------------------------------------------------ *
 * Sinkronisasi scroll editor ↔ preview
 * ------------------------------------------------------------------ */
const previewScroll = document.querySelector('.preview-scroll');
const lineMirror = $('line-mirror');
let anchors = [];
let lineOffsets = [];
let syncing = false;
let unlockTimer;

function scrollMax(el) {
  return Math.max(0, el.scrollHeight - el.clientHeight);
}

function setScroll(target, top) {
  syncing = true;
  target.scrollTop = Math.max(0, Math.min(top, scrollMax(target)));
  clearTimeout(unlockTimer);
  unlockTimer = setTimeout(() => { syncing = false; }, 60);
}

function editorLineHeight() {
  const lh = parseFloat(getComputedStyle(editor).lineHeight);
  return Number.isFinite(lh) && lh > 0 ? lh : 22;
}

// Ukur posisi tiap baris asli memakai mirror yang benar-benar membungkus teks
// seperti textarea. Ini penting karena satu baris bisa jadi beberapa baris visual.
function buildLineMap() {
  const cs = getComputedStyle(editor);
  const s = lineMirror.style;
  s.width = `${editor.clientWidth}px`;
  s.fontFamily = cs.fontFamily;
  s.fontSize = cs.fontSize;
  s.fontWeight = cs.fontWeight;
  s.fontStyle = cs.fontStyle;
  s.lineHeight = cs.lineHeight;
  s.letterSpacing = cs.letterSpacing;
  s.tabSize = cs.tabSize;
  s.paddingTop = cs.paddingTop;
  s.paddingRight = cs.paddingRight;
  s.paddingBottom = cs.paddingBottom;
  s.paddingLeft = cs.paddingLeft;
  s.borderWidth = '0';

  const frag = document.createDocumentFragment();
  for (const line of editor.value.split('\n')) {
    const row = document.createElement('div');
    row.textContent = line || '\u200b';
    frag.appendChild(row);
  }
  lineMirror.replaceChildren(frag);
  lineOffsets = [...lineMirror.children].map((el) => el.offsetTop);
}

function lineAtScroll(top) {
  if (!lineOffsets.length) return Math.floor(top / editorLineHeight());
  let lo = 0;
  let hi = lineOffsets.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineOffsets[mid] <= top) { ans = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}

function scrollForLine(line) {
  if (!lineOffsets.length) return line * editorLineHeight();
  const i = Math.min(Math.max(0, line), lineOffsets.length - 1);
  return lineOffsets[i];
}

function editorLineFromScroll() {
  return lineAtScroll(editor.scrollTop);
}

function anchorForLine(line) {
  let best = null;
  let bestDist = Infinity;
  for (const el of anchors) {
    const dist = Math.abs(Number(el.dataset.mdLine || 0) - line);
    if (dist < bestDist) { bestDist = dist; best = el; }
  }
  return best;
}

function syncEditorToPreview(force = false) {
  if (!settings.syncScroll || (!force && syncing)) return;
  const el = anchorForLine(editorLineFromScroll());
  if (!el) {
    const maxE = scrollMax(editor);
    setScroll(previewScroll, scrollMax(previewScroll) * (maxE > 0 ? editor.scrollTop / maxE : 0));
    return;
  }
  const top = el.getBoundingClientRect().top
    - previewScroll.getBoundingClientRect().top
    + previewScroll.scrollTop - 14;
  setScroll(previewScroll, top);
}

function syncPreviewToEditor() {
  if (!settings.syncScroll || syncing) return;
  const base = previewScroll.getBoundingClientRect().top;
  let best = null;
  let bestDist = Infinity;
  for (const el of anchors) {
    const dist = Math.abs(el.getBoundingClientRect().top - base);
    if (dist < bestDist) { bestDist = dist; best = el; }
  }
  const lines = editor.value.split('\n').length;
  if (!best || lines <= 1) {
    const maxP = scrollMax(previewScroll);
    setScroll(editor, scrollMax(editor) * (maxP > 0 ? previewScroll.scrollTop / maxP : 0));
    return;
  }
  setScroll(editor, scrollForLine(Number(best.dataset.mdLine || 0)));
}

editor.addEventListener('scroll', () => syncEditorToPreview());
previewScroll.addEventListener('scroll', () => syncPreviewToEditor());

/* ------------------------------------------------------------------ *
 * Render Markdown + Mermaid
 * ------------------------------------------------------------------ */
async function render() {
  const seq = ++renderSeq;
  const source = editor.value;
  buildLineMap();
  const rawHtml = md.render(source);
  const html = DOMPurify.sanitize(rawHtml, { ADD_ATTR: ['target'] });

  preview.innerHTML = html;
  applyPaperStyles(preview);

  const diagramNodes = [...preview.querySelectorAll('pre > code.language-mermaid')];
  $('preview-meta').textContent = `${diagramNodes.length} diagram`;
  const words = source.trim() ? source.trim().split(/\s+/).length : 0;
  $('editor-meta').textContent = `${words} kata · ${source.length} karakter`;

  for (let i = 0; i < diagramNodes.length; i++) {
    const codeEl = diagramNodes[i];
    const pre = codeEl.parentElement;
    const block = document.createElement('div');
    block.className = 'mermaid-block';
    if (pre.dataset.mdLine) block.dataset.mdLine = pre.dataset.mdLine;

    const id = `mdlp-${seq}-${i}`;
    codeEl.textContent = codeEl.textContent.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

    try {
      const { svg, bindFunctions } = await mermaid.render(id, codeEl.textContent);
      if (seq !== renderSeq) return; // ada render baru, batalkan hasil lama
      block.innerHTML = svg;
      bindFunctions?.(block);
    } catch (error) {
      if (seq !== renderSeq) return;
      block.classList.add('mermaid-error');
      block.textContent = `Gagal merender diagram:\n${error?.message || error}`;
    } finally {
      document.getElementById(`d${id}`)?.remove();
    }

    pre.replaceWith(block);
  }

  anchors = [...preview.querySelectorAll('[data-md-line]')];
}

let renderTimer;
function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    render();
    saveDoc();
  }, 160);
}

function saveDoc() {
  try {
    localStorage.setItem(STORAGE_DOC, JSON.stringify(editor.value));
  } catch { /* storage bisa penuh, abaikan */ }
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
  } catch { /* abaikan */ }
}

/* ------------------------------------------------------------------ *
 * Binding pengaturan
 * ------------------------------------------------------------------ */
const BINDINGS = [
  ['font-family', 'fontFamily', 'change'],
  ['font-family-custom', 'fontFamilyCustom', 'input'],
  ['font-size', 'fontSize', 'input'],
  ['line-height', 'lineHeight', 'input'],
  ['sync-scroll', 'syncScroll', 'change'],
  ['color-text', 'colorText', 'input'],
  ['color-bg', 'colorBg', 'input'],
  ['color-link', 'colorLink', 'input'],
  ['color-code-bg', 'colorCodeBg', 'input'],
  ['dark-mode', 'darkMode', 'change'],
  ['page-format', 'pageFormat', 'change'],
  ['page-orientation', 'pageOrientation', 'change'],
  ['margin', 'margin', 'input'],
  ['pdf-scale', 'pdfScale', 'change'],
  ['pdf-filename', 'pdfFilename', 'input'],
  ['mermaid-theme', 'mermaidTheme', 'change'],
  ['mermaid-transparent', 'mermaidTransparent', 'change'],
];

function syncControls() {
  for (const [id, key] of BINDINGS) {
    const el = $(id);
    if (el.type === 'checkbox') el.checked = Boolean(settings[key]);
    else el.value = String(settings[key]);
  }
  $('font-size-out').textContent = `${settings.fontSize}px`;
  $('line-height-out').textContent = Number(settings.lineHeight).toFixed(2);
  $('margin-out').textContent = `${settings.margin} mm`;
  $('custom-font-field').hidden = settings.fontFamily !== 'custom';
  $('btn-sync-scroll').setAttribute('aria-pressed', String(settings.syncScroll));
}

for (const [id, key, event] of BINDINGS) {
  $(id).addEventListener(event, () => {
    const el = $(id);
    let value = el.type === 'checkbox' ? el.checked : el.value;
    if (key === 'fontSize' || key === 'margin' || key === 'pdfScale') value = Number(value);
    if (key === 'lineHeight') value = Number(value);
    settings[key] = value;

    if (key === 'fontSize') $('font-size-out').textContent = `${value}px`;
    if (key === 'lineHeight') $('line-height-out').textContent = Number(value).toFixed(2);
    if (key === 'margin') $('margin-out').textContent = `${value} mm`;
    if (key === 'fontFamily') $('custom-font-field').hidden = value !== 'custom';
    if (key === 'syncScroll') {
      $('btn-sync-scroll').setAttribute('aria-pressed', String(value));
      if (value) syncEditorToPreview(true);
    }

    saveSettings();
    if (key === 'mermaidTheme' || key === 'mermaidTransparent' || key === 'fontFamily' || key === 'fontFamilyCustom') {
      configureMermaid();
    }
    applyPaperStyles(preview);
    if (key !== 'pageFormat' && key !== 'pageOrientation' && key !== 'margin' &&
        key !== 'pdfScale' && key !== 'pdfFilename') {
      render(); // tema, font, dan warna Mermaid perlu di-render ulang
    }
  });
}

/* ------------------------------------------------------------------ *
 * Toolbar & file
 * ------------------------------------------------------------------ */
$('btn-sample').addEventListener('click', () => {
  editor.value = SAMPLE;
  settings.pdfFilename = 'contoh-dokumen';
  $('pdf-filename').value = settings.pdfFilename;
  saveDoc();
  render();
  toast('Contoh dimuat');
});

$('btn-clear').addEventListener('click', () => {
  if (editor.value && !confirm('Hapus semua teks di editor?')) return;
  editor.value = '';
  saveDoc();
  render();
});

$('btn-open').addEventListener('click', () => $('file-input').click());

$('file-input').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  editor.value = text;
  settings.pdfFilename = safeFilename(file.name.replace(/\.(md|markdown|txt)$/i, ''));
  $('pdf-filename').value = settings.pdfFilename;
  saveDoc();
  saveSettings();
  render();
  toast(`Dimuat: ${file.name}`);
  event.target.value = '';
});

const settingsPanel = $('settings');
$('btn-settings').addEventListener('click', () => {
  const collapsed = settingsPanel.classList.toggle('collapsed');
  $('btn-settings').setAttribute('aria-pressed', String(!collapsed));
});
$('btn-close-settings').addEventListener('click', () => {
  settingsPanel.classList.add('collapsed');
  $('btn-settings').setAttribute('aria-pressed', 'false');
});

$('btn-sync-scroll').addEventListener('click', () => {
  settings.syncScroll = !settings.syncScroll;
  $('sync-scroll').checked = settings.syncScroll;
  $('btn-sync-scroll').setAttribute('aria-pressed', String(settings.syncScroll));
  saveSettings();
  if (settings.syncScroll) syncEditorToPreview(true);
  toast(settings.syncScroll ? 'Scroll editor ↔ preview tersinkron' : 'Sinkronisasi scroll dimatikan');
});

$('btn-reset-settings').addEventListener('click', () => {
  settings = { ...DEFAULTS };
  saveSettings();
  syncControls();
  configureMermaid();
  render();
  toast('Pengaturan dikembalikan ke awal');
});

/* ------------------------------------------------------------------ *
 * Divider (drag untuk ubah lebar pane)
 * ------------------------------------------------------------------ */
const divider = $('divider');
const workspace = document.querySelector('.workspace');
const editorPane = document.querySelector('.editor-pane');

divider.addEventListener('pointerdown', (event) => {
  divider.setPointerCapture(event.pointerId);
  divider.classList.add('dragging');

  const onMove = (e) => {
    const rect = workspace.getBoundingClientRect();
    let pct = ((e.clientX - rect.left) / rect.width) * 100;
    pct = Math.min(80, Math.max(20, pct));
    editorPane.style.flexBasis = `${pct}%`;
    editorPane.style.width = `${pct}%`;
  };
  const onUp = () => {
    divider.classList.remove('dragging');
    divider.removeEventListener('pointermove', onMove);
    divider.removeEventListener('pointerup', onUp);
    buildLineMap(); // lebar berubah → pola wrap berubah
  };
  divider.addEventListener('pointermove', onMove);
  divider.addEventListener('pointerup', onUp);
});

/* ------------------------------------------------------------------ *
 * Export PDF
 * ------------------------------------------------------------------ */
function pageWidthPx() {
  const [w, h] = PAGE_MM[settings.pageFormat] || PAGE_MM.a4;
  const mm = settings.pageOrientation === 'landscape' ? h : w;
  return (mm * 96) / 25.4;
}

async function exportPdf() {
  const btn = $('btn-export');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = 'Menyiapkan…';

  try {
    // Pastikan render terakhir selesai sebelum menyalin DOM
    await render();

    const width = pageWidthPx() - (settings.margin * 2 * 96) / 25.4;
    exportRoot.className = 'markdown-body export-paper';
    exportRoot.innerHTML = preview.innerHTML;
    applyPaperStyles(exportRoot);
    exportRoot.style.width = `${Math.max(320, width)}px`;
    exportRoot.style.maxWidth = 'none';
    exportRoot.style.padding = '0';
    exportRoot.style.minHeight = '0';
    exportRoot.style.boxShadow = 'none';
    exportRoot.style.margin = '0';

    const bg = settings.darkMode ? '#111827' : settings.colorBg;
    const opt = {
      margin: settings.margin,
      filename: `${safeFilename(settings.pdfFilename)}.pdf`,
      pagebreak: { mode: ['css', 'legacy'] },
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: settings.pdfScale,
        useCORS: true,
        backgroundColor: bg,
        windowWidth: pageWidthPx(),
      },
      jsPDF: {
        unit: 'mm',
        format: settings.pageFormat,
        orientation: settings.pageOrientation,
        compress: true,
      },
    };

    btn.textContent = 'Membuat PDF…';
    toast('Membuat PDF…');
    await window.html2pdf().set(opt).from(exportRoot).save();
    toast('PDF tersimpan ✅');
  } catch (error) {
    console.error(error);
    toast(`Gagal export: ${error?.message || error}`, true);
  } finally {
    exportRoot.innerHTML = '';
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

$('btn-export').addEventListener('click', exportPdf);

/* ------------------------------------------------------------------ *
 * Keyboard shortcuts
 * ------------------------------------------------------------------ */
editor.addEventListener('input', scheduleRender);
window.addEventListener('resize', buildLineMap);

editor.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.setRangeText('  ', start, end, 'end');
    scheduleRender();
  }
});

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    exportPdf();
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'e') {
    event.preventDefault();
    exportPdf();
  }
});

/* ------------------------------------------------------------------ *
 * Init
 * ------------------------------------------------------------------ */
const storedDoc = readStored(STORAGE_DOC, null);
settings = { ...DEFAULTS, ...readStored(STORAGE_SETTINGS, {}) };
editor.value = storedDoc ?? SAMPLE;
syncControls();
configureMermaid();
render();
