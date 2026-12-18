import { read, save, t, el } from '../utils/demo.js';
import { showToast } from '../utils/toast.js';
export const money = (amount) =>
  amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const priceOf = (node) => Number(node.textContent.replace(/[$,]/g, '').trim());
export function cart(fallback = []) {
  return read('cart', fallback).filter(
    (item) =>
      item &&
      typeof item.name === 'string' &&
      Number.isFinite(item.price) &&
      item.price >= 0 &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0
  );
}
export function cartLink() {
  const items = cart();
  if (!items.length) return;
  let link = document.querySelector('[data-cart-link]');
  if (!link) {
    link = el('a', 'btn btn-outline-primary btn-sm ms-2');
    link.href = 'checkout.html';
    link.dataset.cartLink = '';
    document
      .querySelector('.pageheader-title,.product-info h1,#productSearch')
      ?.parentElement.append(link);
  }
  link.textContent = `${t('Cart', 'Carrito', 'السلة')} (${items.reduce(
    (sum, item) => sum + item.quantity,
    0
  )})`;
}
export function addProduct(name, price, quantity = 1, variant = '', stock = 999) {
  const items = cart();
  const existing = items.find(
    (item) => item.name === name && item.variant === variant && item.price === price
  );
  if ((existing?.quantity || 0) + quantity > stock) {
    showToast(
      t('Quantity exceeds stock', 'Cantidad superior al stock', 'الكمية تتجاوز المخزون'),
      'warning'
    );
    return false;
  }
  if (existing) existing.quantity += quantity;
  else items.push({ name, price, quantity, variant });
  if (!save('cart', items)) return false;
  cartLink();
  showToast(t('Added to cart', 'Añadido al carrito', 'أضيف إلى السلة'), 'success', 1600);
  return true;
}
export function wishlist(button, name) {
  function update() {
    const active = read('wishlist').includes(name);
    button.setAttribute('aria-pressed', String(active));
    button.querySelector('i').classList.toggle('text-danger', active);
  }
  update();
  button.onclick = () => {
    const items = read('wishlist');
    if (
      save(
        'wishlist',
        items.includes(name) ? items.filter((item) => item !== name) : [...items, name]
      )
    )
      update();
  };
}
