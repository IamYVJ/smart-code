// Thin wrapper around the vendored qr-code-styling library.
// Translates the app's flat `settings` object into library options and owns
// the live preview instance plus raster/vector export.

/* global QRCodeStyling */

function toOptions(settings, type = 'svg') {
  const size = Math.max(64, Math.round(settings.size || 320));
  const fg = settings.fgColor || '#0f172a';

  const dotsOptions = { type: settings.dotStyle || 'square', color: fg };
  if (settings.useGradient && settings.gradientColor) {
    dotsOptions.gradient = {
      type: settings.gradientType === 'radial' ? 'radial' : 'linear',
      rotation: (Number(settings.gradientRotation) || 0) * (Math.PI / 180),
      colorStops: [
        { offset: 0, color: fg },
        { offset: 1, color: settings.gradientColor },
      ],
    };
  }

  const eye = settings.eyeStyle || '';
  const cornersSquareOptions = { color: fg };
  const cornersDotOptions = { color: fg };
  if (eye) {
    cornersSquareOptions.type = eye === 'dot' ? 'dot' : eye; // 'square' | 'dot' | 'extra-rounded'
    cornersDotOptions.type = eye === 'extra-rounded' ? 'dot' : eye === 'dot' ? 'dot' : 'square';
  }

  const options = {
    width: size,
    height: size,
    type,
    data: settings.data || '',
    margin: Math.max(0, Number(settings.margin) || 0),
    qrOptions: {
      typeNumber: 0,
      mode: 'Byte',
      errorCorrectionLevel: settings.ecc || 'M',
    },
    dotsOptions,
    backgroundOptions: {
      color: settings.transparent ? 'transparent' : settings.bgColor || '#ffffff',
    },
    cornersSquareOptions,
    cornersDotOptions,
  };

  if (settings.logoDataUrl) {
    options.image = settings.logoDataUrl;
    options.imageOptions = {
      crossOrigin: 'anonymous',
      margin: 6,
      imageSize: Math.min(0.5, Math.max(0.1, Number(settings.logoSize) || 0.3)),
      hideBackgroundDots: true,
    };
  }

  return options;
}

function classifyError(err) {
  const msg = (err && (err.message || err)) + '';
  if (/overflow|code length|too long|big/i.test(msg)) return 'capacity';
  return 'generic';
}

export function createQrRenderer(container) {
  let instance = null;

  function render(settings) {
    const options = toOptions(settings, 'svg');
    try {
      if (!instance) {
        instance = new QRCodeStyling(options);
        instance.append(container);
      } else {
        instance.update(options);
      }
    } catch (err) {
      try {
        if (instance) instance.update({ ...options, data: '' });
      } catch {
        /* ignore secondary clear failure */
      }
      return { ok: false, error: classifyError(err) };
    }
    if (!settings.data) return { ok: false, empty: true };
    return { ok: true };
  }

  return { render };
}

export async function exportQrBlob(settings, { format = 'png', scale = 1 } = {}) {
  if (!settings.data) throw new Error('Nothing to export yet — add some content first.');

  if (format === 'svg') {
    const inst = new QRCodeStyling(toOptions(settings, 'svg'));
    return inst.getRawData('svg');
  }

  const ext = format === 'jpg' || format === 'jpeg' ? 'jpeg' : 'png';
  const scaled = { ...settings, size: Math.round((settings.size || 320) * scale) };
  if (ext === 'jpeg' && scaled.transparent) {
    scaled.transparent = false;
    scaled.bgColor = scaled.bgColor && scaled.bgColor !== 'transparent' ? scaled.bgColor : '#ffffff';
  }
  const inst = new QRCodeStyling(toOptions(scaled, 'canvas'));
  return inst.getRawData(ext);
}
