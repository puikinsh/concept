import { t, el, dialog, read, save } from '../utils/demo.js';

const text = (node) => node.textContent.replace(/\s+/g, ' ').trim();
const cellText = (node) =>
  text(node) ||
  Array.from(
    node.querySelectorAll('i.fab'),
    (icon) => icon.className.match(/fa-([\w-]+)/)?.[1]
  ).join(', ');

async function values(card, row) {
  const table = card.querySelector('table');
  if (table) {
    const headings = Array.from(table.tHead.rows[0].cells, text);
    const rows = [...table.tBodies[0].rows].filter(
      (item) => !item.querySelector('[data-report]:is(a)')
    );
    if (rows[0].querySelector('button')) headings.pop();
    const cells = (item) => Array.from(item.cells, cellText).slice(0, headings.length);
    if (row) return headings.map((heading, i) => [heading, cells(row)[i]]);
    return [headings, ...rows.map(cells)];
  }
  const list = card.querySelectorAll('.list-group-item');
  if (list.length)
    return [
      [t('Source', 'Fuente', 'المصدر'), t('Sales', 'Ventas', 'المبيعات')],
      ...Array.from(list, (item) => [text(item.firstElementChild), text(item.lastElementChild)])
    ];
  const { Chart } = await import('chart.js');
  const history = Chart.getChart(card.querySelector('canvas'))?.data.datasets[0].data || [];
  return [
    [t('Value', 'Valor', 'القيمة'), t('Change', 'Cambio', 'التغيير')],
    [text(card.querySelector('.metric-value')), text(card.querySelector('.metric-label'))],
    [t('Period', 'Período', 'الفترة'), t('Trend index', 'Índice de tendencia', 'مؤشر الاتجاه')],
    ...history.map((point, i) => [i + 1, point])
  ];
}
for (const trigger of document.querySelectorAll('[data-report]')) {
  trigger.onclick = async (event) => {
    event.preventDefault();
    const card = trigger.closest('.card');
    const row = trigger.matches('button') ? trigger.closest('tr') : null;
    const title = text(row?.querySelector('h6') || card.querySelector('.card-title,.card-header'));
    const [head, ...rows] = await values(card, row);
    const { body, footer } = dialog(title);
    const search = el('input', 'form-control mb-3');
    search.type = 'search';
    search.placeholder = t('Filter report', 'Filtrar informe', 'تصفية التقرير');
    search.setAttribute('aria-label', search.placeholder);
    const table = el('table', 'table table-sm');
    const region = el('div', 'table-responsive');
    region.append(table);
    body.append(search, region);
    const download = el('button', 'btn btn-primary', t('Export CSV', 'Exportar CSV', 'تصدير CSV'));
    footer.append(download);
    function render() {
      const visible = rows.filter((cells) =>
        cells.join(' ').toLowerCase().includes(search.value.trim().toLowerCase())
      );
      table.replaceChildren();
      for (const [index, cells] of [head, ...visible].entries()) {
        const tr = table.insertRow();
        for (const value of cells) tr.append(el(index ? 'td' : 'th', '', value));
      }
      download.disabled = !visible.length;
      download.onclick = () => {
        const content = [head, ...visible]
          .map((cells) =>
            cells
              .map(
                (value) =>
                  `"${String(value)
                    .replace(/^[=+\-@]/, "'$&")
                    .replace(/"/g, '""')}"`
              )
              .join(',')
          )
          .join('\r\n');
        const link = el('a', '');
        link.download = 'report.csv';
        link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      };
    }
    search.oninput = render;
    render();
  };
}

function productRow(button) {
  const row = button.closest('tr');
  const id = `inventory.${text(row.cells[0])}`;
  const data = read(id);
  function apply(fields) {
    fields.forEach(
      (value, i) =>
        (row.cells[i + 1].textContent = i === 2 ? `$${Number(value).toFixed(2)}` : value)
    );
    const badge = row.cells[5].querySelector('.badge');
    badge.className = `badge ${+fields[3] ? 'bg-success' : 'bg-danger'}`;
    badge.textContent = +fields[3]
      ? t('In Stock', 'En stock', 'متوفر')
      : t('Out of Stock', 'Agotado', 'غير متوفر');
  }
  if (data[0] === 'deleted' && data.length === 1) {
    row.remove();
    return;
  }
  if (data.length === 4) apply(data);
  button.onclick = () => {
    const headings = row.closest('table').tHead.rows[0];
    const { body, footer, close } = dialog(text(button));
    const form = el('form', '');
    body.append(form);
    const fields = [1, 2, 3, 4].map((i) => {
      const label = el('label', 'form-label d-block', text(headings.cells[i]));
      const input = el('input', 'form-control');
      input.type = i > 2 ? 'number' : 'text';
      input.min = 0;
      input.step = i === 3 ? '0.01' : '1';
      input.required = true;
      input.value = i === 3 ? text(row.cells[i]).replace(/[$,]/g, '') : text(row.cells[i]);
      label.append(input);
      form.append(label);
      return input;
    });
    const submit = el('button', 'btn btn-primary', t('Save', 'Guardar', 'حفظ'));
    footer.append(submit);
    submit.onclick = () => form.requestSubmit();
    form.onsubmit = (event) => {
      event.preventDefault();
      const record = fields.map((input) => input.value);
      if (save(id, record)) {
        apply(record);
        close();
      }
    };
  };
  const remove = button.nextElementSibling;
  remove.onclick = () => {
    const { body, footer, close } = dialog(text(remove));
    body.textContent = `${text(row.cells[1])}?`;
    const cancel = el('button', 'btn btn-outline-secondary', t('Cancel', 'Cancelar', 'إلغاء'));
    cancel.onclick = close;
    const confirm = el('button', 'btn btn-danger', text(remove));
    footer.append(cancel, confirm);
    confirm.onclick = () => {
      if (save(id, ['deleted'])) {
        row.remove();
        close();
      }
    };
  };
}
document.querySelectorAll('[data-edit-item]').forEach(productRow);
const follow = document.querySelector('button .fa-user-plus')?.closest('button');
if (follow) {
  const message = follow.previousElementSibling;
  message.onclick = () => {
    window.location.href = '../email/compose.html';
  };
  const label = follow.lastChild;
  const original = label.textContent;
  function update() {
    const enabled = read('following')[0] === true;
    follow.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? t('Following', 'Siguiendo', 'متابَع') : original;
  }
  follow.onclick = () => {
    if (save('following', [read('following')[0] !== true])) update();
  };
  update();
}
