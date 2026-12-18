import { save, t, el } from '../utils/demo.js';
import { folders, labels, mail, selected, sidebar, param } from './mail-store.js';
function escapeEntry(entry) {
  const text = (value) => el('span', '', value).innerHTML;
  return {
    ...entry,
    from: text(entry.from),
    to: text(entry.to),
    time: text(entry.time),
    initials: text(entry.initials),
    subject: text(entry.subject || t('(No subject)', '(Sin asunto)', '(بلا عنوان)')),
    preview: text(entry.preview),
    labels: entry.labels.filter((name) => labels.includes(name)),
    color: /^[a-z]+$/.test(entry.color) ? entry.color : 'secondary',
    attachments: entry.files?.length || entry.attachments
  };
}
export function initializeInbox() {
  const key = param('folder');
  const folder = [...folders, ...labels].includes(key) ? key : 'inbox';
  const emailItems = document.getElementById('emailItems');
  const master = document.getElementById('selectAll');
  const actions = [...document.querySelectorAll('.email-toolbar button')];
  const unread = el('input', 'form-check-input me-2');
  unread.type = 'checkbox';
  const filter = el('label', 'p-2');
  filter.append(unread, t('Unread only', 'Solo sin leer', 'غير المقروءة فقط'));
  unread.onchange = () => render();
  const undo = el('button', 'btn btn-sm btn-outline-primary', t('Undo', 'Deshacer', 'تراجع'));
  undo.type = 'button';
  undo.hidden = true;
  emailItems.before(filter, undo);
  const checked = () =>
    [...emailItems.querySelectorAll('.email-checkbox:checked')].map((box) => Number(box.value));
  function status() {
    const count = checked().length;
    master.checked = count > 0 && count === emailItems.querySelectorAll('.email-checkbox').length;
    master.indeterminate = count > 0 && !master.checked;
    actions.forEach((button) => (button.disabled = !count));
  }
  function change(ids, apply) {
    const entries = mail();
    entries.filter((item) => ids.includes(item.id)).forEach(apply);
    if (!save('mail', entries)) return;
    if (apply === move && folder === 'inbox') {
      undo.hidden = false;
      undo.onclick = () => {
        undo.hidden = true;
        change(ids, (item) => {
          if (item.folder === 'archive') move(item);
        });
      };
    }
    render();
  }
  master.onchange = () => {
    emailItems.querySelectorAll('.email-checkbox').forEach((box) => (box.checked = master.checked));
    status();
  };
  emailItems.onchange = status;
  const move = (message) => {
    if (message.folder === 'drafts') message.unsent = true;
    if (['trash', 'archive'].includes(message.folder)) {
      message.folder = message.previous || 'inbox';
    } else {
      message.previous = message.folder;
      message.folder = 'archive';
    }
  };
  if (['trash', 'archive'].includes(folder)) {
    actions[0].querySelector('i').className = 'fas fa-undo';
    actions[0].setAttribute('aria-label', t('Restore', 'Restaurar', 'استعادة'));
    actions[0].title = actions[0].getAttribute('aria-label');
  }
  actions[1].hidden = folder === 'trash';
  const handlers = [
    move,
    (message) => {
      message.previous = message.folder;
      message.folder = 'trash';
    },
    (message) => (message.unread = false),
    (message) => (message.unread = true),
    (message) => (message.starred = !message.starred)
  ];
  actions.forEach((button, index) => (button.onclick = () => change(checked(), handlers[index])));
  emailItems.onclick = (event) => {
    const row = event.target.closest('.email-item');
    if (!row || event.target.closest('.email-checkbox')) return;
    const id = Number(row.dataset.emailId);
    if (event.target.closest('.star-toggle')) {
      change([id], handlers[4]);
      return;
    }
    const entry = mail().find((item) => item.id === id);
    if (entry.folder === 'drafts')
      location.href = entry.reply ? `details.html?id=${entry.reply}` : `compose.html?id=${id}`;
    else location.href = `details.html?id=${id}`;
  };
  emailItems.onkeydown = (event) => {
    if (event.key === 'Enter' && event.target.matches('.email-item')) event.target.click();
  };
  function render() {
    const emails = mail().filter(
      (item) => selected(item, folder) && (!unread.checked || item.unread)
    );
    sidebar(folder);
    master.disabled = !emails.length;
    if (!emails.length) {
      emailItems.replaceChildren(
        el('p', 'text-center text-muted py-5', t('No emails', 'Sin correos', 'لا رسائل'))
      );
      status();
      return;
    }
    rows(emails);
    status();
    emailItems.querySelectorAll('.star-toggle').forEach((btn, i) => {
      btn.setAttribute('aria-label', t('Star', 'Destacar', 'تمييز'));
      btn.setAttribute('aria-pressed', String(!!emails[i].starred));
    });
  }
  render();
  window.addEventListener('pageshow', render);
  function rows(emails) {
    emailItems.innerHTML = emails
      .map(escapeEntry)
      .map(
        (email) => `
            <div tabindex="0" class="email-item border-bottom p-3 hover-bg-light ${email.unread ? 'fw-bold' : ''}" data-email-id="${email.id}">
                <div class="d-flex align-items-center">
                    <div class="form-check me-3">
                        <input class="form-check-input email-checkbox" type="checkbox" value="${email.id}">
                    </div>
                    <div class="avatar bg-${email.color} text-white rounded-circle d-flex align-items-center justify-content-center me-3">
                        <span class="avatar-initial">${email.initials}</span>
                    </div>
                    <div style="min-width:0" class="flex-grow-1 min-width-0">
                        <div class="d-flex flex-wrap text-break align-items-center mb-1">
                            <h6 class="mb-0 me-2">${email.from}</h6>
                            ${email.to ? `<small class="text-muted">to ${email.to}</small>` : ''}
                            ${email.attachments ? `<i class="fa-solid fa-paperclip text-muted ms-2"></i>` : ''}
                            <div class="ms-auto text-muted small">${email.time}</div>
                        </div>
                        <div class="text-truncate">${email.subject}</div>
                        <div class="text-muted small text-truncate">${email.preview}</div>
                        ${
                          email.labels.length > 0
                            ? `
                            <div class="mt-1">
                                ${email.labels
                                  .map(
                                    (label) => `
                                    <span class="badge bg-${getLabelColor(label)} me-1">${label}</span>
                                `
                                  )
                                  .join('')}
                            </div>
                        `
                            : ''
                        }
                    </div>
                    <button class="star-toggle btn btn-link text-decoration-none ms-2 hover-text-warning" data-email-id="${email.id}">
                        <i class="fa${email.starred ? 's' : 'r'} fa-star ${email.starred ? 'text-warning' : 'text-muted'}"></i>
                    </button>
                </div>
            </div>
        `
      )
      .join('');
  }

  function getLabelColor(label) {
    const colors = {
      work: 'success',
      personal: 'primary',
      important: 'warning',
      private: 'danger'
    };
    return colors[label] || 'secondary';
  }
}
const style = document.createElement('style');
style.textContent = `
    .avatar {
        width: 40px !important;
        height: 40px !important;
        min-width: 40px !important;
        min-height: 40px !important;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }
    
    .avatar-initial {
        font-size: 0.875rem;
        font-weight: 600;
        color: white;
        line-height: 1;
    }
    
    .hover-bg-light:hover {
        background-color: #f8f9fa !important;
        cursor: pointer;
    }
    
    .hover-text-warning:hover {
        color: #ffc107 !important;
        cursor: pointer;
    }
    
    .min-width-0 {
        min-width: 0;
    }
    
    .email-item {
        transition: background-color 0.15s ease-in-out;
    }
    
    .email-checkbox {
        cursor: pointer;
    }
    
    .list-group-item-action:hover {
        background-color: #f8f9fa;
    }
    
    .list-group-item-action.active {
        background-color: #e9ecef;
        color: #212529;
        border-color: transparent;
    }
`;
document.head.appendChild(style);

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeInbox);
} else {
  initializeInbox();
}
