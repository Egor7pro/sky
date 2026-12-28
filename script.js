'use strict';

/* ==================== ДАННЫЕ ТОВАРОВ ==================== */
const PRODUCTS = [
  {
    id: 1,
    name: 'SKYZHYK Classic',
    volume: '0,5 л',
    price: 49,
    desc: 'Бутылка для дороги, спорта и офиса — всегда под рукой.'
  },
  {
    id: 2,
    name: 'SKYZHYK Classic',
    volume: '1 л',
    price: 79,
    desc: 'Удобный формат на день: учеба, прогулка, тренировка.'
  },
  {
    id: 3,
    name: 'SKYZHYK Classic',
    volume: '1,5 л',
    price: 99,
    desc: 'Классика семейного стола — хватит на обед и ужин.'
  },
  {
    id: 4,
    name: 'SKYZHYK Natural',
    volume: '5 л',
    price: 189,
    desc: 'Плотная бутыль для дома: заправляйте чайник и кулер.'
  },
  {
    id: 5,
    name: 'SKYZHYK Family Pack',
    volume: '6 × 1,5 л',
    price: 540,
    desc: 'Выгодный набор на неделю — доставка входит в цену.'
  },
  {
    id: 6,
    name: 'SKYZHYK Cooler 19 л',
    volume: '19 л',
    price: 690,
    desc: 'Бутыль для кулера с возвратной тарой и бонусом за тару.'
  }
];

/* ==================== СОСТОЯНИЕ КОРЗИНЫ ==================== */
const CART_KEY = 'skyzhyk_cart';
let cart = loadCart();

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return new Map();
    return new Map(Object.entries(JSON.parse(raw)).map(([k, v]) => [Number(k), v]));
  } catch {
    return new Map();
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart)));
}

/* ==================== РЕНДЕР КАТАЛОГА ==================== */
const catalogGrid = document.getElementById('catalogGrid');

function renderCatalog() {
  PRODUCTS.forEach((product) => {
    const card = document.createElement('article');
    card.className = 'product-card';

    const volume = document.createElement('p');
    volume.className = 'product-card__volume';
    volume.textContent = product.volume;

    const name = document.createElement('h3');
    name.className = 'product-card__name';
    name.textContent = product.name;

    const desc = document.createElement('p');
    desc.className = 'product-card__desc';
    desc.textContent = product.desc;

    const bottom = document.createElement('div');
    bottom.className = 'product-card__bottom';

    const price = document.createElement('span');
    price.className = 'product-card__price';
    price.textContent = formatPrice(product.price);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--primary';
    btn.textContent = 'В корзину';
    btn.addEventListener('click', () => addToCart(product.id, btn));

    bottom.append(price, btn);
    card.append(volume, name, desc, bottom);
    catalogGrid.append(card);
  });
}

function formatPrice(value) {
  return value.toLocaleString('ru-RU') + ' ₽';
}

/* ==================== ЛОГИКА КОРЗИНЫ ==================== */
const cartCount = document.getElementById('cartCount');
const cartEmpty = document.getElementById('cartEmpty');
const cartBody = document.getElementById('cartBody');
const cartList = document.getElementById('cartList');
const cartTotal = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const cartSuccess = document.getElementById('cartSuccess');

function addToCart(id, btn) {
  cart.set(id, (cart.get(id) || 0) + 1);
  saveCart();
  renderCart();

  /* короткая обратная связь на кнопке */
  if (btn) {
    btn.classList.add('btn--added');
    const original = btn.textContent;
    btn.textContent = 'Добавлено ✓';
    setTimeout(() => {
      btn.classList.remove('btn--added');
      btn.textContent = original;
    }, 900);
  }
}

function changeQty(id, delta) {
  const qty = (cart.get(id) || 0) + delta;
  if (qty <= 0) cart.delete(id);
  else cart.set(id, qty);
  saveCart();
  renderCart();
}

function removeFromCart(id) {
  cart.delete(id);
  saveCart();
  renderCart();
}

function getCartTotal() {
  let sum = 0;
  cart.forEach((qty, id) => {
    const product = PRODUCTS.find((p) => p.id === id);
    if (product) sum += product.price * qty;
  });
  return sum;
}

function renderCart() {
  const hasItems = cart.size > 0;

  cartCount.textContent = [...cart.values()].reduce((s, q) => s + q, 0);
  cartCount.hidden = cart.size === 0;

  cartEmpty.hidden = hasItems;
  cartBody.hidden = !hasItems;
  cartSuccess.hidden = true;
  checkoutBtn.hidden = false;

  cartList.replaceChildren();

  if (!hasItems) return;

  cart.forEach((qty, id) => {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return;

    const li = document.createElement('li');
    li.className = 'cart__item';

    const info = document.createElement('div');
    info.className = 'cart-item__info';

    const name = document.createElement('div');
    name.className = 'cart-item__name';
    name.textContent = `${product.name}, ${product.volume}`;

    const price = document.createElement('div');
    price.className = 'cart-item__price';
    price.textContent = `${formatPrice(product.price)} × ${qty} = ${formatPrice(product.price * qty)}`;

    info.append(name, price);

    const qtyBox = document.createElement('div');
    qtyBox.className = 'cart-item__qty';

    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'qty-btn';
    minus.textContent = '−';
    minus.setAttribute('aria-label', 'Убрать одну бутылку');
    minus.addEventListener('click', () => changeQty(id, -1));

    const qtySpan = document.createElement('span');
    qtySpan.textContent = qty;

    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'qty-btn';
    plus.textContent = '+';
    plus.setAttribute('aria-label', 'Добавить одну бутылку');
    plus.addEventListener('click', () => changeQty(id, +1));

    qtyBox.append(minus, qtySpan, plus);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'cart-item__remove';
    remove.textContent = 'Удалить';
    remove.addEventListener('click', () => removeFromCart(id));

    li.append(info, qtyBox, remove);
    cartList.append(li);
  });

  cartTotal.textContent = formatPrice(getCartTotal());
}

/* ==================== ОФОРМЛЕНИЕ ЗАКАЗА ==================== */
checkoutBtn.addEventListener('click', () => {
  if (cart.size === 0) return;
  cart.clear();
  saveCart();
  renderCart();
  cartSuccess.hidden = false;
  cartBody.hidden = false;
  checkoutBtn.hidden = true;
  cartList.replaceChildren();
  cartEmpty.hidden = true;
});

/* ==================== КНОПКА КОРЗИНЫ В ШАПКЕ ==================== */
document.getElementById('cartBtn').addEventListener('click', () => {
  document.getElementById('cart').scrollIntoView({ behavior: 'smooth' });
});

/* ==================== МОБИЛЬНОЕ МЕНЮ ==================== */
const header = document.getElementById('header');
const burger = document.getElementById('burger');

burger.addEventListener('click', () => {
  const open = header.classList.toggle('nav-open');
  burger.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('.nav__link').forEach((link) => {
  link.addEventListener('click', () => {
    header.classList.remove('nav-open');
    burger.setAttribute('aria-expanded', 'false');
  });
});

/* ==================== ПЛАВНОЕ ПОЯВЛЕНИЕ СЕКЦИЙ ==================== */
const sections = document.querySelectorAll('.benefits, .catalog, .cart, .about, .trust');
sections.forEach((section) => section.classList.add('reveal'));

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

sections.forEach((section) => observer.observe(section));

/* ==================== СТАРТ ==================== */
renderCatalog();
renderCart();
