// Scan mode: decode QR codes and barcodes from the camera or an image — on-device only.

import { createScanner, detectActions } from '../scan/scan.js';
import { el, icon, toast } from '../ui.js';
import { copyTextToClipboard } from '../util.js';

export function initScanMode() {
  const $ = (id) => document.getElementById(id);
  let scanner = null;
  let lastText = null;

  function getScanner() {
    if (!scanner) scanner = createScanner();
    return scanner;
  }

  function setStatus(text, kind = 'info') {
    const host = $('scan-status');
    host.replaceChildren();
    if (!text) return;
    host.append(el('div', { class: `note note--${kind}`, html: `${icon(kind === 'error' ? 'alert' : 'shield', 16)}<span>${text}</span>` }));
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !window.isSecureContext) {
      setStatus('Camera scanning needs a secure (https) page. You can still decode an uploaded image below.', 'error');
      return;
    }
    setStatus('Requesting camera…');
    const s = getScanner();
    try {
      const devices = await s.listDevices();
      const devSel = $('scan-device');
      devSel.replaceChildren();
      devices.forEach((d, i) => devSel.append(el('option', { value: d.deviceId }, d.label || `Camera ${i + 1}`)));
      $('scan-device-field').hidden = devices.length < 2;
      const deviceId = devSel.value || (devices[0] && devices[0].deviceId);

      await s.startCamera($('scan-video'), deviceId, onResult);
      document.querySelector('.camera-stage').classList.add('is-live');
      $('scan-start').hidden = true;
      $('scan-stop').hidden = false;
      setStatus('Point a QR code or barcode at the camera.', 'info');
    } catch (err) {
      stopCamera();
      setStatus(err.message || 'Could not start the camera.', 'error');
    }
  }

  function stopCamera() {
    if (scanner) scanner.stopCamera();
    document.querySelector('.camera-stage').classList.remove('is-live');
    $('scan-start').hidden = false;
    $('scan-stop').hidden = true;
  }

  function onResult({ text, format }) {
    if (text === lastText) return; // de-dupe rapid repeats
    lastText = text;
    showResult(text, format);
    if (navigator.vibrate) navigator.vibrate(60);
    toast('Code detected', 'success');
  }

  async function decodeFile(file) {
    if (!file || !file.type.startsWith('image/')) { setStatus('Please choose an image file.', 'error'); return; }
    setStatus('Decoding image…');
    try {
      const res = await getScanner().decodeImageFile(file);
      lastText = res.text;
      showResult(res.text, res.format);
      setStatus('', 'info');
    } catch (err) {
      setStatus(err.message || 'No code found in that image.', 'error');
    }
  }

  function showResult(text, format) {
    $('scan-empty').hidden = true;
    $('scan-result').hidden = false;
    $('scan-output').textContent = text;

    const det = detectActions(text);
    $('scan-type').textContent = format ? `${det.type} · ${format}` : det.type;

    const info = $('scan-info');
    info.replaceChildren();
    if (det.info) {
      Object.entries(det.info).forEach(([k, v]) => {
        if (!v) return;
        info.append(el('div', { class: 'scan-info-row' }, el('b', {}, k), el('span', {}, v)));
      });
    }

    const actions = $('scan-actions');
    actions.replaceChildren();
    (det.actions || []).forEach((a) => {
      const isWeb = /^https?:/i.test(a.href);
      actions.append(el('a', {
        class: 'btn btn--primary btn--sm',
        href: a.href,
        target: isWeb ? '_blank' : null,
        rel: isWeb ? 'noopener noreferrer' : null,
        html: `${icon('link', 16)}<span>${a.label}</span>`,
      }));
    });
  }

  // ----- wiring -----
  $('scan-start').addEventListener('click', startCamera);
  $('scan-stop').addEventListener('click', () => { stopCamera(); setStatus('Camera stopped.', 'info'); });
  $('scan-device').addEventListener('change', () => { if (!$('scan-stop').hidden) startCamera(); });

  const drop = $('scan-drop');
  const fileInput = $('scan-file');
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', (e) => { if (e.target.files[0]) decodeFile(e.target.files[0]); });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-drag'); }));
  drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) decodeFile(f); });

  $('scan-copy').addEventListener('click', async () => {
    if (!lastText) return;
    try { await copyTextToClipboard(lastText); toast('Copied text', 'success'); }
    catch { toast('Copy failed', 'error'); }
  });

  // stop the camera when leaving the scan tab
  document.addEventListener('smartcode:modechange', (e) => {
    if (e.detail !== 'scan') stopCamera();
  });
}
