import { Modal } from 'bootstrap';
import { showToast } from './toast.js';
export const t = (en, es, ar) => ({ es, ar })[document.documentElement.lang] || en;
export function read(key, fallback = []) {
  try {
    const data = JSON.parse(localStorage.getItem(`concept.demo.${key}`));
    return Array.isArray(data) ? data : fallback;
  } catch {
    return fallback;
  }
}
export function save(key, data) {
  try {
    localStorage.setItem(`concept.demo.${key}`, JSON.stringify(data));
    return true;
  } catch {
    showToast(
      t(
        'Local storage unavailable or full',
        'Almacenamiento local lleno o no disponible',
        'التخزين المحلي ممتلئ أو غير متاح'
      ),
      'warning'
    );
    return false;
  }
}
export function el(tag, classes, text) {
  const node = document.createElement(tag);
  node.className = classes;
  if (text != null) node.textContent = text;
  return node;
}
export function dialog(title) {
  const root = el('div', 'modal fade');
  root.tabIndex = -1;
  root.setAttribute('aria-label', title);
  root.innerHTML =
    '<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><div class="modal-content"><div class="modal-header"><h5 class="modal-title text-break"></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"></div><div class="modal-footer"></div></div></div>';
  root.querySelector('.modal-title').textContent = title;
  root.querySelector('.btn-close').setAttribute('aria-label', t('Close', 'Cerrar', 'إغلاق'));
  document.body.append(root);
  const modal = new Modal(root);
  const trigger = document.activeElement;
  root.addEventListener(
    'hidden.bs.modal',
    () => {
      modal.dispose();
      root.remove();
      trigger?.focus();
    },
    { once: true }
  );
  modal.show();
  return {
    body: root.querySelector('.modal-body'),
    footer: root.querySelector('.modal-footer'),
    close: () => modal.hide()
  };
}
export function paginate(nodes, list, size) {
  const update = (index) => {
    const pages = Math.ceil(nodes.length / size);
    nodes.forEach((node, i) => (node.hidden = Math.floor(i / size) !== index));
    list.replaceChildren();
    list.classList.add('flex-wrap');
    function button(text, page, disabled = false, current = false) {
      const li = el('li', `page-item${current ? ' active' : ''}`);
      const control = el('button', 'page-link', text);
      control.type = 'button';
      control.disabled = disabled;
      if (current) control.setAttribute('aria-current', 'page');
      control.onclick = () => {
        update(page);
        nodes[page * size]?.scrollIntoView({ block: 'start' });
        list.querySelector('[aria-current]')?.focus({ preventScroll: true });
      };
      li.append(control);
      list.append(li);
    }
    if (!pages) {
      list.textContent = t('No matches', 'Sin resultados', 'لا نتائج');
      return;
    }
    if (pages === 1) return;
    button('‹', index - 1, index === 0);
    for (let p = 0; p < pages; p++) button(String(p + 1), p, false, p === index);
    button('›', index + 1, index === pages - 1);
  };
  update(0);
}
