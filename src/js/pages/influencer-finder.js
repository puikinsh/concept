import { read, save, paginate, t } from '../utils/demo.js';

const get = (selector) => document.querySelector(selector);
const number = (value) =>
  parseFloat(value) * (/m$/i.test(value) ? 1000000 : /k$/i.test(value) ? 1000 : 1);
const matches = (range, value) => {
  if (!range) return true;
  const [min, max] = range.split(/[-+]/).map(number);
  return value >= min && (!max || value <= max);
};
export function initializeInfluencerFinder() {
  const form = get('.influencer-search-form'),
    search = form.querySelector('input'),
    filters = get('.filter-sidebar');

  const records = [...document.querySelectorAll('.influencer-card')].map((node, index) => {
    const name = node.querySelector('h3').textContent.trim();
    const button = node.querySelector('.influencer-actions button');
    const key = `favorite.${name}`;
    function refresh() {
      const on = read(key, [button.classList.contains('btn-warning')])[0];
      button.classList.toggle('btn-warning', on);
      button.classList.toggle('btn-outline-secondary', !on);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute(
        'aria-label',
        on
          ? t('Remove favorite', 'Quitar favorito', 'إلغاء التفضيل')
          : t('Add favorite', 'Añadir favorito', 'إضافة للمفضلة')
      );
      button.querySelector('i').className = on ? 'fas fa-star' : 'far fa-star';
    }
    refresh();
    button.onclick = () => {
      if (save(key, [button.getAttribute('aria-pressed') !== 'true'])) refresh();
    };
    const followers = Array.from(node.querySelectorAll('.social-stat .fw-bold'), (el) =>
      number(el.textContent)
    ).reduce((a, b) => a + b, 0);
    const rating = node.querySelectorAll('.rating-star .fas.fa-star').length;
    const age = parseInt(node.querySelector('.fa-birthday-cake').parentElement.textContent, 10);
    const reviews = parseInt(node.querySelector('.rating-star span').textContent, 10);
    const categories = [...node.querySelectorAll('.influencer-details .badge')].map((b) =>
      b.textContent.toLowerCase().replace(/\s/g, '')
    );
    return {
      node,
      followers,
      rating,
      age,
      categories,
      engagement: reviews / followers,
      recent: -index
    };
  });
  const pagination = get('.pagination');
  const nav = pagination.closest('nav');
  const byId = (id) => document.getElementById(id);
  function apply() {
    const platforms = ['facebook', 'instagram', 'twitter', 'youtube', 'tiktok', 'pinterest'].filter(
      (id) => byId(id)?.checked
    );
    const tags = ['business', 'lifestyle', 'fitness', 'fashion', 'food', 'tech', 'beauty'].filter(
      (id) => byId(id)?.checked
    );
    const key = byId('sortBy').value;
    const minimum = Number(get('input[name=rating]:checked').value) || 0;
    const rows = records
      .filter(({ node, followers, rating, age, categories }) => {
        node.hidden = true;
        return (
          node.textContent.toLowerCase().includes(search.value.trim().toLowerCase()) &&
          rating >= minimum &&
          matches(byId('ageRange').value, age) &&
          matches(byId('followerRange').value, followers) &&
          (!tags.length || tags.some((tag) => categories.includes(tag))) &&
          (!platforms.length ||
            platforms.some((network) =>
              node.querySelector(`.fa-${network === 'twitter' ? 'x-twitter' : network}`)
            ))
        );
      })
      .sort((a, b) => b[key] - a[key]);
    const nodes = rows.map((row) => row.node);
    nav.before(...nodes);
    paginate(nodes, pagination, 2);
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    apply();
  };
  search.oninput = apply;
  filters.onchange = apply;
  get('[data-apply]').onclick = () => {
    apply();
    form.scrollIntoView();
  };
  get('[data-reset]').onclick = () => {
    search.value = '';
    filters.querySelectorAll('input').forEach((node) => (node.checked = node.defaultChecked));
    filters.querySelectorAll('select').forEach((node) => (node.selectedIndex = 0));
    apply();
  };
  apply();
}
initializeInfluencerFinder();
