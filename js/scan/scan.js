// On-device decoding via the vendored @zxing/library core decoder.
//
// We drive ZXing's core MultiFormatReader from raw canvas pixels
// (RGBLuminanceSource) rather than the Browser* wrappers — the wrappers'
// canvas luminance source is unreliable, while the core path is rock solid.
// Camera frames and uploaded images are decoded the same way; nothing leaves
// the browser.

/* global ZXing */

function buildHints() {
  const F = ZXing.BarcodeFormat;
  const formats = [
    'QR_CODE', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'CODE_128', 'CODE_39',
    'CODE_93', 'CODABAR', 'ITF', 'DATA_MATRIX', 'AZTEC', 'PDF_417', 'RSS_14',
  ].map((k) => F[k]).filter((v) => v != null);
  const hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, formats);
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  return hints;
}

function prettyFormat(code) {
  const name = ZXing.BarcodeFormat[code];
  if (!name) return 'Unknown';
  return name
    .toLowerCase()
    .split('_')
    .map((p) => (p.length <= 3 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)))
    .join(' ');
}

function toResult(result) {
  return { text: result.getText(), format: prettyFormat(result.getBarcodeFormat()) };
}

export function createScanner() {
  const reader = new ZXing.MultiFormatReader();
  reader.setHints(buildHints());

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  let stream = null;
  let loopHandle = null;
  let scanning = false;

  function luminanceSource(width, height) {
    const { data } = ctx.getImageData(0, 0, width, height);
    const lums = new Uint8ClampedArray(width * height);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
      lums[j] = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) | 0;
    }
    return new ZXing.RGBLuminanceSource(lums, width, height);
  }

  // Decode whatever is currently on `canvas`. Tries two binarizers (and an
  // inverted pass for images) before giving up.
  function decodeCanvas({ tryInverted = false } = {}) {
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return null;
    const src = luminanceSource(w, h);
    const sources = tryInverted && typeof src.invert === 'function' ? [src, src.invert()] : [src];
    for (const s of sources) {
      for (const Binarizer of [ZXing.HybridBinarizer, ZXing.GlobalHistogramBinarizer]) {
        try {
          const bitmap = new ZXing.BinaryBitmap(new Binarizer(s));
          return reader.decodeWithState(bitmap);
        } catch {
          reader.reset();
        }
      }
    }
    return null;
  }

  async function listDevices() {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return [];
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((d) => d.kind === 'videoinput')
        .map((d) => ({ deviceId: d.deviceId, label: d.label }));
    } catch {
      return [];
    }
  }

  async function startCamera(videoEl, deviceId, onResult) {
    stopCamera();
    const constraints = {
      audio: false,
      video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' },
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        throw new Error('Camera permission was denied. You can still decode an uploaded image below.');
      }
      if (err && (err.name === 'NotFoundError' || err.name === 'OverconstrainedError')) {
        throw new Error('No usable camera was found. Try uploading an image instead.');
      }
      throw new Error('Could not access the camera. You can still decode an uploaded image below.');
    }

    videoEl.srcObject = stream;
    videoEl.setAttribute('playsinline', 'true');
    await videoEl.play().catch(() => {});
    scanning = true;

    const tick = () => {
      if (!scanning) return;
      if (videoEl.readyState >= 2 && videoEl.videoWidth) {
        canvas.width = videoEl.videoWidth;
        canvas.height = videoEl.videoHeight;
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        const result = decodeCanvas();
        if (result) onResult(toResult(result));
      }
      loopHandle = setTimeout(() => requestAnimationFrame(tick), 180);
    };
    tick();
  }

  function stopCamera() {
    scanning = false;
    if (loopHandle) { clearTimeout(loopHandle); loopHandle = null; }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that image.'));
      img.src = url;
    });
  }

  async function decodeImageFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      // Cap very large images for speed while keeping detail.
      const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const result = decodeCanvas({ tryInverted: true });
      if (!result) throw new Error('No code found. Try a sharper, well-lit image with the code centred.');
      return toResult(result);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return { listDevices, startCamera, stopCamera, decodeImageFile, get scanning() { return scanning; } };
}

// Detect the decoded payload type and suggest contextual actions for the UI.
export function detectActions(text) {
  const t = (text || '').trim();
  const lower = t.toLowerCase();

  if (/^https?:\/\//i.test(t)) {
    return { type: 'Link', actions: [{ kind: 'link', label: 'Open link', href: t }] };
  }
  if (lower.startsWith('mailto:')) {
    return { type: 'Email', actions: [{ kind: 'link', label: 'Compose email', href: t }] };
  }
  if (lower.startsWith('tel:')) {
    return { type: 'Phone', actions: [{ kind: 'link', label: 'Call number', href: t }] };
  }
  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    const m = /^smsto:([^:]*)(?::(.*))?$/i.exec(t);
    const href = m ? `sms:${m[1]}${m[2] ? `?body=${encodeURIComponent(m[2])}` : ''}` : t;
    return { type: 'SMS', actions: [{ kind: 'link', label: 'Send message', href }] };
  }
  if (lower.startsWith('wifi:')) {
    const get = (k) => {
      const m = new RegExp(`${k}:((?:\\\\.|[^;])*)`, 'i').exec(t);
      return m ? m[1].replace(/\\(.)/g, '$1') : '';
    };
    return {
      type: 'WiFi network',
      info: { Network: get('S'), Password: get('P'), Security: get('T') || 'WPA' },
      actions: [],
    };
  }
  if (lower.startsWith('geo:')) {
    const coords = t.slice(4).split(/[?;]/)[0];
    return {
      type: 'Location',
      actions: [{ kind: 'link', label: 'Open in maps', href: `https://www.google.com/maps?q=${encodeURIComponent(coords)}` }],
    };
  }
  if (lower.startsWith('upi://')) {
    const params = new URLSearchParams(t.split('?')[1] || '');
    const info = {};
    if (params.get('pa')) info['UPI ID'] = params.get('pa');
    if (params.get('pn')) info.Payee = params.get('pn');
    if (params.get('am')) info.Amount = `₹${params.get('am')}`;
    if (params.get('tn')) info.Note = params.get('tn');
    return { type: 'UPI payment', info, actions: [{ kind: 'link', label: 'Open in UPI app', href: t }] };
  }
  if (lower.includes('begin:vcard')) {
    return { type: 'Contact card', actions: [] };
  }
  if (lower.includes('begin:vevent') || lower.includes('begin:vcalendar')) {
    return { type: 'Calendar event', actions: [] };
  }
  return { type: 'Text', actions: [] };
}
