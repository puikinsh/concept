import { Tab } from 'bootstrap';
import { confirmDialog } from '../utils/confirm-dialog.js';
import { showToast } from '../utils/toast.js';
import { dialog, el, t, read, save } from '../utils/demo.js';

const byId = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const notice = () =>
  showToast(t('Local demo only', 'Solo demostración local', 'تجربة محلية فقط'), 'info', 2000);
const done = () =>
  showToast(
    t('Saved on this device', 'Guardado en este dispositivo', 'تم الحفظ على هذا الجهاز'),
    'success',
    2000
  );
function account() {
  const circle = document.querySelector('#account .avatar-preview .rounded-circle');
  const [upload, remove, reset] = all('#account button');
  const inputs = all('#account input,#account textarea');
  const avatar = () => {
    const picture = read('account-avatar')[0];
    if (/^data:image\/(jpeg|gif|png);base64,/.test(picture)) {
      const img = el('img', 'rounded-circle w-100 h-100 object-fit-cover');
      img.alt = '';
      img.src = picture;
      circle.replaceChildren(img);
    } else
      circle.replaceChildren(
        el(
          'span',
          'h3 mb-0',
          byId('displayName')
            .value.split(' ')
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
        )
      );
  };
  const saved = read('account');
  inputs.forEach((field, index) => {
    if (typeof saved[index] === 'string') field.value = saved[index];
    field.onchange = () => {
      if (
        inputs.every((node) => node.reportValidity()) &&
        save(
          'account',
          inputs.map((node) => node.value)
        )
      ) {
        avatar();
        done();
      }
    };
  });
  avatar();
  upload.onclick = () => {
    const input = el('input', '');
    input.type = 'file';
    input.accept = 'image/jpeg,image/gif,image/png';
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      if (!input.accept.split(',').includes(file.type) || file.size > 2000000) {
        showToast('JPG, GIF, PNG · 2 MB', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (save('account-avatar', [reader.result])) avatar();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };
  remove.onclick = () => {
    if (save('account-avatar', [])) avatar();
  };
  reset.onclick = async () => {
    if (
      await confirmDialog({
        title: t('Reset local profile', 'Restablecer perfil local', 'إعادة ضبط الملف المحلي'),
        message: t(
          'Remove the profile edits and picture from this demo?',
          '¿Eliminar los cambios de perfil y la imagen?',
          'حذف التعديلات والصورة المحلية؟'
        )
      })
    ) {
      if (save('account', []) && save('account-avatar', [])) location.reload();
    }
  };
}
function securityPreview() {
  const panel = byId('security');
  const passwords = all('#security input[type=password]');
  const confirm = byId('confirmPassword');
  passwords.forEach((input) => {
    input.required = true;
    input.oninput = () => confirm.setCustomValidity('');
  });
  panel.querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    if (byId('newPassword').value !== confirm.value) {
      confirm.setCustomValidity(
        t('Passwords do not match', 'Las contraseñas no coinciden', 'كلمتا المرور غير متطابقتين')
      );
      confirm.reportValidity();
      return;
    }
    passwords.forEach((field) => (field.value = ''));
    showToast(
      t(
        'Validation passed · Demo only, no password changed',
        'Validación correcta · No se modificó la contraseña',
        'تم التحقق فقط · لم يتم تغيير كلمة المرور'
      ),
      'info'
    );
  };
  const toggle = byId('enable2FA');
  toggle.onchange = () => {
    toggle.checked = false;
    dialog(
      t('Two-factor authentication', 'Autenticación en dos pasos', 'التحقق بخطوتين')
    ).body.textContent = t(
      'Demo only. Connect an identity provider to manage two-factor authentication.',
      'Demo. Conecta un proveedor de identidad para gestionar la autenticación.',
      'عرض تجريبي. اربط مزود هوية لإدارة التحقق بخطوتين.'
    );
  };
  const [single, others] = all('#security button[type=button]');
  single.onclick = others.onclick = () => {
    single.closest('.list-group-item').remove();
    others.disabled = true;
    notice();
  };
}

export function initializeSettings() {
  const tabs = [...document.querySelectorAll('[data-bs-toggle="pill"][href]')];
  function openSection() {
    const link = tabs.find((item) => item.hash === location.hash);
    if (link) Tab.getOrCreateInstance(link).show();
  }
  window.addEventListener('hashchange', openSection);
  openSection();
  const controls = all('#general,#notifications,#email,#appearance,#advanced')
    .flatMap((section) => [...section.querySelectorAll('input[id],select[id],textarea[id]')])
    .filter(
      (node) =>
        node.type !== 'password' &&
        !['language', 'smtpUsername'].includes(node.id) &&
        node.name !== 'theme'
    );
  const value = (node) => (node.type === 'checkbox' ? node.checked : node.value);
  const buttons = all('.color-scheme-btn');
  function preview() {
    document.documentElement.style.fontSize = `${byId('fontSize').value}px`;
    const container = document.querySelector('.dashboard-content .container-fluid');
    if (container)
      container.style.maxWidth = byId('contentWidth').value === 'boxed' ? '1140px' : '';
    const side = document.querySelector('.nav-left-sidebar');
    if (side) {
      side.style.position = byId('sidebarLayout').value === 'scrollable' ? 'absolute' : '';
      side
        .querySelectorAll('.nav-link')
        .forEach(
          (node) =>
            (node.style.paddingBlock = byId('sidebarLayout').value === 'compact' ? '0.35rem' : '')
        );
    }
  }
  function restore(data) {
    for (const field of controls) {
      const next = data[field.id];
      if (typeof next !== typeof value(field)) continue;
      if (field.type === 'checkbox') field.checked = next;
      else if (!field.options || [...field.options].some((option) => option.value === next))
        field.value = next;
    }
    preview();
  }
  function persist(section) {
    const next = read('settings')[0] || {};
    for (const field of controls)
      if (!section || section.contains(field)) next[field.id] = value(field);
    return save('settings', [next]);
  }
  restore(read('settings')[0] || {});
  for (const node of all('#fontSize,#contentWidth,#sidebarLayout')) node.oninput = preview;
  function color(button) {
    buttons.forEach((item) => {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    const submit = document.querySelector('#appearance button[type=submit]');
    submit.className = `btn btn-${button.dataset.color}`;
  }
  for (const button of buttons) {
    button.onclick = () => {
      color(button);
      save('accent', [button.dataset.color]);
    };
    if (read('accent')[0] === button.dataset.color) color(button);
  }
  document.querySelector('#general button[type=button]').onclick = (event) => {
    event.target.closest('form').reset();
    byId('language').dispatchEvent(new Event('change'));
  };
  for (const form of all('.tab-pane:not(#security) form')) {
    form.onsubmit = (event) => {
      event.preventDefault();
      if (persist(form)) {
        byId('smtpPassword').value = '';
        done();
      }
    };
  }
  byId('desktopNotifications').onchange = notice;
  document.querySelector('[data-send-email]').onclick = () => {
    const { body } = dialog(
      t('Email preview · Nothing sent', 'Vista previa · Sin enviar', 'معاينة دون إرسال')
    );
    body.append(
      el('strong', '', byId('fromName').value),
      el('p', '', byId('fromEmail').value),
      el('p', '', byId('siteName').value)
    );
  };
  account();
  securityPreview();
  for (const [index, button] of all('[data-connect]').entries()) {
    const draw = () => {
      const active = !!read(`link.${index}`)[0];
      button.textContent = active
        ? t('Disconnect', 'Desconectar', 'قطع الاتصال')
        : t('Connect', 'Conectar', 'اتصال');
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('btn-success', active);
      button.classList.toggle('btn-outline-primary', !active);
    };
    draw();
    button.onclick = () => {
      if (save(`link.${index}`, [!read(`link.${index}`)[0]])) {
        draw();
        notice();
      }
    };
  }
  const advanced = byId('advanced');
  advanced.onchange = () => persist(advanced);
  for (const [index, button] of all('[data-clear-cache]').entries()) {
    button.onclick = async () => {
      const prefixes = ['concept-app-', 'concept-view-'];
      try {
        const names = window.caches ? await window.caches.keys() : [];
        const keys = names.filter((name) =>
          prefixes.some((prefix, i) => (i === index || index === 2) && name.startsWith(prefix))
        );
        await Promise.all(keys.map((key) => window.caches.delete(key)));
        showToast(
          `${t(
            'Demo cache entries removed',
            'Cachés de demo eliminadas',
            'تم حذف ذاكرة العرض'
          )} · ${keys.length}`,
          'info'
        );
      } catch {
        showToast(t('Cache unavailable', 'Caché no disponible', 'الذاكرة غير متاحة'), 'warning');
      }
    };
  }
  const [backup, download, upload, reset, clear] = all('#advanced button:not([data-clear-cache])');
  backup.onclick = download.onclick = () => {
    const settings = Object.fromEntries(controls.map((node) => [node.id, value(node)]));
    const link = el('a', '');
    link.download = 'concept-settings.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ settings }, null, 2)], { type: 'application/json' })
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  upload.onclick = () => {
    const input = el('input', '');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 500000) throw new Error('size');
        const { settings } = JSON.parse(await file.text());
        if (!settings || !controls.some((node) => Object.hasOwn(settings, node.id)))
          throw new Error('invalid');
        restore(settings);
        if (persist()) done();
      } catch {
        showToast(t('Invalid settings file', 'Archivo no válido', 'ملف غير صالح'), 'warning');
      }
    };
    input.click();
  };
  for (const button of [clear, reset]) {
    button.onclick = async () => {
      const allData = button === clear;
      const message = allData
        ? t(
            'Delete Concept demo data on this device, including messages and products?',
            '¿Eliminar los datos locales de Concept, incluidos mensajes y productos?',
            'حذف بيانات العرض المحلية بما فيها الرسائل والمنتجات؟'
          )
        : t(
            'Reset local settings?',
            '¿Restablecer las preferencias locales?',
            'إعادة ضبط الإعدادات المحلية؟'
          );
      if (!(await confirmDialog({ title: t('Local demo', 'Demo local', 'تجربة محلية'), message })))
        return;
      if (allData) {
        for (const key of Object.keys(localStorage))
          if (key.startsWith('concept.demo.')) localStorage.removeItem(key);
      } else {
        save('settings', []);
        save('accent', []);
      }
      location.reload();
    };
  }
  // The sample resets on reload and never authenticates a request.
  const demoKey = document.getElementById('apiKey');
  const copyDemoKey = document.getElementById('copyDemoKey');
  const generateDemoKey = document.getElementById('generateDemoKey');
  const status = document.getElementById('demoKeyStatus');
  if (demoKey && copyDemoKey && generateDemoKey && status) {
    let sequence = 0;
    copyDemoKey.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(demoKey.value);
        status.textContent = 'Demo key copied.';
      } catch {
        demoKey.focus();
        demoKey.select();
        status.textContent = 'Copy the selected demo key manually.';
      }
    });

    generateDemoKey.addEventListener('click', async () => {
      const confirmed = await confirmDialog({
        title: 'Replace demo key?',
        message: 'Generate a new sample for this page? Reloading restores the original sample.',
        confirmText: 'Generate demo key'
      });
      if (confirmed) {
        sequence += 1;
        demoKey.value = `concept-demo-${sequence}`;
        status.textContent = 'New demo key generated.';
      }
    });
  }
}
initializeSettings();
