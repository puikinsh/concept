// Header menus share read markers and display preferences between pages.
// Keep an in-memory fallback for browsers that restrict Web Storage.
const local = new Map();
const prefix = 'concept-desk-';
const preferences = window.legacyPreferences;
const modeKey = `${prefix}theme`;

export function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return local.get(key);
  }
}

export function store(key, value) {
  local.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // The controls remain usable in this tab.
  }
}

function syncAppearance() {
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const toggle = document.querySelector('[data-native-theme]');
  const languages = document.querySelectorAll('[data-native-language], #language');
  const radios = document.querySelectorAll('#appearance input[name="theme"]');
  const colors = {
    primary: '#5246D6',
    success: '#087C71',
    danger: '#B52338',
    warning: '#D47706',
    info: '#1477AF',
    dark: '#243043'
  };
  const presets = document.querySelectorAll('#appearance .color-scheme-btn');
  function apply() {
    const saved = preferences?.mode ?? read(modeKey);
    const dark = saved === 'dark' || (saved !== 'light' && system.matches);
    if (!preferences) root.dataset.bsTheme = dark ? 'dark' : 'light';
    toggle.textContent = dark ? 'Use light mode' : 'Use dark mode';
    let brand;
    try {
      brand = JSON.parse(read(`${prefix}appearance-v1`));
    } catch {
      /* Discard malformed settings. */
    }
    if (/^#[\da-f]{6}$/i.test(brand?.accent)) {
      const [r, g, b] = brand.accent
        .slice(1)
        .match(/../g)
        .map((pair) => parseInt(pair, 16) / 255)
        .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
      const light = r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179;
      root.style.setProperty('--desk-ink', light ? '#000' : '#fff');
      root.style.setProperty('--desk-accent', brand.accent);
      root.dataset.accent = brand.accent;
    } else {
      root.style.removeProperty('--desk-accent');
      root.style.removeProperty('--desk-ink');
      delete root.dataset.accent;
    }
    const lang = preferences?.lang ?? read(`${prefix}language`);
    languages.forEach((input) => {
      input.value = ['es', 'ar'].includes(lang) ? lang : 'en';
    });
    radios.forEach((radio) => {
      radio.checked = radio.value === (saved && saved !== 'system' ? saved : 'auto');
    });
    presets.forEach((button) => {
      const current =
        colors[button.dataset.color] === (root.dataset.accent || colors.primary).toUpperCase();
      button.classList.toggle('active', current);
      button.setAttribute('aria-pressed', String(current));
    });
  }
  radios.forEach((radio) =>
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      if (preferences) return preferences.setMode(radio.value === 'auto' ? 'system' : radio.value);
      if (radio.value === 'auto') {
        local.delete(modeKey);
        try {
          localStorage.removeItem(modeKey);
        } catch {
          /* Memory only. */
        }
      } else store(modeKey, radio.value);
      apply();
    })
  );
  presets.forEach((button) =>
    button.addEventListener('click', () => {
      const key = `${prefix}appearance-v1`;
      let previous;
      try {
        previous = JSON.parse(read(key));
      } catch {
        /* Discard malformed settings. */
      }
      const next = {
        sidebar: 'ink',
        density: 'regular',
        font: 'inter',
        ...previous,
        accent: colors[button.dataset.color]
      };
      store(key, JSON.stringify(next));
      apply();
    })
  );
  toggle.addEventListener('click', () => {
    const next = root.dataset.bsTheme === 'dark' ? 'light' : 'dark';
    if (preferences) return preferences.setMode(next);
    store(modeKey, next);
    apply();
  });
  languages.forEach((language) =>
    language.addEventListener('change', () => {
      if (preferences) return preferences.setLanguage(language.value);
      store(`${prefix}language`, language.value);
      try {
        sessionStorage.removeItem(`${prefix}preview-language`);
      } catch {
        /* Preview language is optional. */
      }
      apply();
    })
  );
  window.addEventListener('legacychange', apply);
  system.addEventListener('change', apply);
  window.addEventListener('pageshow', apply);
  window.addEventListener('storage', apply);
  apply();
}

function initFeed(menu) {
  const trigger = menu.previousElementSibling;
  const label = trigger.getAttribute('aria-label');
  const links = [...menu.querySelectorAll('[data-read-id]')];
  const markAll = menu.querySelector('[data-read-all]');
  const counter = trigger.querySelector('[data-count]');
  const unread = menu.querySelector('[data-unread]');
  const isMail = menu.dataset.feed === 'mail';
  const base = prefix + (isMail ? 'mail-v1:read:' : 'notification-v1:');
  const key = (link) => base + link.dataset.readId;
  function refresh() {
    let count = 0;
    for (const link of links) {
      const wasRead = read(key(link)) === 'true';
      link.classList.toggle('is-unread', !wasRead);
      if (!wasRead) count++;
    }
    trigger.setAttribute('aria-label', `${label}, ${count} unread`);
    counter.textContent = count;
    counter.hidden = !count;
    unread.textContent = count ? `${count} new` : 'All read';
    markAll.disabled = !count;
  }
  for (const link of links) {
    link.addEventListener('click', () => {
      store(key(link), 'true');
      refresh();
    });
  }
  markAll.addEventListener('click', () => {
    for (const link of links) store(key(link), 'true');
    refresh();
    trigger.focus();
  });
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
}

window.dashboardRecords = async (query) => {
  const { records } = await import('./pages/search-records.js');
  return records(query);
};

window.dashboardMessageHref = ({ kind, threadId, messageId }) => {
  if (kind === 'mail') return `pages/email/details.html?id=${encodeURIComponent(messageId)}`;
  if (kind === 'chat')
    return `pages/chat.html?${new URLSearchParams({ thread: threadId, message: messageId })}`;
  return null;
};

// Index only real internal pages, including nested menus and dashboard tools.
function attachSearch(input, panel) {
  const pages = new Map();
  for (const link of document.querySelectorAll(
    '.nav-left-sidebar a[href], .dashboard-header .app-item, .nav-user a[href], [data-page-tools] a'
  )) {
    if (
      !link.pathname.endsWith('.html') ||
      link.origin !== location.origin ||
      link.getAttribute('href').startsWith('#') ||
      link.hasAttribute('data-native-logout')
    )
      continue;
    const label = link.textContent.trim().replace(/\s+/g, ' ');
    if (label && !pages.has(link.href)) pages.set(link.href, link);
  }
  function showResults() {
    const term = input.value.toLowerCase().trim();
    panel.replaceChildren();
    for (const [href, source] of pages) {
      const label = source.textContent.trim().replace(/\s+/g, ' ');
      if (!label.toLowerCase().includes(term)) continue;
      const link = document.createElement('a');
      link.textContent = label;
      link.href = href;
      link.className = 'list-group-item list-group-item-action';
      panel.append(link);
      if (panel.childElementCount === 7) break;
    }
    if (!panel.childElementCount) {
      const empty = document.createElement('p');
      empty.className = 'p-3 text-muted mb-0';
      empty.textContent = 'No matching pages';
      empty.setAttribute('role', 'status');
      panel.append(empty);
    }
    const flows = window.dashboardFlows;
    if (flows) {
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'list-group-item list-group-item-action text-primary';
      open.dataset.searchRecords = '';
      open.textContent =
        { es: 'Buscar registros y favoritos', ar: 'البحث في السجلات والمفضلة' }[
          document.documentElement.lang
        ] || 'Search records and pins';
      open.addEventListener('click', () => {
        const query = input.value.trim();
        panel.hidden = true;
        if (modal) {
          modal.addEventListener('hidden.bs.modal', () => flows.open(query), { once: true });
          window.bootstrap.Modal.getOrCreateInstance(modal).hide();
        } else {
          flows.open(query);
        }
      });
      if (term) panel.append(open);
      else panel.prepend(open);
      if (term) {
        window
          .dashboardRecords(term)
          .then((rows) => {
            if (!panel.contains(open)) return;
            for (const record of rows.slice(0, 3)) {
              const link = document.createElement('a');
              link.href = new URL(record.href, flows.home).href;
              link.className = 'list-group-item list-group-item-action text-break';
              link.textContent = `${record.group} · ${record.title}`;
              link.dataset.searchRecord = '';
              panel.querySelector('[role=status]')?.remove();
              open.before(link);
            }
          })
          .catch(() => {
            /* Keep the native page matches available offline. */
          });
      }
    }
    panel.hidden = false;
  }
  function openFirst() {
    if (panel.hidden) showResults();
    panel.querySelector('a,button')?.click();
  }
  input.addEventListener('focus', showResults);
  input.addEventListener('input', showResults);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      openFirst();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (panel.hidden) showResults();
      panel.querySelector('a,button')?.focus();
    }
  });
  panel.parentElement.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (panel.contains(document.activeElement)) input.focus();
      panel.hidden = true;
    }
  });
  const box = panel.parentElement;
  const modal = input.closest('.modal');
  if (modal) modal.addEventListener('shown.bs.modal', () => input.focus());
  box.addEventListener('focusout', (event) => {
    if (!box.contains(event.relatedTarget)) panel.hidden = true;
  });
  document.addEventListener('click', (event) => {
    if (!box.contains(event.target)) panel.hidden = true;
  });
}

export function initHeader() {
  const header = document.querySelector('.dashboard-header');
  if (!header) return;
  syncAppearance();
  header.querySelectorAll('[data-feed]').forEach(initFeed);
  document.querySelectorAll('[data-page-search]').forEach((input) => {
    attachSearch(input, document.getElementById(input.getAttribute('aria-controls')));
  });
  header.querySelector('[data-native-logout]').addEventListener('click', () => {
    for (const name of ['localStorage', 'sessionStorage']) {
      try {
        window[name].removeItem(`${prefix}demo-session-v1`);
      } catch {
        /* No persistent session in restricted mode. */
      }
    }
  });
}
