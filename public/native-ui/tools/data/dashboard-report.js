import { all, choice, label, money, number, peak, persist, read, record, total } from './report-tools.js';

const dataKey = 'concept.dashboard.v1';
const filterKey = 'concept.order-status.v1';
const samples = [
  ['1048', 'Marta Silva', 'Gift box', 84, 'Processing'],
  ['1047', 'Rachel Wicker', 'Studio tee', 72, 'In transit'],
  ['1046', 'Michael Reed', 'Laptop stand', 89, 'Delivered'],
  ['1045', 'Jenny Reed', 'Wireless charger', 118, 'In transit'],
  ['1044', 'Joseph Kay', 'Studio headphones', 249, 'Processing'],
  ['1043', 'Naomi Fong', 'Film camera', 109, 'Delivered'],
].map(([id, customer, product, amount, status]) => ({ id, customer, product, amount, status }));
export const title = () => label('Order fulfillment', 'Preparación de pedidos', 'تنفيذ الطلبات');
export const question = () => label('What is the total for the visible orders?', '¿Cuál es el total de los pedidos visibles?', 'كم تبلغ قيمة الطلبات الظاهرة؟');
export const matches = text => /^(?:show |summarize |total (?:for )?|what is the total for (?:the )?)?(?:visible|recent|dashboard|filtered) orders[?.!]*$/i.test(text.trim());

export function changeFilter(value) {
  return persist(filterKey, value);
}

export function report(filter) {
  const options = [['', all()], ['Processing', label('Processing', 'Procesando', 'قيد المعالجة')],
    ['In transit', label('In transit', 'En tránsito', 'قيد الشحن')],
    ['Delivered', label('Delivered', 'Entregado', 'تم التسليم')]];
  const snapshot = record(dataKey, {});
  const selected = choice(filter ?? (read(filterKey) ?? snapshot.filter), options);
  const states = record('concept.order-states.v1', {});
  const valid = row => row && /^\d{1,12}$/.test(row.id) && typeof row.product === 'string' &&
    typeof row.customer === 'string' && Number.isFinite(row.amount) && row.amount >= 0 &&
    options.some(([id]) => id && id === row.status);
  const orders = Array.isArray(snapshot.rows) && snapshot.rows.length && snapshot.rows.every(valid) ? snapshot.rows : samples;
  const items = orders.map(row => ({ ...row, status: choice(states[row.id], options) || row.status }))
    .filter(row => !selected || row.status === selected);
  const sum = total(items, 'amount');
  const largest = peak(items, 'amount');
  const status = options.find(([id]) => id === selected)[1];
  const summary = label(
    `${status} · ${items.length} orders worth ${money(sum)}. ${largest ? `#${largest.id} is the largest at ${money(largest.amount)}.` : ''}`,
    `${status} · ${items.length} pedidos por ${money(sum)}. ${largest ? `El mayor es #${largest.id} por ${money(largest.amount)}.` : ''}`,
    `${status} · عدد الطلبات ${number(items.length)} بإجمالي ${money(sum)}. ${largest ? `أكبر طلب هو #${largest.id} بقيمة ${money(largest.amount)}.` : ''}`
  );
  return {
    options, selected, summary,
    stats: [
      [label('Order value', 'Valor de pedidos', 'قيمة الطلبات'), money(sum), status],
      [label('Orders', 'Pedidos', 'الطلبات'), number(items.length), label('In this view', 'En esta vista', 'في هذا العرض')],
      [label('Average', 'Promedio', 'المتوسط'), items.length ? money(sum / items.length) : '—', label('Per order', 'Por pedido', 'لكل طلب')],
      [label('Largest order', 'Mayor pedido', 'أكبر طلب'), largest ? money(largest.amount) : '—', largest ? `#${largest.id}` : '—'],
    ],
    columns: [label('Order', 'Pedido', 'الطلب'), label('Customer', 'Cliente', 'العميل'), label('Product', 'Producto', 'المنتج'), label('Status', 'Estado', 'الحالة'), label('Amount', 'Importe', 'المبلغ')],
    rows: items.map(row => ({
      cells: [`#${row.id}`, row.customer, row.product, options.find(([id]) => id === row.status)[1], money(row.amount)],
      weight: row.amount,
    })),
  };
}
