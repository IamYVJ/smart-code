// QR content-type encoders registry.
//
// Each encoder is self-contained: it declares its form `fields`, a `sample`
// payload, and an `encode(values) -> string` function that produces the exact
// text written into the QR code. Add a new content type by appending one entry
// to ENCODERS — no other file needs to change.

function wifiEscape(value = '') {
  return String(value).replace(/([\\;,":])/g, '\\$1');
}

function vcardEscape(value = '') {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function icsEscape(value = '') {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function icsDate(local, allDay) {
  if (!local) return '';
  // local is "YYYY-MM-DDTHH:mm" (datetime-local) or "YYYY-MM-DD" (date).
  const digits = local.replace(/[-:]/g, '').replace('T', 'T');
  if (allDay) return digits.slice(0, 8);
  const [d, t = '0000'] = digits.split('T');
  return `${d}T${t.padEnd(6, '0').slice(0, 6)}`;
}

function nonEmpty(lines) {
  return lines.filter(Boolean).join('\r\n');
}

export const ENCODERS = [
  {
    id: 'text',
    label: 'Text',
    icon: 'text',
    fields: [
      { name: 'text', label: 'Text', type: 'textarea', rows: 4, placeholder: 'Anything you like…' },
    ],
    sample: { text: 'Smart Code — generate QR codes and barcodes, all in your browser.' },
    encode: (v) => (v.text || '').trim(),
  },

  {
    id: 'url',
    label: 'URL',
    icon: 'link',
    fields: [
      { name: 'url', label: 'Website address', type: 'text', placeholder: 'example.com', inputmode: 'url' },
    ],
    sample: { url: 'https://iamyvj.github.io/' },
    encode: (v) => {
      const raw = (v.url || '').trim();
      if (!raw) return '';
      return /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
    },
  },

  {
    id: 'email',
    label: 'Email',
    icon: 'mail',
    fields: [
      { name: 'to', label: 'To', type: 'email', placeholder: 'name@example.com' },
      { name: 'subject', label: 'Subject', type: 'text', placeholder: 'Optional subject' },
      { name: 'body', label: 'Message', type: 'textarea', rows: 3, placeholder: 'Optional message' },
    ],
    sample: { to: 'hello@example.com', subject: 'Hello', body: 'Scanned straight from a QR code.' },
    encode: (v) => {
      const to = (v.to || '').trim();
      const params = [];
      if (v.subject) params.push(`subject=${encodeURIComponent(v.subject)}`);
      if (v.body) params.push(`body=${encodeURIComponent(v.body)}`);
      return `mailto:${to}${params.length ? `?${params.join('&')}` : ''}`;
    },
  },

  {
    id: 'phone',
    label: 'Phone',
    icon: 'phone',
    fields: [
      { name: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 555 0100', inputmode: 'tel' },
    ],
    sample: { phone: '+15550100' },
    encode: (v) => {
      const n = (v.phone || '').replace(/[^\d+]/g, '');
      return n ? `tel:${n}` : '';
    },
  },

  {
    id: 'sms',
    label: 'SMS',
    icon: 'message',
    fields: [
      { name: 'phone', label: 'Phone number', type: 'tel', placeholder: '+1 555 0100', inputmode: 'tel' },
      { name: 'message', label: 'Message', type: 'textarea', rows: 3, placeholder: 'Optional message' },
    ],
    sample: { phone: '+15550100', message: 'Hi there!' },
    encode: (v) => {
      const n = (v.phone || '').replace(/[^\d+]/g, '');
      if (!n) return '';
      return v.message ? `SMSTO:${n}:${v.message}` : `SMSTO:${n}`;
    },
  },

  {
    id: 'wifi',
    label: 'WiFi',
    icon: 'wifi',
    recommendEcc: 'Q',
    fields: [
      { name: 'ssid', label: 'Network name (SSID)', type: 'text', placeholder: 'MyNetwork' },
      { name: 'password', label: 'Password', type: 'text', placeholder: 'Network password' },
      {
        name: 'encryption', label: 'Security', type: 'select', value: 'WPA',
        options: [
          { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
          { value: 'WEP', label: 'WEP' },
          { value: 'nopass', label: 'None (open)' },
        ],
      },
      { name: 'hidden', label: 'Hidden network', type: 'checkbox' },
    ],
    sample: { ssid: 'CoffeeBar Guest', password: 'latte-please', encryption: 'WPA', hidden: false },
    encode: (v) => {
      const ssid = wifiEscape(v.ssid || '');
      if (!ssid) return '';
      const t = v.encryption === 'nopass' ? 'nopass' : v.encryption || 'WPA';
      const parts = [`WIFI:T:${t}`, `S:${ssid}`];
      if (t !== 'nopass') parts.push(`P:${wifiEscape(v.password || '')}`);
      if (v.hidden) parts.push('H:true');
      return `${parts.join(';')};;`;
    },
  },

  {
    id: 'vcard',
    label: 'Contact',
    icon: 'contact',
    recommendEcc: 'Q',
    fields: [
      { name: 'firstName', label: 'First name', type: 'text', width: 'half', placeholder: 'Ada' },
      { name: 'lastName', label: 'Last name', type: 'text', width: 'half', placeholder: 'Lovelace' },
      { name: 'org', label: 'Organisation', type: 'text', width: 'half', placeholder: 'Analytical Engines' },
      { name: 'title', label: 'Job title', type: 'text', width: 'half', placeholder: 'Mathematician' },
      { name: 'phone', label: 'Phone', type: 'tel', width: 'half', placeholder: '+1 555 0100' },
      { name: 'email', label: 'Email', type: 'email', width: 'half', placeholder: 'ada@example.com' },
      { name: 'url', label: 'Website', type: 'text', placeholder: 'example.com' },
      { name: 'address', label: 'Address', type: 'textarea', rows: 2, placeholder: 'Street, City, Country' },
      { name: 'note', label: 'Note', type: 'text', placeholder: 'Optional note' },
    ],
    sample: {
      firstName: 'Ada', lastName: 'Lovelace', org: 'Analytical Engines', title: 'Mathematician',
      phone: '+15550100', email: 'ada@example.com', url: 'https://example.com',
      address: '1 Engine Way, London', note: 'First programmer',
    },
    encode: (v) => {
      const first = (v.firstName || '').trim();
      const last = (v.lastName || '').trim();
      if (!first && !last && !v.org && !v.phone && !v.email) return '';
      const fn = [first, last].filter(Boolean).join(' ');
      let url = (v.url || '').trim();
      if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
      return nonEmpty([
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${vcardEscape(last)};${vcardEscape(first)};;;`,
        fn && `FN:${vcardEscape(fn)}`,
        v.org && `ORG:${vcardEscape(v.org)}`,
        v.title && `TITLE:${vcardEscape(v.title)}`,
        v.phone && `TEL;TYPE=CELL:${vcardEscape(v.phone)}`,
        v.email && `EMAIL;TYPE=INTERNET:${vcardEscape(v.email)}`,
        url && `URL:${vcardEscape(url)}`,
        v.address && `ADR;TYPE=HOME:;;${vcardEscape(v.address)};;;;`,
        v.note && `NOTE:${vcardEscape(v.note)}`,
        'END:VCARD',
      ]);
    },
  },

  {
    id: 'geo',
    label: 'Location',
    icon: 'pin',
    fields: [
      { name: 'lat', label: 'Latitude', type: 'number', step: 'any', width: 'half', placeholder: '51.5007' },
      { name: 'lng', label: 'Longitude', type: 'number', step: 'any', width: 'half', placeholder: '-0.1246' },
    ],
    sample: { lat: '51.5007', lng: '-0.1246' },
    encode: (v) => {
      const lat = String(v.lat ?? '').trim();
      const lng = String(v.lng ?? '').trim();
      if (lat === '' || lng === '') return '';
      return `geo:${lat},${lng}`;
    },
  },

  {
    id: 'event',
    label: 'Event',
    icon: 'calendar',
    recommendEcc: 'Q',
    fields: [
      { name: 'title', label: 'Event title', type: 'text', placeholder: 'Team sync' },
      { name: 'location', label: 'Location', type: 'text', placeholder: 'Room 4 / Online' },
      { name: 'allDay', label: 'All-day event', type: 'checkbox' },
      { name: 'start', label: 'Starts', type: 'datetime-local', width: 'half' },
      { name: 'end', label: 'Ends', type: 'datetime-local', width: 'half' },
      { name: 'description', label: 'Description', type: 'textarea', rows: 2, placeholder: 'Optional details' },
    ],
    sample: {
      title: 'Launch party', location: 'The Rooftop', allDay: false,
      start: '2026-07-01T18:00', end: '2026-07-01T21:00', description: 'Celebrate the release!',
    },
    encode: (v) => {
      if (!v.title && !v.start) return '';
      const allDay = !!v.allDay;
      const dtStart = icsDate(v.start, allDay);
      const dtEnd = icsDate(v.end, allDay);
      return nonEmpty([
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        v.title && `SUMMARY:${icsEscape(v.title)}`,
        v.location && `LOCATION:${icsEscape(v.location)}`,
        v.description && `DESCRIPTION:${icsEscape(v.description)}`,
        dtStart && (allDay ? `DTSTART;VALUE=DATE:${dtStart}` : `DTSTART:${dtStart}`),
        dtEnd && (allDay ? `DTEND;VALUE=DATE:${dtEnd}` : `DTEND:${dtEnd}`),
        'END:VEVENT',
        'END:VCALENDAR',
      ]);
    },
  },

  {
    id: 'upi',
    label: 'UPI pay',
    icon: 'rupee',
    fields: [
      { name: 'pa', label: 'UPI ID (VPA)', type: 'text', placeholder: 'name@bank' },
      { name: 'pn', label: 'Payee name', type: 'text', placeholder: 'Store or person' },
      { name: 'am', label: 'Amount (₹)', type: 'number', step: '0.01', min: '0', inputmode: 'decimal', width: 'half', placeholder: 'Leave blank to let payer choose' },
      { name: 'tn', label: 'Note / reference', type: 'text', width: 'half', placeholder: 'Order #1024' },
    ],
    sample: { pa: 'merchant@okhdfcbank', pn: 'Smart Code Store', am: '199.00', tn: 'Order #1024' },
    encode: (v) => {
      const pa = (v.pa || '').trim();
      if (!pa) return '';
      const params = [`pa=${encodeURIComponent(pa)}`];
      const pn = (v.pn || '').trim();
      if (pn) params.push(`pn=${encodeURIComponent(pn)}`);
      const amount = parseFloat(String(v.am ?? '').trim());
      if (Number.isFinite(amount) && amount > 0) params.push(`am=${amount.toFixed(2)}`);
      params.push('cu=INR');
      const tn = (v.tn || '').trim();
      if (tn) params.push(`tn=${encodeURIComponent(tn)}`);
      return `upi://pay?${params.join('&')}`;
    },
  },
];

export const ENCODERS_BY_ID = Object.fromEntries(ENCODERS.map((e) => [e.id, e]));
