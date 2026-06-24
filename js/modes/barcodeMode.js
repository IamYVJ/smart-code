// Barcode mode: symbology picker, validated live preview, export & batch.

/* global JSZip */
import {
  SYMBOLOGIES, SYMBOLOGIES_BY_ID, renderBarcodeInto, barcodeSvgBlob, barcodePngBlob,
} from '../barcode/barcode.js';
import { el, icon, toast } from '../ui.js';
import {
  debounce, storage, readFileAsText, downloadBlob, copyBlobToClipboard, sanitizeFilename,
} from '../util.js';

export function initBarcodeMode() {
  const $ = (id) => document.getElementById(id);
  let currentId = storage.get('bc.format', 'CODE128');
  if (!SYMBOLOGIES_BY_ID[currentId]) currentId = 'CODE128';
  let lastValid = null; // { value, opts } for export

  const update = debounce(render, 200);

  // populate symbology select
  const sel = $('bc-format');
  SYMBOLOGIES.forEach((s) => sel.append(el('option', { value: s.id }, s.label)));
  sel.value = currentId;

  function readOpts() {
    const sym = SYMBOLOGIES_BY_ID[currentId];
    return {
      format: sym.format,
      barWidth: Number($('bc-barwidth').value),
      height: Number($('bc-height').value),
      margin: Number($('bc-margin').value),
      fontSize: Number($('bc-fontsize').value),
      displayValue: $('bc-displayvalue').checked,
      text: $('bc-text').value,
      lineColor: $('bc-linecolor').value,
      background: $('bc-bg').value,
      transparent: $('bc-transparent').checked,
      textMargin: 2,
    };
  }

  function persistStyle() {
    const o = readOpts();
    delete o.format; delete o.text;
    storage.set('bc.style', o);
  }
  function applySavedStyle() {
    const o = storage.get('bc.style', null);
    if (!o) return;
    const set = (id, v, prop = 'value') => { if (v != null && $(id)) $(id)[prop] = v; };
    set('bc-barwidth', o.barWidth); set('bc-height', o.height); set('bc-margin', o.margin);
    set('bc-fontsize', o.fontSize); set('bc-displayvalue', o.displayValue, 'checked');
    set('bc-linecolor', o.lineColor); set('bc-bg', o.background);
    set('bc-transparent', o.transparent, 'checked');
  }

  function setSymbology(id) {
    currentId = id;
    storage.set('bc.format', id);
    const sym = SYMBOLOGIES_BY_ID[id];
    $('bc-help').textContent = sym.help;
    $('bc-value').placeholder = sym.placeholder;
    const saved = storage.get(`bc.values.${id}`, null);
    $('bc-value').value = saved != null ? saved : '';
    render();
  }

  function render() {
    const sym = SYMBOLOGIES_BY_ID[currentId];
    const raw = $('bc-value').value;
    storage.set(`bc.values.${currentId}`, raw);
    syncUi();

    const host = $('bc-preview');
    const note = $('bc-note');
    const encodedLine = $('bc-encoded');
    note.replaceChildren();
    host.replaceChildren();
    encodedLine.hidden = true;

    if (!raw.trim()) { lastValid = null; return; }

    const res = sym.validate(raw);
    if (!res.ok) {
      lastValid = null;
      note.append(el('div', { class: 'note note--error', html: `${icon('alert', 16)}<span>${res.message}</span>` }));
      return;
    }

    const opts = readOpts();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    host.append(svg);
    try {
      const ok = renderBarcodeInto(svg, res.value, opts);
      if (!ok) throw new Error('Could not render this value.');
    } catch (err) {
      host.replaceChildren();
      lastValid = null;
      note.append(el('div', { class: 'note note--error', html: `${icon('alert', 16)}<span>${err.message || 'Could not render this value.'}</span>` }));
      return;
    }

    lastValid = { value: res.value, opts };
    if (res.value !== raw.trim()) {
      encodedLine.hidden = false;
      encodedLine.textContent = `Encoded: ${res.value}`;
    }
  }

  function syncUi() {
    $('bc-barwidth-val').textContent = `${$('bc-barwidth').value}px`;
    $('bc-height-val').textContent = `${$('bc-height').value}px`;
    $('bc-margin-val').textContent = `${$('bc-margin').value}px`;
    $('bc-fontsize-val').textContent = `${$('bc-fontsize').value}px`;
  }

  async function download() {
    if (!lastValid) { toast('Enter a valid value first', 'error'); return; }
    const fmt = $('bc-export-format').value;
    try {
      const blob = fmt === 'svg'
        ? barcodeSvgBlob(lastValid.value, lastValid.opts)
        : await barcodePngBlob(lastValid.value, lastValid.opts, 4);
      downloadBlob(blob, `${sanitizeFilename($('bc-filename').value, 'barcode')}.${fmt}`);
      toast('Downloaded', 'success');
    } catch (err) {
      toast(err.message || 'Could not export', 'error');
    }
  }

  async function copy() {
    if (!lastValid) { toast('Enter a valid value first', 'error'); return; }
    try {
      const blob = await barcodePngBlob(lastValid.value, lastValid.opts, 4);
      await copyBlobToClipboard(blob);
      toast('Copied image to clipboard', 'success');
    } catch (err) {
      toast(err.message || 'Copy not supported here', 'error');
    }
  }

  async function runBatch() {
    const status = $('bc-batch-status');
    const lines = String($('bc-batch-input').value || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) { status.textContent = 'Add at least one value above.'; return; }
    const sym = SYMBOLOGIES_BY_ID[currentId];
    const opts = readOpts();
    const fmt = $('bc-batch-format').value;
    status.textContent = `Generating ${lines.length} code(s)…`;
    try {
      const zip = new JSZip();
      let ok = 0; let skipped = 0;
      for (const line of lines) {
        const res = sym.validate(line);
        if (!res.ok) { skipped += 1; continue; }
        ok += 1;
        const blob = fmt === 'svg'
          ? barcodeSvgBlob(res.value, opts)
          : await barcodePngBlob(res.value, opts, 4);
        zip.file(`${String(ok).padStart(3, '0')}-${sanitizeFilename(res.value).slice(0, 40)}.${fmt}`, blob);
      }
      if (!ok) { status.textContent = 'No valid values for this symbology.'; return; }
      const out = await zip.generateAsync({ type: 'blob' });
      downloadBlob(out, 'smart-code-barcode-batch.zip');
      status.textContent = `Done — ${ok} code(s) zipped${skipped ? `, ${skipped} skipped` : ''}.`;
    } catch (err) {
      status.textContent = `Batch failed: ${err.message || err}`;
    }
  }

  // wiring
  applySavedStyle();
  sel.addEventListener('change', () => setSymbology(sel.value));
  $('bc-value').addEventListener('input', () => update());
  [
    'bc-barwidth', 'bc-height', 'bc-margin', 'bc-fontsize',
    'bc-displayvalue', 'bc-text', 'bc-linecolor', 'bc-bg', 'bc-transparent',
  ].forEach((id) => {
    $(id).addEventListener('input', () => { persistStyle(); update(); });
    $(id).addEventListener('change', () => { persistStyle(); update(); });
  });
  $('bc-sample').addEventListener('click', () => {
    $('bc-value').value = SYMBOLOGIES_BY_ID[currentId].sample;
    render();
  });
  $('bc-clear').addEventListener('click', () => {
    $('bc-value').value = '';
    storage.remove(`bc.values.${currentId}`);
    render();
    $('bc-value').focus();
  });
  $('bc-download').addEventListener('click', download);
  $('bc-copy').addEventListener('click', copy);
  $('bc-batch-go').addEventListener('click', runBatch);
  $('bc-batch-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) $('bc-batch-input').value = await readFileAsText(file);
  });

  setSymbology(currentId);
}
