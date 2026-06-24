// App entry: builds the mode switch, initialises each mode, registers the SW.

import { initQrMode } from './modes/qrMode.js';
import { initBarcodeMode } from './modes/barcodeMode.js';
import { initScanMode } from './modes/scanMode.js';
import { icon, toast } from './ui.js';
import { storage } from './util.js';

const TAB_META = {
  qr: { icon: 'qr', label: 'QR Code' },
  barcode: { icon: 'barcode', label: 'Barcode' },
  scan: { icon: 'scan', label: 'Scan / Decode' },
};

function activate(mode) {
  storage.set('mode', mode);
  document.querySelectorAll('.mode-tab').forEach((t) => {
    const on = t.dataset.mode === mode;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.panel').forEach((p) => {
    const on = p.id === `panel-${mode}`;
    p.classList.toggle('is-active', on);
    p.hidden = !on;
  });
  document.dispatchEvent(new CustomEvent('smartcode:modechange', { detail: mode }));
}

function setupTabs() {
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    const meta = TAB_META[tab.dataset.mode];
    tab.innerHTML = `${icon(meta.icon, 18)}<span>${meta.label}</span>`;
    tab.addEventListener('click', () => activate(tab.dataset.mode));
  });
  const saved = storage.get('mode', 'qr');
  activate(TAB_META[saved] ? saved : 'qr');
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d1117' : '#fafafb');
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    const dark = theme === 'dark';
    btn.innerHTML = icon(dark ? 'sun' : 'moon', 19);
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
}

function setupThemeToggle() {
  // The inline head script already set data-theme (saved pref or system).
  let current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current);
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    current = current === 'dark' ? 'light' : 'dark';
    storage.set('theme', current);
    applyTheme(current);
  });
}

function decorateIconButtons() {
  // Buttons/labels that declared a data-icon get the SVG prepended.
  document.querySelectorAll('[data-icon]').forEach((node) => {
    const name = node.dataset.icon;
    node.insertAdjacentHTML('afterbegin', icon(name, node.classList.contains('drop-icon') ? 26 : 16));
  });
}

function safe(label, fn) {
  try { fn(); } catch (err) {
    console.error(`${label} failed to initialise`, err);
    toast(`${label} could not start`, 'error');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {
      /* offline support is a nicety — ignore registration failures */
    });
  });
}

function boot() {
  if (typeof QRCodeStyling === 'undefined' || typeof JsBarcode === 'undefined') {
    toast('Some assets failed to load — check your connection and refresh', 'error');
  }
  setupThemeToggle();
  decorateIconButtons();
  safe('QR generator', initQrMode);
  safe('Barcode generator', initBarcodeMode);
  safe('Scanner', initScanMode);
  setupTabs();
  registerServiceWorker();
}

boot();
