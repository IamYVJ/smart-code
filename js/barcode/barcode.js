// Barcode symbology registry + thin JsBarcode wrapper.
//
// Each symbology owns its own validation (charset, length, checksum). validate()
// returns { ok, message, value } where `value` is the final, fully-formed string
// that gets encoded (e.g. with an appended check digit). Add a symbology by
// appending one entry to SYMBOLOGIES.

/* global JsBarcode */

const DIGITS = /^\d+$/;

// GTIN family mod-10 check digit (rightmost data digit weighted 3, alternating).
function gtinCheck(dataDigits) {
  let sum = 0;
  for (let i = dataDigits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) {
    sum += Number(dataDigits[i]) * w;
  }
  return (10 - (sum % 10)) % 10;
}

function digitsOnly(value) {
  return String(value || '').replace(/\s+/g, '');
}

function gtinValidator({ dataLen, label }) {
  // Accepts either dataLen digits (we append the check) or dataLen+1 (we verify).
  return (raw) => {
    const v = digitsOnly(raw);
    if (!v) return { ok: false, message: `Enter ${dataLen} or ${dataLen + 1} digits.` };
    if (!DIGITS.test(v)) return { ok: false, message: `${label} accepts digits only.` };
    if (v.length === dataLen) {
      return { ok: true, value: v + gtinCheck(v) };
    }
    if (v.length === dataLen + 1) {
      const expected = gtinCheck(v.slice(0, dataLen));
      if (Number(v[dataLen]) !== expected) {
        return { ok: false, message: `Invalid check digit — expected ${expected}.` };
      }
      return { ok: true, value: v };
    }
    return { ok: false, message: `${label} needs ${dataLen} or ${dataLen + 1} digits (you entered ${v.length}).` };
  };
}

export const SYMBOLOGIES = [
  {
    id: 'CODE128',
    label: 'Code 128',
    format: 'CODE128',
    placeholder: 'ABC-12345',
    help: 'Any ASCII characters — letters, digits and symbols.',
    sample: 'SMART-CODE-128',
    validate: (raw) => {
      const v = String(raw || '');
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (/[^\x00-\x7F]/.test(v)) return { ok: false, message: 'Code 128 supports ASCII characters only.' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'CODE39',
    label: 'Code 39',
    format: 'CODE39',
    placeholder: 'CODE 39',
    help: 'Uppercase A–Z, 0–9, space and - . $ / + %',
    sample: 'CODE 39',
    validate: (raw) => {
      const v = String(raw || '').toUpperCase();
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!/^[0-9A-Z\-. $/+%]+$/.test(v))
        return { ok: false, message: 'Allowed: A–Z, 0–9, space and - . $ / + %' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'EAN13',
    label: 'EAN-13',
    format: 'EAN13',
    placeholder: '590123412345',
    help: '12 digits (check digit added automatically) or a full 13-digit code.',
    sample: '5901234123457',
    validate: gtinValidator({ dataLen: 12, label: 'EAN-13' }),
  },
  {
    id: 'EAN8',
    label: 'EAN-8',
    format: 'EAN8',
    placeholder: '9638507',
    help: '7 digits (check digit added) or a full 8-digit code.',
    sample: '96385074',
    validate: gtinValidator({ dataLen: 7, label: 'EAN-8' }),
  },
  {
    id: 'UPC',
    label: 'UPC-A',
    format: 'UPC',
    placeholder: '03600029145',
    help: '11 digits (check digit added) or a full 12-digit code.',
    sample: '036000291452',
    validate: gtinValidator({ dataLen: 11, label: 'UPC-A' }),
  },
  {
    id: 'UPCE',
    label: 'UPC-E',
    format: 'UPCE',
    placeholder: '01234565',
    help: 'Compressed 6, 7 or 8-digit UPC-E code.',
    sample: '01234565',
    validate: (raw) => {
      const v = digitsOnly(raw);
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!DIGITS.test(v)) return { ok: false, message: 'UPC-E accepts digits only.' };
      if (![6, 7, 8].includes(v.length))
        return { ok: false, message: 'UPC-E needs 6, 7 or 8 digits.' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'ITF14',
    label: 'ITF-14',
    format: 'ITF14',
    placeholder: '1540014128876',
    help: '13 digits (check digit added) or a full 14-digit code.',
    sample: '15400141288763',
    validate: (raw) => {
      const v = digitsOnly(raw);
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!DIGITS.test(v)) return { ok: false, message: 'ITF-14 accepts digits only.' };
      if (v.length === 13) return { ok: true, value: v + gtinCheck(v) };
      if (v.length === 14) {
        const expected = gtinCheck(v.slice(0, 13));
        if (Number(v[13]) !== expected)
          return { ok: false, message: `Invalid check digit — expected ${expected}.` };
        return { ok: true, value: v };
      }
      return { ok: false, message: `ITF-14 needs 13 or 14 digits (you entered ${v.length}).` };
    },
  },
  {
    id: 'ITF',
    label: 'ITF (Interleaved 2 of 5)',
    format: 'ITF',
    placeholder: '1234567890',
    help: 'An even number of digits.',
    sample: '1234567890',
    validate: (raw) => {
      const v = digitsOnly(raw);
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!DIGITS.test(v)) return { ok: false, message: 'ITF accepts digits only.' };
      if (v.length % 2 !== 0) return { ok: false, message: 'ITF needs an even number of digits.' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'codabar',
    label: 'Codabar',
    format: 'codabar',
    placeholder: 'A12345B',
    help: 'Digits and - $ : / . + with optional A–D start/stop letters.',
    sample: 'A40156B',
    validate: (raw) => {
      const v = String(raw || '').toUpperCase();
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!/^[A-D]?[0-9\-$:/.+]+[A-D]?$/.test(v))
        return { ok: false, message: 'Allowed: digits, - $ : / . + and A–D start/stop.' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'MSI',
    label: 'MSI',
    format: 'MSI',
    placeholder: '1234567',
    help: 'Digits only.',
    sample: '1234567',
    validate: (raw) => {
      const v = digitsOnly(raw);
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!DIGITS.test(v)) return { ok: false, message: 'MSI accepts digits only.' };
      return { ok: true, value: v };
    },
  },
  {
    id: 'pharmacode',
    label: 'Pharmacode',
    format: 'pharmacode',
    placeholder: '1234',
    help: 'A whole number between 3 and 131070.',
    sample: '1234',
    validate: (raw) => {
      const v = digitsOnly(raw);
      if (!v) return { ok: false, message: 'Enter the value to encode.' };
      if (!DIGITS.test(v)) return { ok: false, message: 'Pharmacode accepts digits only.' };
      const n = Number(v);
      if (n < 3 || n > 131070) return { ok: false, message: 'Pharmacode must be between 3 and 131070.' };
      return { ok: true, value: v };
    },
  },
];

export const SYMBOLOGIES_BY_ID = Object.fromEntries(SYMBOLOGIES.map((s) => [s.id, s]));

function jbOptions(opts, scale = 1) {
  return {
    format: opts.format,
    width: Math.max(1, Number(opts.barWidth) || 2) * scale,
    height: (Number(opts.height) || 80) * scale,
    displayValue: opts.displayValue !== false,
    text: opts.text && opts.text.trim() ? opts.text : undefined,
    font: 'ui-monospace, monospace',
    fontSize: (Number(opts.fontSize) || 18) * scale,
    textMargin: (Number(opts.textMargin) || 2) * scale,
    lineColor: opts.lineColor || '#0f172a',
    background: opts.transparent ? undefined : opts.background || '#ffffff',
    margin: (Number(opts.margin) || 10) * scale,
    valid: () => {},
  };
}

export function renderBarcodeInto(svgEl, value, opts) {
  let ok = true;
  JsBarcode(svgEl, value, { ...jbOptions(opts), valid: (v) => { ok = v; } });
  return ok;
}

export function barcodeSvgBlob(value, opts) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svg, value, jbOptions(opts));
  const xml = new XMLSerializer().serializeToString(svg);
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], { type: 'image/svg+xml' });
}

export function barcodePngBlob(value, opts, scale = 4) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    try {
      JsBarcode(canvas, value, jbOptions(opts, scale));
    } catch (err) {
      reject(err);
      return;
    }
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not render PNG.'))), 'image/png');
  });
}
