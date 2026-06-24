// QR mode: content-type chips, dynamic fields, live styled preview, export & batch.

/* global JSZip */
import { ENCODERS, ENCODERS_BY_ID } from '../qr/encoders.js';
import { createQrRenderer, exportQrBlob } from '../qr/qr.js';
import {
  buildForm, el, icon, toast,
} from '../ui.js';
import {
  debounce, storage, readFileAsDataURL, readFileAsText,
  downloadBlob, copyBlobToClipboard, sanitizeFilename, contrastRatio, hexToRgb, relativeLuminance,
} from '../util.js';

export function initQrMode() {
  const $ = (id) => document.getElementById(id);

  const renderer = createQrRenderer($('qr-preview'));
  let currentType = storage.get('qr.type', 'url');
  if (!ENCODERS_BY_ID[currentType]) currentType = 'url';
  let form = null;
  let logoDataUrl = null;
  let lastSettings = { data: '' };

  const update = debounce(render, 200);

  // ----- content type chips -----
  const chipHost = $('qr-types');
  ENCODERS.forEach((enc) => {
    const chip = el('button', {
      type: 'button',
      class: `type-chip${enc.id === currentType ? ' is-active' : ''}`,
      dataset: { type: enc.id },
      html: `${icon(enc.icon, 16)}<span>${enc.label}</span>`,
      onclick: () => selectType(enc.id),
    });
    chipHost.append(chip);
  });

  function selectType(id, { useSample = false } = {}) {
    currentType = id;
    storage.set('qr.type', id);
    chipHost.querySelectorAll('.type-chip').forEach((c) =>
      c.classList.toggle('is-active', c.dataset.type === id));
    const enc = ENCODERS_BY_ID[id];
    const saved = storage.get(`qr.values.${id}`, null);
    const values = useSample || !saved ? enc.sample : saved;
    form = buildForm(enc.fields, values, () => update());
    const host = $('qr-fields');
    host.replaceChildren(form.root);
    if (useSample && enc.recommendEcc) $('qr-ecc').value = enc.recommendEcc;
    render();
  }

  // ----- style reading -----
  function readStyle() {
    return {
      size: Number($('qr-size').value),
      margin: Number($('qr-margin').value),
      ecc: $('qr-ecc').value,
      dotStyle: $('qr-dot').value,
      eyeStyle: $('qr-eye').value,
      fgColor: $('qr-fg').value,
      bgColor: $('qr-bg').value,
      transparent: $('qr-transparent').checked,
      useGradient: $('qr-gradient-on').checked,
      gradientColor: $('qr-gradient-color').value,
      gradientType: $('qr-gradient-type').value,
      logoDataUrl,
      logoSize: Number($('qr-logo-size').value) / 100,
    };
  }

  function persistStyle() {
    const s = readStyle();
    delete s.logoDataUrl;
    storage.set('qr.style', s);
  }

  function applySavedStyle() {
    const s = storage.get('qr.style', null);
    if (!s) return;
    const set = (id, v, prop = 'value') => { if (v != null && $(id)) $(id)[prop] = v; };
    set('qr-size', s.size); set('qr-margin', s.margin); set('qr-ecc', s.ecc);
    set('qr-dot', s.dotStyle); set('qr-eye', s.eyeStyle);
    set('qr-fg', s.fgColor); set('qr-bg', s.bgColor);
    set('qr-transparent', s.transparent, 'checked');
    set('qr-gradient-on', s.useGradient, 'checked');
    set('qr-gradient-color', s.gradientColor); set('qr-gradient-type', s.gradientType);
    if (s.logoSize != null) $('qr-logo-size').value = Math.round(s.logoSize * 100);
  }

  // ----- render + notes -----
  function render() {
    const enc = ENCODERS_BY_ID[currentType];
    const values = form.getValues();
    storage.set(`qr.values.${currentType}`, values);
    const data = enc.encode(values);
    const settings = { ...readStyle(), data };
    lastSettings = settings;
    const res = renderer.render(settings);
    renderNotes(res, settings);
    syncStyleUi();
  }

  function renderNotes(res, settings) {
    const host = $('qr-note');
    host.replaceChildren();
    const add = (kind, text) => host.append(
      el('div', { class: `note note--${kind}`, html: `${icon(kind === 'error' ? 'alert' : kind === 'warn' ? 'alert' : 'shield', 16)}<span>${text}</span>` }),
    );

    if (res.error === 'capacity') {
      add('error', 'Too much data for a QR code at this error-correction level. Shorten the content or lower the level.');
      return;
    }
    if (res.empty || !settings.data) return;

    const bgForContrast = settings.transparent ? '#ffffff' : settings.bgColor;
    const ratio = contrastRatio(settings.fgColor, bgForContrast);
    const fgLum = relativeLuminance(hexToRgb(settings.fgColor));
    const bgLum = relativeLuminance(hexToRgb(bgForContrast));
    if (fgLum > bgLum) {
      add('warn', 'Light modules on a darker background can fail on some scanners — most expect dark on light.');
    } else if (ratio < 3) {
      add('warn', `Low contrast (${ratio.toFixed(1)}:1) may prevent reliable scanning. Aim for a darker foreground.`);
    }
    if (logoDataUrl && settings.ecc !== 'H') {
      add('info', 'With a centre logo, error correction H keeps the code scannable.');
    }
  }

  function syncStyleUi() {
    $('qr-size-val').textContent = `${$('qr-size').value}px`;
    $('qr-margin-val').textContent = `${$('qr-margin').value}px`;
    $('qr-logo-size-val').textContent = `${$('qr-logo-size').value}%`;
    $('qr-gradient-controls').hidden = !$('qr-gradient-on').checked;
  }

  // ----- export -----
  async function download() {
    if (!lastSettings.data) { toast('Add some content first', 'error'); return; }
    const format = $('qr-format').value;
    const scale = Number($('qr-scale').value) || 1;
    try {
      const blob = await exportQrBlob(lastSettings, { format, scale });
      const ext = format === 'jpg' ? 'jpg' : format;
      downloadBlob(blob, `${sanitizeFilename($('qr-filename').value)}.${ext}`);
      toast('Downloaded', 'success');
    } catch (err) {
      toast(err.message || 'Could not export', 'error');
    }
  }

  async function copy() {
    if (!lastSettings.data) { toast('Add some content first', 'error'); return; }
    try {
      const blob = await exportQrBlob(lastSettings, { format: 'png', scale: Number($('qr-scale').value) || 2 });
      await copyBlobToClipboard(blob);
      toast('Copied image to clipboard', 'success');
    } catch (err) {
      toast(err.message || 'Copy not supported here', 'error');
    }
  }

  // ----- logo -----
  async function onLogo(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { toast('Logo is large — try an image under 1.5 MB', 'error'); }
    logoDataUrl = await readFileAsDataURL(file);
    $('qr-logo-name').textContent = file.name;
    $('qr-logo-clear').hidden = false;
    $('qr-logo-size-field').hidden = false;
    if ($('qr-ecc').value !== 'H' && $('qr-ecc').value !== 'Q') $('qr-ecc').value = 'H';
    render();
  }
  function clearLogo() {
    logoDataUrl = null;
    $('qr-logo').value = '';
    $('qr-logo-name').textContent = '';
    $('qr-logo-clear').hidden = true;
    $('qr-logo-size-field').hidden = true;
    render();
  }

  // ----- batch -----
  async function runBatch() {
    const lines = parseList($('qr-batch-input').value);
    const status = $('qr-batch-status');
    if (!lines.length) { status.textContent = 'Add at least one value above.'; return; }
    const enc = ENCODERS_BY_ID[currentType];
    const firstField = enc.fields[0].name;
    const fmt = $('qr-batch-format').value;
    const style = readStyle();
    status.textContent = `Generating ${lines.length} code(s)…`;
    try {
      const zip = new JSZip();
      let n = 0;
      for (const line of lines) {
        const data = enc.encode({ [firstField]: line });
        if (!data) continue;
        n += 1;
        const blob = await exportQrBlob({ ...style, data }, { format: fmt, scale: fmt === 'svg' ? 1 : 2 });
        zip.file(`${String(n).padStart(3, '0')}-${sanitizeFilename(line).slice(0, 40)}.${fmt}`, blob);
      }
      if (!n) { status.textContent = 'Nothing valid to generate.'; return; }
      const out = await zip.generateAsync({ type: 'blob' });
      downloadBlob(out, 'smart-code-qr-batch.zip');
      status.textContent = `Done — ${n} code(s) zipped.`;
    } catch (err) {
      status.textContent = `Batch failed: ${err.message || err}`;
    }
  }

  function parseList(text) {
    return String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  }

  // ----- wiring -----
  applySavedStyle();
  selectType(currentType);

  [
    'qr-size', 'qr-margin', 'qr-ecc', 'qr-dot', 'qr-eye', 'qr-fg', 'qr-bg',
    'qr-transparent', 'qr-gradient-on', 'qr-gradient-color', 'qr-gradient-type', 'qr-logo-size',
  ].forEach((id) => {
    $(id).addEventListener('input', () => { persistStyle(); update(); });
    $(id).addEventListener('change', () => { persistStyle(); update(); });
  });

  $('qr-sample').addEventListener('click', () => selectType(currentType, { useSample: true }));
  $('qr-clear').addEventListener('click', () => {
    storage.remove(`qr.values.${currentType}`);
    selectType(currentType);
    form.focusFirst();
  });
  $('qr-download').addEventListener('click', download);
  $('qr-copy').addEventListener('click', copy);
  $('qr-logo').addEventListener('change', onLogo);
  $('qr-logo-clear').addEventListener('click', clearLogo);
  $('qr-batch-go').addEventListener('click', runBatch);
  $('qr-batch-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) $('qr-batch-input').value = await readFileAsText(file);
  });

  syncStyleUi();
}
