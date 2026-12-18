import { read, save, t, el } from '../utils/demo.js';
import { showToast } from '../utils/toast.js';
const emailData = {
  inbox: [
    {
      id: 1,
      from: 'John Doe',
      initials: 'JD',
      color: 'primary',
      subject: 'Q4 Product Launch Strategy Meeting',
      preview:
        'Hi team, I wanted to reach out regarding our upcoming Q4 product launch strategy meeting...',
      time: '2:30 PM',
      starred: true,
      unread: true,
      attachments: true,
      labels: ['work', 'important']
    },
    {
      id: 2,
      from: 'Sarah Miller',
      initials: 'SM',
      color: 'success',
      subject: 'Budget Review - Updated Figures',
      preview:
        'Please find attached the updated budget figures for Q4. We need to discuss the marketing allocation...',
      time: '11:45 AM',
      starred: false,
      unread: true,
      attachments: true,
      labels: ['work']
    },
    {
      id: 3,
      from: 'Michael Chen',
      initials: 'MC',
      color: 'warning',
      subject: 'Re: Website Redesign Proposal',
      preview:
        "I've reviewed the mockups and they look great! I have a few suggestions about the color scheme...",
      time: '10:30 AM',
      starred: false,
      unread: false,
      attachments: false,
      labels: ['personal']
    },
    {
      id: 4,
      from: 'Emily Johnson',
      initials: 'EJ',
      color: 'danger',
      subject: 'Team Building Event - Save the Date!',
      preview:
        "Mark your calendars! Our annual team building event is scheduled for next month. We'll be...",
      time: 'Yesterday',
      starred: true,
      unread: false,
      attachments: false,
      labels: ['personal']
    },
    {
      id: 5,
      from: 'David Wilson',
      initials: 'DW',
      color: 'info',
      subject: 'API Documentation Update',
      preview:
        'The API documentation has been updated with the new endpoints. Please review section 3.2 for...',
      time: 'Yesterday',
      starred: false,
      unread: false,
      attachments: true,
      labels: ['work']
    }
  ],
  sent: [
    {
      id: 6,
      from: 'Me',
      to: 'john.doe@company.com',
      initials: 'ME',
      color: 'secondary',
      subject: 'Re: Q4 Product Launch Strategy Meeting',
      preview: "Thanks for the update John. I've reviewed the documents and have some feedback...",
      time: '1:15 PM',
      starred: false,
      unread: false,
      attachments: false,
      labels: ['work']
    }
  ],
  drafts: [
    {
      id: 7,
      from: 'Draft',
      to: 'marketing@example.org',
      initials: 'DR',
      color: 'secondary',
      subject: 'New Campaign Ideas',
      preview:
        "Hi team, I've been thinking about our next campaign and wanted to share some initial ideas...",
      time: 'Draft',
      starred: false,
      unread: false,
      attachments: false,
      labels: []
    }
  ],
  trash: []
};

export const folders = ['inbox', 'starred', 'sent', 'drafts', 'trash', 'archive'];
export const labels = ['work', 'personal', 'important', 'private'];
export const colors = ['success', 'primary', 'warning', 'danger'];
export const param = (name) => new URLSearchParams(location.search).get(name);
export function mail() {
  const seeds = Object.entries(emailData).flatMap(([folder, entries]) =>
    entries.map((entry) => ({ ...entry, folder }))
  );
  return read('mail', seeds).filter(
    (item) =>
      item &&
      Number.isInteger(item.id) &&
      folders.includes(item.folder) &&
      Array.isArray(item.labels)
  );
}
export function committed(item) {
  return !item.unsent && item.previous !== 'drafts' && !['trash', 'drafts'].includes(item.folder);
}
export function store(entry) {
  const all = mail().filter((item) => item.id !== entry.id);
  if (entry.folder === 'sent') delete entry.unsent;
  if (!entry.deleted) all.unshift(entry);
  return save('mail', all);
}
export function selected(message, folder) {
  if (folder === 'starred') return message.starred && message.folder !== 'trash';
  if (labels.includes(folder)) return message.labels.includes(folder) && message.folder !== 'trash';
  return message.folder === folder;
}
export function sidebar(current) {
  const group = document.querySelector('.email-folders .list-group');
  if (!group.querySelector('[data-folder=archive]')) {
    const archive = el(
      'a',
      'list-group-item list-group-item-action',
      t('Archive', 'Archivo', 'الأرشيف')
    );
    archive.dataset.folder = 'archive';
    group.append(archive);
  }
  const entries = mail();
  const links = [
    ...document.querySelectorAll('.email-folders .list-group a,.email-labels .list-group a')
  ];
  links.forEach((link, index) => {
    const key = [...folders, ...labels][index];
    link.dataset.folder = key;
    link.href = `inbox.html?folder=${key}`;
    link.classList.toggle('active', key === current);
    const badge = link.querySelector('.rounded-pill');
    if (badge)
      badge.textContent = String(
        entries.filter((item) => selected(item, key) && (key !== 'inbox' || item.unread)).length
      );
  });
  const breadcrumb = document.querySelector('.breadcrumb-link[href="#"]');
  if (breadcrumb) breadcrumb.href = 'inbox.html';
}
export const address = (message) =>
  message.to ||
  (message.id === 1
    ? 'john.doe@company.com'
    : `${message.from.toLowerCase().replace(/\s+/g, '.')}@example.org`);
export function draft(properties) {
  return {
    id: Date.now(),
    folder: 'drafts',
    from: 'Me',
    initials: 'ME',
    color: 'secondary',
    preview: '',
    subject: '',
    time: new Date().toLocaleString(),
    labels: [],
    files: [],
    ...properties
  };
}
export function fileLink(file) {
  const link = el('a', 'd-block text-break my-1', file.name);
  if (/^data:[^,]*;base64,/.test(file.url)) {
    link.href = file.url;
    link.download = file.name;
  }
  return link;
}
export function attachments(message, host, change) {
  const listing = el('div', 'mt-2');
  host.append(listing);
  message.files ||= [];
  function render() {
    listing.replaceChildren();
    message.files.forEach((file, index) => {
      const line = el('div', 'd-flex align-items-center gap-2');
      const remove = el('button', 'btn btn-link btn-sm', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', `${t('Remove', 'Quitar', 'إزالة')} ${file.name}`);
      remove.onclick = () => {
        message.files.splice(index, 1);
        change();
        render();
      };
      line.append(fileLink(file), remove);
      listing.append(line);
    });
  }
  render();
  return async (files) => {
    for (const file of files) {
      if (file.size > 500000) {
        showToast(
          t('Maximum 500 KB per file', 'Máximo 500 KB por archivo', 'الحد 500 كيلوبايت لكل ملف'),
          'warning'
        );
        continue;
      }
      const reader = new FileReader();
      // Read one file at a time to preserve attachment order and bound memory use.
      // eslint-disable-next-line no-await-in-loop
      const url = await new Promise((resolve) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      if (!url) continue;
      message.files.push({ name: file.name, url });
      change();
      render();
    }
  };
}
