import { Modal, Tooltip } from 'bootstrap';
import { showToast } from '../utils/toast.js';
import { read, save, t, el, dialog, paginate } from '../utils/demo.js';
import { addProduct, cartLink, money, priceOf, wishlist } from './cart.js';

const byId = (id) => document.getElementById(id);
function describe(card) {
  return {
    name: card.querySelector('.card-title').textContent.trim(),
    description: card.querySelector('p').textContent.trim(),
    price: priceOf(card.querySelector('.h5')),
    category: 'electronics',
    rating:
      card.querySelectorAll('.fas.fa-star').length +
      (card.querySelector('.fa-star-half-alt') ? 0.5 : 0),
    stock: card.querySelector('.card-footer button').disabled ? 0 : 999
  };
}

function connect(card, product) {
  const { name, price, stock, description, sku } = product;
  card
    .querySelectorAll('[data-bs-toggle=tooltip]')
    .forEach((node) => Tooltip.getOrCreateInstance(node));
  const buy = card.querySelector('.card-footer button');
  buy.disabled = !stock;
  buy.onclick = () => addProduct(name, price, 1, sku || '', stock);
  wishlist(card.querySelector('.fa-heart').closest('button'), name);
  function view() {
    const { body, footer, close } = dialog(name);
    const img = card.querySelector('img');
    if (!img.hidden) body.append(img.cloneNode(true));
    body.append(
      el('p', 'my-3 text-break', description),
      el('strong', 'text-primary', money(price))
    );
    if (sku) body.append(el('div', 'text-break', `${sku} · ${stock}`));
    const action = buy.cloneNode(true);
    action.onclick = () => {
      buy.click();
      close();
    };
    footer.append(action);
  }
  card.querySelector('.fa-eye').closest('button').onclick = view;
  card.querySelector('.card-title a').onclick = (event) => {
    if (sku || !name.includes('iPhone')) {
      event.preventDefault();
      view();
    }
  };
}
function customCard(template, item) {
  const col = template.cloneNode(true);
  const title = col.querySelector('.card-title a');
  title.textContent = item.name;
  title.classList.add('text-break');
  title.translate = false;
  col.querySelector('.card-header .badge')?.remove();
  const img = col.querySelector('img');
  img.removeAttribute('src');
  img.hidden = !/^data:image\/(jpeg|png|webp);base64,/.test(item.image);
  if (!img.hidden) img.src = item.image;
  img.alt = item.name;
  col.querySelector('.card-title + div').textContent = item.sku;
  const desc = col.querySelector('p');
  desc.translate = false;
  desc.textContent = item.description;
  desc.classList.add('text-break');
  col.querySelector('.h5').textContent = money(item.price);
  col.querySelector('.text-decoration-line-through')?.remove();
  const badge = col.querySelector('.card-body .badge');
  badge.textContent = item.stock
    ? t('In Stock', 'En stock', 'متوفر')
    : t('Out of Stock', 'Agotado', 'نفد المخزون');
  badge.classList.toggle('bg-success', !!item.stock);
  badge.classList.toggle('bg-danger', !item.stock);
  return col;
}
async function imageData(file) {
  if (!file) return '';
  if (file.size > 500000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw new Error('Invalid image');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function initializeProducts() {
  const cards = [...document.querySelectorAll('.product-card')];
  const grid = cards[0].parentElement.parentElement;
  const template = cards[0].parentElement.cloneNode(true);
  const entries = cards.map((card) => ({ col: card.parentElement, item: describe(card) }));
  const stored = read('products').filter(
    (p) => p && typeof p.name === 'string' && Number.isFinite(p.price)
  );
  for (const item of stored) entries.unshift({ col: customCard(template, item), item });
  for (const entry of entries) connect(entry.col.querySelector('.product-card'), entry.item);
  const search = byId('productSearch'),
    category = byId('categoryFilter'),
    price = byId('priceFilter'),
    order = byId('sortBy');
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || '';
  category.value = params.get('category') || '';
  function render() {
    const [min, max] = price.value.split(/[-+]/).map(Number);
    const query = search.value.trim().toLowerCase();
    const shown = entries.filter(
      ({ item }) =>
        (!category.value || item.category === category.value) &&
        (!price.value || (item.price >= min && (!max || item.price < max))) &&
        [item.name, item.description, item.sku].join(' ').toLowerCase().includes(query)
    );
    const compare = {
      'price-low': (a, b) => a.price - b.price,
      'price-high': (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating,
      newest: (a, b) => (b.created || 0) - (a.created || 0)
    };
    if (compare[order.value]) shown.sort((a, b) => compare[order.value](a.item, b.item));
    const cols = shown.map((entry) => entry.col);
    grid.replaceChildren(...cols);
    paginate(cols, document.querySelector('.pagination'), 4);
  }
  search.oninput = render;
  search.nextElementSibling.onclick = render;
  category.onchange = price.onchange = order.onchange = render;
  function totals() {
    const unavailable = stored.filter((item) => !item.stock).length;
    const counters = document.querySelectorAll('.card-body .d-inline-block h2');
    [2386 + stored.length, 1953 + stored.length - unavailable, 147 + unavailable].forEach(
      (value, i) => {
        if (counters[i]) counters[i].textContent = value.toLocaleString();
      }
    );
  }
  cartLink();
  totals();
  render();
  const form = byId('addProductForm');
  const sku = byId('productSKU');
  sku.oninput = () => sku.setCustomValidity('');
  form.onsubmit = async (event) => {
    event.preventDefault();
    const item = {
      sku: sku.value.trim(),
      name: byId('productName').value.trim(),
      price: byId('productPrice').valueAsNumber,
      description: byId('productDescription').value.trim(),
      stock: byId('productStock').valueAsNumber,
      category: byId('productCategory').value,
      rating: 0,
      created: Date.now()
    };
    if (!item.sku || stored.some((existing) => existing.sku === item.sku)) {
      sku.setCustomValidity(t('Use a unique SKU', 'Usa un SKU único', 'استخدم رمزًا فريدًا'));
      sku.reportValidity();
      return;
    }
    if (!item.name || !item.description) {
      showToast(
        t('Enter a name and description', 'Introduce nombre y descripción', 'أدخل الاسم والوصف'),
        'warning'
      );
      return;
    }
    try {
      item.image = await imageData(byId('productImage').files[0]);
    } catch {
      showToast(
        t(
          'Use a PNG, JPEG or WebP under 500 KB',
          'Usa PNG, JPEG o WebP de menos de 500 KB',
          'اختر PNG أو JPEG أو WebP أقل من 500 كيلوبايت'
        ),
        'warning'
      );
      return;
    }
    if (!save('products', [...stored, item])) return;
    stored.push(item);
    const col = customCard(template, item);
    connect(col.querySelector('.product-card'), item);
    entries.unshift({ col, item });
    category.value = price.value = search.value = '';
    order.value = 'featured';
    totals();
    render();
    form.reset();
    Modal.getInstance(byId('addProductModal'))?.hide();
    col.scrollIntoView({ block: 'nearest' });
  };
}
initializeProducts();
