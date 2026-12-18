import { Modal } from 'bootstrap';
import { showToast } from '../utils/toast.js';
import { read, save, t, el, dialog, paginate } from '../utils/demo.js';
import { addProduct, cartLink, money, priceOf, wishlist } from './cart.js';
const get = (selector) => document.querySelector(selector);
export function initializeProductSingle() {
  const name = get('.product-info h1').textContent.trim();
  const quantity = get('#quantity');
  const price = get('.price h3');
  const selected = (field) =>
    get(`input[name=${field}]:checked`).nextElementSibling.textContent.trim();
  function add() {
    if (!quantity.reportValidity()) return false;
    return addProduct(
      name,
      priceOf(price),
      quantity.valueAsNumber,
      [selected('storage'), selected('color')].join(', ')
    );
  }
  get('.product-info .btn-primary.btn-lg').onclick = add;
  get('.product-info .btn-success.btn-lg').onclick = () => {
    if (add()) window.location.href = 'checkout.html';
  };
  wishlist(get('.product-info button.btn-outline-secondary.btn-lg'), name);
  document.querySelectorAll('input[name=storage]').forEach(
    (input, index) =>
      (input.onchange = () => {
        price.textContent = money([1699, 1899, 2299][index]);
      })
  );
  const image = get('#mainImage');
  image.style.cursor = 'zoom-in';
  image.onclick = () => dialog(name).body.append(elImage(image));
  get('a[href="#reviews"]').onclick = (event) => {
    event.preventDefault();
    get('#reviews-tab').click();
    get('#reviews-tab').scrollIntoView();
  };
  document
    .querySelectorAll('.product-meta a[href="#"]')
    .forEach(
      (link, index) =>
        (link.href = index ? 'products.html?q=iPhone' : 'products.html?category=electronics')
    );
  for (const card of document.querySelectorAll('.product-card')) {
    const link = card.querySelector('.card-title a');
    const label = link.textContent.trim();
    const amount = priceOf(card.querySelector('.h5'));
    const button = card.querySelector('button');
    button.onclick = () => addProduct(label, amount);
    link.onclick = (event) => {
      event.preventDefault();
      const { body, footer, close } = dialog(label);
      body.append(elImage(card.querySelector('img')), el('h5', 'text-primary mt-2', money(amount)));
      const action = button.cloneNode(true);
      action.onclick = () => {
        button.click();
        close();
      };
      footer.append(action);
    };
  }
  cartLink();
  reviews();
}
function elImage(source) {
  const img = source.cloneNode(true);
  img.removeAttribute('id');
  img.className = 'img-fluid w-100';
  return img;
}

function reviews() {
  const list = get('.reviews-list');
  const form = get('#reviewForm');
  const stars = [...form.querySelectorAll('[data-rating]')];
  let rating = 0;
  function rate(value) {
    rating = value;
    stars.forEach((star, i) => {
      star.className = `${i < rating ? 'fas text-warning' : 'far'} fa-star`;
      star.setAttribute('aria-pressed', String(i < rating));
    });
  }
  stars.forEach((star, i) => {
    star.tabIndex = 0;
    star.setAttribute('role', 'button');
    star.setAttribute('aria-label', `${i + 1} / 5`);
    star.onclick = () => rate(i + 1);
    star.onkeydown = (event) => {
      if (['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        star.click();
      }
    };
  });
  rate(0);
  const entries = read('reviews').filter(
    (r) => r && Number.isInteger(r.rating) && r.rating > 0 && r.rating <= 5
  );
  function insert(review) {
    const item = el('div', 'review-item border-bottom pb-3 mb-3 text-break');
    item.translate = false;
    item.append(
      el('strong', '', review.name),
      el('div', 'text-warning', '★'.repeat(review.rating)),
      el('h6', 'my-1', review.title),
      el('p', 'mb-0', review.text)
    );
    list.prepend(item);
  }
  function update() {
    paginate([...list.children], get('#reviews .pagination'), 2);
    for (const node of document.querySelectorAll('a[href="#reviews"], #reviews-tab'))
      node.textContent = node.textContent.replace(/\d+/, String(125 + entries.length));
  }
  entries.forEach(insert);
  update();
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!rating) {
      showToast(t('Select a rating', 'Elige una valoración', 'اختر التقييم'), 'warning');
      stars[0].focus();
      return;
    }
    const entry = {
      rating,
      name: get('#reviewName').value,
      title: get('#reviewTitle').value,
      text: get('#reviewText').value
    };
    if (!save('reviews', [...entries, entry])) return;
    entries.push(entry);
    insert(entry);
    update();
    Modal.getInstance(get('#reviewModal'))?.hide();
    form.reset();
    rate(0);
    get('#reviews-tab').click();
    list.scrollIntoView({ block: 'nearest' });
  };
}
initializeProductSingle();
