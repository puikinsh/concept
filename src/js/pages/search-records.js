import { t } from '../utils/demo.js';
import { mail, committed } from './mail-store.js';
import { contacts, messages } from './chat-data.js';

const samples = [
  ['1048', 'Marta Silva', 'Gift box', 84, 'Processing'],
  ['1047', 'Rachel Wicker', 'Studio tee', 72, 'In transit'],
  ['1046', 'Michael Reed', 'Laptop stand', 89, 'Delivered'],
  ['1045', 'Jenny Reed', 'Wireless charger', 118, 'In transit'],
  ['1044', 'Joseph Kay', 'Studio headphones', 249, 'Processing'],
  ['1043', 'Naomi Fong', 'Film camera', 109, 'Delivered']
].map(([id, customer, product, amount, status]) => ({ id, customer, product, amount, status }));

function orderRows() {
  let rows = samples;
  try {
    const saved = JSON.parse(localStorage.getItem('concept.dashboard.v1'));
    if (Array.isArray(saved?.rows)) rows = saved.rows.filter((row) => row && /^\d+$/.test(row.id));
  } catch {
    /* The example rows also work when browser storage is disabled. */
  }
  return rows.map(({ id, customer, product, amount, status }) => ({
    group: t('Orders', 'Pedidos', 'الطلبات'),
    title: `#${id} · ${customer}`,
    detail: [product, status, `$${amount}`].join(' · '),
    href: `index.html?order=${id}`
  }));
}

function matching(rows, query = '') {
  const normalize = (value) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = normalize(query).trim().split(/\s+/);
  return rows.filter((row) => {
    const text = normalize([row.group, row.title, row.detail, row.keywords].join(' '));
    return terms.every((term) => text.includes(term));
  });
}

export function records(query) {
  const rows = orderRows();
  const href = window.dashboardMessageHref;
  for (const item of mail()) {
    if (!committed(item)) continue;
    rows.push({
      group: t('Mail', 'Correo', 'البريد'),
      title: item.subject,
      detail: [item.to || item.from, item.preview].filter(Boolean).join(' · ').slice(0, 240),
      keywords: [item.from, item.preview, ...item.labels].join(' '),
      href: href({ kind: 'mail', messageId: item.id })
    });
  }
  for (const [threadId, name] of Object.entries(contacts)) {
    for (const item of messages(threadId))
      rows.push({
        group: t('Chat', 'Chat', 'الدردشة'),
        title: `${name} · ${item.text.slice(0, 80)}`,
        detail: item.time,
        keywords: item.text,
        href: href({ kind: 'chat', threadId, messageId: item.id })
      });
  }
  return matching(rows, query);
}
