// DOM helpers, inline icon set, toasts, and a small registry-driven form builder.

const ICONS = {
  shield: '<path d="M12 3 5 6v5c0 4.2 2.9 7.9 7 9 4.1-1.1 7-4.8 7-9V6l-7-3Z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h.01"/>',
  barcode: '<path d="M4 5v14M7 5v14M10 5v10M13 5v14M16 5v10M19 5v14"/>',
  scan: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M4 12h16"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  link: '<path d="M9 15l6-6M10.5 6.5l1-1a4 4 0 0 1 6 6l-1 1M13.5 17.5l-1 1a4 4 0 0 1-6-6l1-1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  message: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12Z"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8 16a5 5 0 0 1 8 0"/><circle cx="12" cy="19.5" r="1.1" fill="currentColor" stroke="none"/>',
  contact: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2.2"/><path d="M5.5 17a4 4 0 0 1 7 0M15 9h4M15 13h4"/>',
  pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/>',
  rupee: '<path d="M6 4h12M6 8h12M6 13h3M6 13l8.5 8M9 13c6.667 0 6.667-9 0-9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M10 11v6M14 11v6"/>',
  wand: '<path d="M5 19 16 8M14 6l1-3 3 1-1 3 3 1-3 1 1 3-3-1-1 3-1-3-3 1 1-3-3-1 3-1Z"/>',
  upload: '<path d="M12 20V9m0 0 4 4m-4-4-4 4M5 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L19 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="12.5" r="3.5"/>',
  check: '<path d="m5 12 5 5 9-11"/>',
  alert: '<path d="M12 4 2 20h20L12 4Z"/><path d="M12 10v4M12 17h.01"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  github: '<path d="M9 19c-4 1.5-4-2-6-2m12 4v-3.5a3 3 0 0 0-.8-2.3c2.6-.3 5.3-1.3 5.3-5.8a4.5 4.5 0 0 0-1.3-3.1 4.2 4.2 0 0 0-.1-3.1s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.3 3.3 5.3 3.6 5.3 3.6a4.2 4.2 0 0 0-.1 3.1A4.5 4.5 0 0 0 4 9.8c0 4.5 2.7 5.5 5.3 5.8a3 3 0 0 0-.8 2.3V21"/>',
};

export function icon(name, size = 20) {
  const body = ICONS[name] || '';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function')
      node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(child));
  }
  return node;
}

let toastTimer;
export function toast(message, type = 'info') {
  let host = document.getElementById('toast');
  if (!host) {
    host = el('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(host);
  }
  host.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'success' ? 'check' : 'shield', 16)}<span></span>`;
  host.querySelector('span').textContent = message;
  host.className = `toast toast--${type} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => host.classList.remove('is-visible'), 2600);
}

// ---- Registry-driven form builder for dynamic content fields ----

export function buildForm(fields, values = {}, onInput = () => {}) {
  const root = el('div', { class: 'field-grid' });
  const controls = {};

  for (const f of fields) {
    const id = `f-${f.name}-${Math.random().toString(36).slice(2, 7)}`;
    const initial = values[f.name] != null ? values[f.name] : f.value;
    const wrapWidth = f.width === 'half' ? 'field field--half' : 'field';

    if (f.type === 'checkbox') {
      const input = el('input', { type: 'checkbox', id, class: 'check-input' });
      if (initial) input.checked = true;
      input.addEventListener('change', () => onInput(f.name));
      controls[f.name] = input;
      root.append(
        el('label', { class: 'field field--check', for: id },
          input,
          el('span', { class: 'check-box', html: icon('check', 13) }),
          el('span', { class: 'check-label' }, f.label),
        ),
      );
      continue;
    }

    let input;
    if (f.type === 'textarea') {
      input = el('textarea', { id, class: 'input', rows: f.rows || 3, placeholder: f.placeholder || '' });
      if (initial != null) input.value = initial;
    } else if (f.type === 'select') {
      input = el('select', { id, class: 'input' });
      for (const opt of f.options || []) {
        const o = el('option', { value: opt.value }, opt.label);
        if (String(initial) === String(opt.value)) o.selected = true;
        input.append(o);
      }
    } else {
      input = el('input', {
        id,
        class: 'input',
        type: f.type || 'text',
        placeholder: f.placeholder || '',
        min: f.min,
        max: f.max,
        step: f.step,
        inputmode: f.inputmode,
        autocomplete: f.autocomplete || 'off',
      });
      if (initial != null) input.value = initial;
    }

    input.addEventListener('input', () => onInput(f.name));
    input.addEventListener('change', () => onInput(f.name));
    controls[f.name] = input;

    const children = [el('label', { class: 'field-label', for: id }, f.label)];
    children.push(input);
    if (f.help) children.push(el('p', { class: 'field-help' }, f.help));
    root.append(el('div', { class: wrapWidth }, ...children));
  }

  function getValues() {
    const out = {};
    for (const f of fields) {
      const c = controls[f.name];
      if (!c) continue;
      if (f.type === 'checkbox') out[f.name] = c.checked;
      else out[f.name] = c.value;
    }
    return out;
  }

  function setValues(v = {}) {
    for (const f of fields) {
      const c = controls[f.name];
      if (!c || v[f.name] == null) continue;
      if (f.type === 'checkbox') c.checked = !!v[f.name];
      else c.value = v[f.name];
    }
  }

  function focusFirst() {
    const first = fields.find((f) => f.type !== 'checkbox');
    if (first && controls[first.name]) controls[first.name].focus();
  }

  return { root, controls, getValues, setValues, focusFirst };
}
