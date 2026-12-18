import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import { confirmDialog } from '../utils/confirm-dialog.js';
import { t } from '../utils/demo.js';
import { attachments, draft, mail, param, sidebar, store } from './mail-store.js';
export function initializeCompose() {
  const editor = new Quill('#emailEditor', {
    theme: 'snow',
    placeholder: 'Write your message here...',
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline', 'strike'],
        ['blockquote', 'code-block'],
        [{ header: 1 }, { header: 2 }],
        [{ list: 'ordered' }, { list: 'bullet' }],
        [{ script: 'sub' }, { script: 'super' }],
        [{ indent: '-1' }, { indent: '+1' }],
        [{ direction: 'rtl' }],
        [{ size: ['small', false, 'large', 'huge'] }],
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        [{ color: [] }, { background: [] }],
        [{ font: [] }],
        [{ align: [] }],
        ['clean'],
        ['link']
      ]
    }
  });

  const form = document.getElementById('composeForm');
  const get = (id) => document.getElementById(id);
  const source = mail().find((item) => item.id === Number(param('forward')));
  const current = mail().find(
    (item) => item.folder === 'drafts' && item.id === Number(param('id'))
  );
  const message =
    current ||
    draft(
      source
        ? { subject: `Fwd: ${source.subject}`, preview: source.preview, files: source.files || [] }
        : {}
    );
  const fields = { to: 'toEmail', cc: 'ccEmail', bcc: 'bccEmail', subject: 'emailSubject' };
  for (const [key, id] of Object.entries(fields)) {
    get(id).value = message[key] || '';
    if (['cc', 'bcc'].includes(key)) {
      get(id).type = 'email';
      get(id).multiple = true;
    }
  }
  get('toEmail').required = get('emailSubject').required = true;
  if (message.ops) editor.setContents(message.ops);
  else editor.setText(message.preview);
  sidebar('drafts');
  function persist(folder = 'drafts') {
    for (const [key, id] of Object.entries(fields)) message[key] = get(id).value.trim();
    message.preview = editor.getText().trim();
    message.ops = editor.getContents().ops;
    message.folder = folder;
    message.time = new Date().toLocaleString();
    const result = store(message);
    if (result && folder === 'drafts' && param('id') !== String(message.id)) {
      history.replaceState(history.state, '', `?id=${message.id}`);
    }
    if (result) sidebar(folder);
    return result;
  }
  form.oninput = (event) => {
    if (event.target.matches('input.form-control')) persist();
  };
  editor.on('text-change', () => persist());
  const file = get('fileAttachment'),
    area = form.querySelector('.attachment-area');
  area.querySelector('.small').textContent = t(
    'Local files · 500 KB max',
    'Archivos locales · máximo 500 KB',
    'ملفات محلية · 500 كيلوبايت كحد أقصى'
  );
  const add = attachments(message, area, () => persist());
  file.onchange = () => add(file.files);
  area.ondragover = (event) => {
    event.preventDefault();
    area.classList.add('drag-over');
  };
  area.ondragleave = () => area.classList.remove('drag-over');
  area.ondrop = (event) => {
    event.preventDefault();
    area.classList.remove('drag-over');
    add(event.dataTransfer.files);
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (persist('sent')) location.href = 'inbox.html?folder=sent';
  };
  form.querySelector('button:has(.fa-save)').onclick = () => {
    if (persist()) location.href = 'inbox.html?folder=drafts';
  };
  form.querySelector('button:has(.fa-trash)').onclick = async () => {
    if (
      (await confirmDialog({
        title: t('Discard', 'Descartar', 'تجاهل'),
        message: t('Delete this draft?', '¿Eliminar el borrador?', 'حذف المسودة؟'),
        confirmText: t('Delete', 'Eliminar', 'حذف')
      })) &&
      store({ ...message, deleted: true })
    )
      location.href = 'inbox.html';
  };
}
const style = document.createElement('style');
style.textContent = `
    .attachment-area.drag-over {
        background-color: #e9ecef;
        border-color: #5969ff;
        border-style: dashed;
    }
    
    .attachment-area.drag-over * {
        pointer-events: none;
    }
    
    #emailEditor {
        min-height: 300px;
    }
    
    .ql-toolbar {
        border-top-left-radius: 0.375rem;
        border-top-right-radius: 0.375rem;
    }
    
    .ql-container {
        border-bottom-left-radius: 0.375rem;
        border-bottom-right-radius: 0.375rem;
    }
`;
document.head.appendChild(style);

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCompose);
} else {
  initializeCompose();
}
