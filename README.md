# Smart Code

A polished, privacy-first studio for **QR codes** and **barcodes** that runs entirely in your browser. Generate codes, customise every detail, preview live, and download crisp PNG, JPG or vector SVG — or scan a code to decode it. Nothing you type, upload, or scan ever leaves your device.

- **100% client-side** — no servers, no uploads, no tracking. Works offline after the first visit.
- **Static site** — plain HTML, CSS and JavaScript modules. Deploys straight to GitHub Pages.
- **Installable** — an optional service worker and web app manifest precache the app shell and libraries.

## Features

### QR codes
- Content types with correct payload encoding: **Text, URL, Email, Phone, SMS, WiFi, Contact (vCard), Location (geo), Event (vEvent), UPI payment**.
- Size and quiet-zone margin, **error-correction level** (L/M/Q/H).
- Foreground & background colours, optional **gradient**, module/dot styles (square, rounded, dots, classy, extra-rounded) and corner styles.
- Optional **centre logo**, with guidance to keep the code scannable.
- **Low-contrast** and **capacity** warnings so you don't ship a code that won't scan.
- Export **PNG, JPG and vector SVG** (selectable resolution), plus copy-to-clipboard and a transparent-background option.

### Barcodes
- Symbologies: **Code 128, Code 39, EAN-13, EAN-8, UPC-A, UPC-E, ITF-14, ITF, Codabar, MSI, Pharmacode**.
- Per-symbology validation with clear errors (allowed characters, length, checksums). Check digits are computed automatically and the final encoded value is shown.
- Bar width, height, human-readable text toggle, text size, colours and quiet-zone margins.
- Export crisp **SVG and PNG**, plus copy-to-clipboard.

### Scan / decode
- Decode from the **device camera** or an **uploaded / dropped image** — all on-device.
- Copy the result and use **smart actions** (open link, call, email, send SMS, open map, view WiFi/contact/event details).
- Graceful fallback to image upload when the camera is unavailable or denied.

### Shared
- **Load sample** and **Clear** per mode; last-used options are remembered in `localStorage` (locally only).
- **Batch generation**: paste a list or upload a `.csv`/`.txt` to produce many codes and download them as a ZIP.
- Responsive, keyboard-friendly, with accessible focus states and ARIA labels.

## Project structure

```
index.html              App shell and all controls
css/styles.css          Design system
js/
  app.js                Mode switch + bootstrap
  ui.js                 DOM helpers, icons, toasts, form builder
  util.js               Storage, file, clipboard, colour/contrast helpers
  qr/
    encoders.js         QR content-type registry (add a type here)
    qr.js               qr-code-styling wrapper + export
  barcode/
    barcode.js          Symbology registry, validation, JsBarcode wrapper + export
  scan/
    scan.js             Camera/image decoding + smart-action detection
  modes/
    qrMode.js           QR UI wiring
    barcodeMode.js      Barcode UI wiring
    scanMode.js         Scan UI wiring
vendor/                 Locally bundled libraries (offline-friendly)
fonts/                  Bundled Manrope variable font (offline-friendly)
sw.js                   Service worker (precache app shell + libraries)
manifest.webmanifest    Web app manifest
icons/icon.svg          App icon
```

### Extending

- **Add a QR content type**: append one entry to `ENCODERS` in `js/qr/encoders.js` (declare its fields, a sample, and an `encode()` function). The UI updates automatically.
- **Add a barcode symbology**: append one entry to `SYMBOLOGIES` in `js/barcode/barcode.js` (a JsBarcode `format` and a `validate()` function).

## Libraries

Bundled locally under `vendor/`: [qr-code-styling](https://github.com/kozakdenys/qr-code-styling), [JsBarcode](https://github.com/lindell/JsBarcode), [@zxing/library](https://github.com/zxing-js/library) and [JSZip](https://github.com/Stuk/jszip).

## License

MIT — see [LICENSE](LICENSE).
