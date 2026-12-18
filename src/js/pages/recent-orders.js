export function initOrders() {
  const panel = document.getElementById('recent-orders');
  if (!panel) return;

  const filter = panel.querySelector('select');
  const search = panel.querySelector('input');
  const summary = panel.querySelector('[data-order-count]');
  const dialog = panel.querySelector('dialog');
  const status = dialog.querySelector('select');
  const rows = [...panel.querySelectorAll('tbody tr')];
  const states = [...status.options].map((option) => option.value);
  const warning = panel.querySelector('[role="alert"]');
  const key = 'concept.order-states.v1';
  const filterKey = 'concept.order-status.v1';
  const defaults = rows.map((row) => row.querySelector('.order-state').dataset.default);
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

  function setStatus(row, value) {
    row.dataset.status = value;
    row.querySelector('.order-state').textContent = value;
  }

  function render() {
    const term = search.value.toLowerCase().trim();
    let count = 0;
    let total = 0;
    for (const row of rows) {
      const match = !filter.value || filter.value === row.dataset.status;
      const fields = [
        row.dataset.order,
        `#${row.dataset.order}`,
        row.cells[1].textContent,
        row.cells[2].textContent
      ];
      row.hidden = !match || !fields.some((field) => field.toLowerCase().includes(term));
      if (!row.hidden) {
        count++;
        total += Number(row.cells[4].textContent.slice(1));
      }
    }
    const { lang } = document.documentElement;
    const label =
      lang === 'ar'
        ? 'طلبات'
        : lang === 'es'
          ? count === 1
            ? 'pedido'
            : 'pedidos'
          : count === 1
            ? 'order'
            : 'orders';
    summary.textContent = count
      ? [`${count} ${label}`, dollars.format(total)].join(' · ')
      : 'No orders match your filters.';
  }

  // Only persist the fixed demo orders and the chosen status. Free-text searches stay in this tab.
  function publish() {
    const snapshot = rows.map((row) => ({
      id: row.dataset.order,
      product: row.cells[1].textContent.trim(),
      customer: row.cells[2].textContent.trim(),
      amount: Number(row.cells[4].textContent.slice(1)),
      status: row.dataset.status
    }));
    try {
      localStorage.setItem(filterKey, filter.value);
      localStorage.setItem(
        'concept.dashboard.v1',
        JSON.stringify({ filter: filter.value, rows: snapshot })
      );
    } catch {
      warning.hidden = false;
    }
  }

  function restore() {
    try {
      const current = localStorage.getItem(filterKey);
      filter.value = states.includes(current) ? current : '';
      const saved = JSON.parse(localStorage.getItem(key));
      rows.forEach((row, i) => {
        const value = saved?.[row.dataset.order];
        setStatus(row, states.includes(value) ? value : defaults[i]);
      });
    } catch {
      warning.hidden = false;
      rows.forEach((row, i) => setStatus(row, defaults[i]));
    }
    render();
  }

  for (const row of rows) {
    row.querySelector('button').addEventListener('click', () => {
      dialog.dataset.order = row.dataset.order;
      const { lang } = document.documentElement;
      const title =
        lang === 'ar' ? 'تحديث الطلب' : lang === 'es' ? 'Actualizar pedido' : 'Update order';
      dialog.querySelector('h2').textContent = `${title} #${row.dataset.order}`;
      dialog.querySelector('[data-order-details]').textContent = [
        row.cells[1].textContent,
        row.cells[2].textContent,
        row.cells[4].textContent
      ].join(' · ');
      status.value = row.dataset.status;
      dialog.returnValue = '';
      dialog.showModal();
    });
  }

  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'save') return;
    const row = rows.find((candidate) => candidate.dataset.order === dialog.dataset.order);
    setStatus(row, status.value);
    try {
      const data = Object.fromEntries(
        rows.map((item) => [item.dataset.order, item.dataset.status])
      );
      localStorage.setItem(key, JSON.stringify(data));
      warning.hidden = true;
    } catch {
      warning.hidden = false;
    }
    publish();
    render();
    if (row.hidden) filter.focus();
  });

  search.addEventListener('input', render);
  window.addEventListener('legacychange', render);
  filter.addEventListener('change', () => {
    publish();
    render();
  });
  panel.querySelector('[data-clear-orders]').addEventListener('click', () => {
    search.value = '';
    filter.value = '';
    publish();
    render();
    search.focus();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restore();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === filterKey || event.key === null) restore();
  });
  restore();
  publish();

  const requested = new URLSearchParams(location.search).get('order');
  const matched = rows.find((row) => row.dataset.order === requested);
  if (matched) {
    // A direct link overrides the view only. Keep the saved status filter.
    filter.value = '';
    search.value = `#${requested}`;
    render();
    matched.tabIndex = -1;
    matched.classList.add('table-active');
    requestAnimationFrame(() => {
      matched.focus({ preventScroll: true });
      matched.scrollIntoView({ block: 'center' });
    });
    panel.addEventListener('input', () => matched.classList.remove('table-active'), { once: true });
  }
}
