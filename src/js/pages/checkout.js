import { read, save, t, el } from '../utils/demo.js';
import { cart, money, priceOf } from './cart.js';
const byId = (id) => document.getElementById(id);
export function initializeCheckout() {
  const steps = [...document.querySelectorAll('.checkout-steps .step')];
  const shipping = byId('firstName').closest('.card-body');
  const same = byId('sameAddress');
  const billing = el('input', 'form-control mt-2');
  billing.placeholder = t('Billing address', 'Dirección de facturación', 'عنوان الفاتورة');
  billing.setAttribute('aria-label', billing.placeholder);
  billing.hidden = true;
  same.parentElement.after(billing);
  same.onchange = () => {
    billing.hidden = same.checked;
    billing.required = !same.checked;
  };
  const saved = read('country')[0];
  const remember = byId('saveInfo');
  if (saved) {
    byId('country').value = saved;
    remember.checked = true;
  }
  remember.onchange = () => {
    if (!remember.checked) save('country', []);
  };
  const method = () => document.querySelector('[name=paymentMethod]:checked').id;
  for (const radio of document.querySelectorAll('[name=paymentMethod]')) {
    radio.onchange = () => {
      for (const id of ['creditCard', 'paypal', 'applePay'])
        byId(`${id}Form`).style.display = id === method() ? '' : 'none';
      steps[2].classList.add('active');
    };
  }
  const list = document.querySelector('.order-items');
  const template = list.firstElementChild.cloneNode(true);
  const samples = [...list.children].map((node) => ({
    name: node.querySelector('h6').textContent,
    variant: node.querySelector('small').textContent,
    price: priceOf(node.lastElementChild),
    quantity: 1,
    image: node.querySelector('img').src
  }));
  let items = cart(samples);
  const totals = document.querySelector('.order-totals');
  const amounts = totals.querySelectorAll(':scope > div > :last-child');
  const promo = byId('promoCode');
  const apply = promo.nextElementSibling;
  const notice = el('div', 'small mt-1');
  notice.setAttribute('role', 'status');
  promo.parentElement.after(notice);
  let discount = false;
  const finish = byId('completeOrder');
  function render() {
    list.replaceChildren();
    items.forEach((item, index) => {
      const row = template.cloneNode(true);
      const img = row.querySelector('img');
      if (samples.some((sample) => sample.image === item.image)) img.src = item.image;
      else img.remove();
      row.querySelector('h6').textContent = item.name;
      row.querySelector('small').textContent = item.variant || '';
      const qty = row.querySelector('.small');
      qty.textContent = `× ${item.quantity}`;
      const remove = el(
        'button',
        'btn btn-link btn-sm text-danger p-0 ms-2',
        t('Remove', 'Quitar', 'إزالة')
      );
      remove.onclick = () => {
        const next = items.filter((_, i) => i !== index);
        if (save('cart', next)) {
          items = next;
          render();
        }
      };
      qty.append(remove);
      row.classList.add('text-break', 'flex-wrap');
      row.lastElementChild.textContent = money(item.price * item.quantity);
      list.append(row);
    });
    const cents = items.reduce(
      (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
      0
    );
    const subtotal = discount ? Math.round(cents * 0.9) : cents;
    const delivery = items.length ? 1500 : 0,
      tax = Math.round(subtotal * 0.09);
    [subtotal, delivery, tax, subtotal + delivery + tax].forEach(
      (value, i) => (amounts[i].textContent = money(value / 100))
    );
    finish.disabled = apply.disabled = !items.length;
    if (!items.length) {
      const back = el(
        'a',
        '',
        t(
          'Empty cart · Browse products',
          'Carrito vacío · Ver productos',
          'السلة فارغة · تصفح المنتجات'
        )
      );
      back.href = 'products.html';
      list.append(back);
    }
  }
  apply.onclick = () => {
    discount = promo.value.trim().toUpperCase() === 'SAVE10';
    notice.textContent = discount
      ? t('10% off subtotal', '10% de descuento', 'خصم 10٪')
      : t('Invalid code', 'Código no válido', 'رمز غير صالح');
    render();
  };
  promo.onkeydown = (event) => {
    if (event.key === 'Enter') apply.click();
  };
  promo.oninput = () => {
    notice.textContent = '';
    if (discount) {
      discount = false;
      render();
    }
  };
  function complete() {
    if (!items.length) return;
    const fields = [...shipping.querySelectorAll('input,select')];
    if (method() === 'creditCard') fields.push(...byId('creditCardForm').querySelectorAll('input'));
    if (!fields.every((field) => field.reportValidity())) return;
    if (remember.checked && !save('country', [byId('country').value])) return;
    if (!save('cart', [])) return;
    steps.forEach((step) => step.classList.add('active'));
    const summary = finish.closest('.card');
    summary.querySelector('.card-header h5').textContent = t(
      'Demo receipt · No charge',
      'Recibo de prueba · Sin cargo',
      'إيصال تجريبي · دون رسوم'
    );
    summary.querySelectorAll('button').forEach((button) => button.remove());
    promo.closest('.mb-3').remove();
    shipping.closest('.card').parentElement.remove();
    summary.parentElement.className = 'col-lg-6 mx-auto';
    const more = el(
      'a',
      'btn btn-primary w-100',
      t('Browse products', 'Ver productos', 'تصفح المنتجات')
    );
    more.href = 'products.html';
    totals.after(more);
    more.focus();
  }
  finish.onclick = complete;
  for (const button of document.querySelectorAll('#paypalForm button,#applePayForm button'))
    button.onclick = complete;
  initializeCardFormatting();
  render();
}
function initializeCardFormatting() {
  const cardNumberInput = document.getElementById('cardNumber');
  const expiryInput = document.getElementById('expiry');
  const cvvInput = document.getElementById('cvv');

  if (cardNumberInput) {
    cardNumberInput.addEventListener('input', (e) => {
      const value = e.target.value.replace(/\s/g, '');
      const formattedValue = value.match(/.{1,4}/g)?.join(' ') || value;
      e.target.value = formattedValue;

      // Detect card type
      detectCardType(value);
    });
  }

  if (expiryInput) {
    expiryInput.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      if (value.length >= 2) {
        value = `${value.substring(0, 2)}/${value.substring(2, 4)}`;
      }
      e.target.value = value;
    });
  }

  if (cvvInput) {
    cvvInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').substring(0, 4);
    });
  }
}

// Detect card type
function detectCardType(number) {
  const cardIcons = document.querySelectorAll('.input-group-text i');

  // Reset all icons
  cardIcons.forEach((icon) => {
    icon.style.opacity = '0.3';
  });

  // Detect and highlight card type
  if (number.startsWith('4')) {
    // Visa
    document.querySelector('.fa-cc-visa').style.opacity = '1';
  } else if (number.startsWith('5') || number.startsWith('2')) {
    // Mastercard
    document.querySelector('.fa-cc-mastercard').style.opacity = '1';
  } else if (number.startsWith('3')) {
    // Amex
    document.querySelector('.fa-cc-amex').style.opacity = '1';
  }
}
initializeCheckout();
