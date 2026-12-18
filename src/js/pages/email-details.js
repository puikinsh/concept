import { el, t, save } from '../utils/demo.js';
import {
  address,
  committed,
  attachments,
  draft,
  fileLink,
  labels,
  colors,
  mail,
  param,
  sidebar,
  store
} from './mail-store.js';
export function initializeEmailDetails() {
  const get = (selector) => document.querySelector(selector);
  const entries = mail();
  const message = entries.find((item) => item.id === Number(param('id') || 1));
  if (!message) {
    location.replace('inbox.html');
    return;
  }
  message.unread = false;
  save('mail', entries);
  sidebar(message.folder);
  const body = get('.email-body');
  if (message.id !== 1) {
    get('.email-header h3').textContent = message.subject;
    get('.email-meta h5').textContent = message.from;
    get('.email-meta img')?.remove();
    get('.email-meta .flex-grow-1 .small').textContent = [address(message), message.cc, message.bcc]
      .filter(Boolean)
      .join(' · ');
    get('.email-meta .d-flex > .small').textContent = message.time;
    if (message.ops) {
      import('quill').then(({ default: Quill }) => {
        const block = el('div', '');
        body.prepend(block);
        const reader = new Quill(block, { readOnly: true, modules: { toolbar: false } });
        reader.setContents(message.ops);
      });
      body.replaceChildren();
    } else {
      body.replaceChildren(el('p', 'text-break', message.preview));
    }
    for (const file of message.files || []) body.append(fileLink(file));
  }
  for (const button of body.querySelectorAll('.attachment-item button')) {
    const title = button.closest('.attachment-item').querySelector('h6').textContent;
    button.onclick = () => {
      const link = el('a', '');
      link.download = `${title}.txt`;
      link.href = `data:text/plain;charset=utf-8,${encodeURIComponent(`${title}\n\n${body.innerText}`)}`;
      link.click();
    };
    button.title = t('Download text summary', 'Descargar resumen', 'تنزيل الملخص');
  }
  const tags = get('.email-labels-inline');
  tags.replaceChildren();
  const toolbar = get('.email-actions');
  const star = toolbar.querySelector('.fa-star').closest('button');
  function update() {
    tags.replaceChildren();
    for (const label of message.labels) {
      if (labels.includes(label))
        tags.append(el('span', `badge me-1 bg-${colors[labels.indexOf(label)]}`, label));
    }
    star.setAttribute('aria-pressed', String(!!message.starred));
    star.querySelector('i').className = message.starred
      ? 'fas fa-star text-warning'
      : 'far fa-star';
  }
  update();
  const labelSelect = el('select', 'form-select form-select-sm w-auto d-inline-block');
  const caption = t('Labels', 'Etiquetas', 'التصنيفات');
  labelSelect.setAttribute('aria-label', caption);
  labelSelect.append(el('option', '', caption), ...labels.map((label) => el('option', '', label)));
  labelSelect.onchange = () => {
    const { value } = labelSelect;
    if (!labels.includes(value)) return;
    message.labels = message.labels.includes(value)
      ? message.labels.filter((label) => label !== value)
      : [...message.labels, value];
    if (store(message)) update();
    labelSelect.selectedIndex = 0;
  };
  tags.append(labelSelect);
  function refresh() {
    if (store(message)) {
      update();
      sidebar(message.folder);
    }
    tags.append(labelSelect);
  }
  labelSelect.addEventListener('change', () => tags.append(labelSelect));
  star.onclick = () => {
    message.starred = !message.starred;
    refresh();
  };
  toolbar.querySelector('.fa-trash').closest('button').onclick = () => {
    const remove = message.folder !== 'trash';
    if (remove) {
      message.previous = message.folder;
      message.folder = 'trash';
    } else message.folder = message.previous || 'inbox';
    if (store(message)) location.href = `inbox.html?folder=${message.folder}`;
  };
  toolbar.querySelector('.fa-share').closest('button').onclick = () =>
    (location.href = `compose.html?forward=${message.id}`);
  function actions(item) {
    if (!committed(item)) return;
    const holder = el('div', 'my-2');
    holder.dataset.flowMessage = JSON.stringify({
      kind: 'mail',
      threadId: String(item.reply || item.id),
      messageId: String(item.id),
      title: item.subject,
      highlight: param('id') === String(item.id)
    });
    body.append(holder);
  }
  actions(message);
  for (const response of entries
    .filter((item) => item.folder === 'sent' && item.reply === message.id)
    .reverse()) {
    body.append(
      el('h6', 'mt-3 border-top pt-3', `${response.from} · ${response.time}`),
      el('p', 'text-break', response.preview)
    );
    for (const file of response.files || []) body.append(fileLink(file));
    actions(response);
  }
  const form = get('#replyForm'),
    text = form.querySelector('textarea');
  text.required = true;
  const reply =
    entries.find((item) => item.reply === message.id && item.folder === 'drafts') ||
    draft({
      reply: message.id,
      to: address(message),
      subject: `Re: ${message.subject}`,
      labels: [...message.labels]
    });
  text.value = reply.preview;
  const status = el('small', 'text-muted');
  status.setAttribute('role', 'status');
  text.after(status);
  function persist() {
    reply.preview = text.value.trim();
    if (store(reply)) {
      sidebar(message.folder);
      status.textContent = t(
        'Draft saved locally',
        'Borrador local guardado',
        'تم حفظ المسودة محليًا'
      );
    }
  }
  text.oninput = persist;
  const add = attachments(reply, text.parentElement, persist);
  for (const [i, button] of [...form.querySelectorAll('button[type=button]')].entries()) {
    button.onclick = () => {
      if (i === 2) {
        if (store({ ...reply, deleted: true })) location.reload();
        return;
      }
      const files = el('input', '');
      files.type = 'file';
      files.multiple = true;
      if (i === 1) files.accept = 'image/*';
      files.onchange = () => add(files.files);
      files.click();
    };
  }
  for (const button of toolbar.querySelectorAll(
    'button:has(.fa-reply),button:has(.fa-reply-all)'
  )) {
    button.onclick = () => {
      reply.cc = button.querySelector('.fa-reply-all')
        ? message.cc || (message.id === 1 ? 'sarah@example.org,michael@example.org' : '')
        : '';
      status.textContent = [reply.to, reply.cc].filter(Boolean).join(', ');
      text.focus();
    };
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!text.value.trim()) return;
    reply.folder = 'sent';
    reply.time = new Date().toLocaleString();
    reply.preview = text.value.trim();
    if (store(reply)) location.href = 'inbox.html?folder=sent';
  };
}
const style = document.createElement('style');
style.textContent = `
    .attachment-item {
        transition: all 0.2s ease;
    }
    
    .attachment-item:hover {
        background-color: #f8f9fa;
        transform: translateY(-2px);
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    
    .email-actions button {
        transition: all 0.2s ease;
    }
    
    .email-actions button:hover {
        transform: translateY(-1px);
    }
    
    .reply-message {
        animation: slideIn 0.3s ease;
    }
    
    @keyframes slideIn {
        from {
            opacity: 0;
            transform: translateY(10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
`;
document.head.appendChild(style);

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeEmailDetails);
} else {
  initializeEmailDetails();
}
