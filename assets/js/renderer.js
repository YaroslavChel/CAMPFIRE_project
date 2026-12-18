// ====================================================================
// CAMPFIRE — єдиний скрипт сайту (renderer.js)
// Розділи: 0 зв'язок із базою (window.api) · 1 налаштування · 2 дані · 3 спільне ·
// 4 кошик · 5 пошук · 6 головна · 6б керування товарами · 7 каталог · 8 знижки ·
// 9 товар · 10 сторінка кошика · 11 контакти · 12 оформлення замовлення
// Кожен розділ сторінки запускається лише якщо потрібні йому елементи є на сторінці.
// ====================================================================

// ---------- Спільні константи доставки (кошик і оформлення) ----------
// Значення беремо з app.js: там вони спільні з db.js, який рахує замовлення в базі
const FREE_SHIPPING_FROM = ORDER_FREE_SHIPPING_FROM; // безкоштовна доставка від $35
const SHIPPING_PRICE = ORDER_SHIPPING_PRICE;         // вартість доставки, якщо сума менша

// ====================================================================
// 0 ЗВ'ЯЗОК ІЗ БАЗОЮ ДАНИХ  (через window.api з preload.js)
// ====================================================================
// Сторінка не працює з MongoDB напряму: усі запити йдуть через window.api.
// Кожен метод повертає Promise з { ok: true, data } або { ok: false, error }.
// Увага: ім'я «api» для власної функції брати не можна — воно вже зайняте window.api,
// тому наша обгортка називається callApi.

// Товари, завантажені з бази (спочатку порожньо; заповнює loadProducts)
let PRODUCTS = [];

// Викликає метод window.api. Повертає data або кидає помилку з текстом error
async function callApi(method, ...args) {
  if (!window.api || typeof window.api[method] !== 'function') {
    throw new Error('Немає зв’язку з програмою: відкрийте сайт у вікні Electron (npm start).');
  }
  const response = await window.api[method](...args);
  if (!response || !response.ok) {
    throw new Error((response && response.error) || 'Невідома помилка бази даних');
  }
  return response.data;
}

// Завантажити список товарів із бази (itemsList) у PRODUCTS
async function loadProducts() {
  PRODUCTS = await callApi('itemsList');
  return PRODUCTS;
}

// Текст «Завантаження…» усередині контейнера
function showLoading(container) {
  container.innerHTML = '<p class="status-text">Завантаження…</p>';
}

// Червоне повідомлення про помилку усередині контейнера
function showPageError(container, message) {
  container.innerHTML = '';
  const p = document.createElement('p');
  p.className = 'form-error';
  p.textContent = message; // textContent: текст не сприймається як HTML
  container.appendChild(p);
}

// ====================================================================
// 1 НАЛАШТУВАННЯ
// ====================================================================
// Supabase більше не використовується: замовлення записуються в колекцію
// orders у MongoDB через window.api.ordersCreate (див. розділ 12).

// ====================================================================
// 2a ДАНІ: ТОВАРИ
// ====================================================================
// Масив-заглушка PRODUCTS видалено: товари тепер лежать у MongoDB.
// Змінну PRODUCTS і функцію loadProducts() дивіться в розділі 0.
// Кожен товар із бази має поля: id (рядок), name, description, price,
// oldPrice (null, якщо знижки немає), rating, manufacturer, image.

// ====================================================================
// 2b ДАНІ: ВІДГУКИ  (раніше: data/reviews.json)
// ====================================================================
// ===== Відгуки покупців (приклади) =====
// productName — назва товару (id товарів тепер видає база, тому приклади прив'язані до назви).
// Відгуки відвідувачів зберігають productId (рядок із бази).
// Відгуки, які користувачі залишають на сайті, зберігаються в браузері (localStorage).

const REVIEWS = [
  { productName: "Колода гральних карт Classic", author: "Олег",    rating: 5, text: "Чудова колода, карти приємно тасуються.", date: "2026-11-20" },
  { productName: "Колода гральних карт Classic", author: "Марія",   rating: 4, text: "Якісне покриття, рекомендую для фокусів.", date: "2026-11-02" },
  { productName: "Набір кісток D20", author: "Андрій",  rating: 5, text: "Кубики рівні, кольори яскраві. Беру вже другий набір.", date: "2026-12-01" },
  { productName: "Каркасон", author: "Ірина",   rating: 5, text: "Грали всією родиною, дуже затягує!", date: "2026-10-15" },
  { productName: "Катан", author: "Максим",  rating: 4, text: "Класика, але для початку потрібно трохи часу розібратися в правилах.", date: "2026-09-28" },
  { productName: "Uno", author: "Софія",   rating: 5, text: "Швидка гра на будь-яку компанію.", date: "2026-11-11" },
  { productName: "Pandemic", author: "Дмитро",  rating: 5, text: "Кооператив на найвищому рівні.", date: "2026-12-05" }
];

// ====================================================================
// 3 СПІЛЬНЕ  (раніше: assets/js/main.js)
// ====================================================================
// ===== Спільна логіка для всіх сторінок =====

document.addEventListener('DOMContentLoaded', () => {
  // Підсвічуємо активний пункт меню
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav a').forEach((link) => {
    if (link.getAttribute('href').endsWith(currentPage)) {
      link.classList.add('is-active');
    }
  });

  // Тінь у шапки під час прокручування
  const header = document.querySelector('.header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
});

// ====================================================================
// 4 КОШИК  (раніше: assets/js/cart.js)
// ====================================================================
// ===== Кошик (зберігається в localStorage браузера) =====

const CART_KEY = 'campfire-cart';

// Отримати вміст кошика
function getCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY)) || [];
    // Старий кошик мав числові id (1, 2, 3...), а тепер id — рядки з бази.
    // Такі застарілі товари відкидаємо, інакше кнопки «+», «−» і «✕» на них не працюють.
    return cart.filter((item) => typeof item.id === 'string');
  } catch {
    return [];
  }
}

// Зберегти кошик і оновити лічильник
function saveCart(cart) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // localStorage недоступний (наприклад, приватний режим) — просто пропускаємо
  }
  updateCartCount();
}

// Додати товар у кошик
function addToCart(product) {
  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...product, quantity: 1 });
  }

  saveCart(cart);
}

// Видалити товар із кошика
function removeFromCart(id) {
  saveCart(removeRecord(getCart(), id)); // функція з app.js
}

// Загальна кількість товарів
function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

// Оновити число біля іконки кошика
function updateCartCount() {
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = getCartCount();
    el.classList.remove('bump');
    void el.offsetWidth; // перезапуск анімації
    el.classList.add('bump');
  });
}

// Кнопки "Додати до кошика" на будь-якій сторінці
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-to-cart]');
  if (!button) return;

  addToCart({
    id: button.dataset.id, // id — рядок із бази
    name: button.dataset.name,
    price: Number(button.dataset.price),
    image: button.dataset.image,
  });

  // Короткий відгук на кнопці
  const originalText = button.textContent;
  button.textContent = '✓ Додано';
  button.classList.add('is-added');
  button.disabled = true;

  setTimeout(() => {
    button.textContent = originalText;
    button.classList.remove('is-added');
    button.disabled = false;
  }, 1200);
});

document.addEventListener('DOMContentLoaded', updateCartCount);

// ====================================================================
// 5 ПОШУК  (раніше: assets/js/search.js)
// ====================================================================
// ===== Пошук у шапці =====
// Форма сама відкриває каталог із запитом: catalog.html?q=...
// Тут лише не даємо відправити порожній запит.

document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('.search');
  if (!form) return;

  const input = form.querySelector('input[name="q"]');

  // Якщо ми вже в каталозі з запитом — показуємо його в полі
  const query = new URLSearchParams(location.search).get('q');
  if (query) input.value = query;

  form.addEventListener('submit', (event) => {
    if (!input.value.trim()) {
      event.preventDefault();
      input.focus();
    }
  });
});

// ====================================================================
// 6 ГОЛОВНА  (раніше: assets/js/home.js)
// ====================================================================
// ===== Головна сторінка =====
// Плавна поява блоків (банер, рекомендований товар, переваги) під час прокручування

document.addEventListener('DOMContentLoaded', () => {
  const blocks = document.querySelectorAll('.reveal');

  if (!('IntersectionObserver' in window)) {
    blocks.forEach((block) => block.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  blocks.forEach((block) => observer.observe(block));
});

// ====================================================================
// 6а ГОЛОВНА: РЕКОМЕНДОВАНИЙ ТОВАР З БАЗИ
// ====================================================================
// У index.html рекомендований товар написаний вручну (data-name, data-price...),
// а id у нього видає база. Тому знаходимо товар у базі за назвою
// й підставляємо справжні id, ціну й картинку в кнопку «Додати до кошика».

function syncFeaturedProduct() {
  const button = document.querySelector('.featured [data-add-to-cart]');
  if (!button) return; // це не головна сторінка

  const product = PRODUCTS.find((p) => p.name === button.dataset.name);
  if (!product) {
    button.disabled = true;
    button.textContent = 'Немає в базі';
    return;
  }

  button.dataset.id = product.id;
  button.dataset.price = product.price;
  button.dataset.image = product.image;
  button.disabled = false;
  button.textContent = 'Додати до кошика';

  const priceEl = document.querySelector('.featured__bottom .price');
  if (priceEl) priceEl.textContent = '$' + Number(product.price).toFixed(2);
}

document.addEventListener('DOMContentLoaded', async () => {
  const button = document.querySelector('.featured [data-add-to-cart]');
  if (!button) return; // це не головна сторінка

  button.disabled = true; // поки немає id із бази, додавати в кошик нічого
  try {
    await loadProducts();
    syncFeaturedProduct();
  } catch (error) {
    button.textContent = 'Недоступно';
    button.title = error.message;
  }
});

// ====================================================================
// 6б КЕРУВАННЯ ТОВАРАМИ  (розділ #admin у index.html)
// ====================================================================
// Список товарів із бази, форма додавання / редагування, видалення
// з підтвердженням та історія дій. Усі звернення до бази — через
// window.api (itemsList, itemsCreate, itemsUpdate, itemsDelete,
// historyList, historyCreate) за допомогою callApi з розділу 0.
// Функції з app.js: searchRecords (пошук), countRecords (кількість),
// validateRecord (перевірка назви й ціни).

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('admin-form');
  if (!form) return; // на цій сторінці немає розділу керування

  const errorEl = document.getElementById('admin-error');
  const titleEl = document.getElementById('admin-form-title');
  const submitBtn = document.getElementById('admin-submit');
  const cancelBtn = document.getElementById('admin-cancel');
  const searchInput = document.getElementById('admin-search');
  const countEl = document.getElementById('admin-count');
  const listEl = document.getElementById('admin-list');
  const historyEl = document.getElementById('admin-history');

  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatPrice = (value) => '$' + Number(value).toFixed(2);

  // id товару, який зараз редагуємо. null = форма додає новий товар
  let editingId = null;

  // ----- Повідомлення про помилку під формою (червоним, без alert) -----
  function showError(text) {
    errorEl.textContent = text;
    errorEl.hidden = !text;
    if (text) errorEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ----- Список товарів -----
  function renderList() {
    const list = searchRecords(PRODUCTS, searchInput.value); // пошук з app.js
    countEl.textContent = `Товарів: ${countRecords(list)}`;   // кількість з app.js

    listEl.innerHTML = list.length
      ? list.map((product) => {
          const oldPrice = product.oldPrice
            ? ` <s>${formatPrice(product.oldPrice)}</s>`
            : '';
          return `
            <article class="admin-item" data-id="${escapeHtml(product.id)}">
              <div class="admin-item__info">
                <strong>${escapeHtml(product.name)}</strong>
                <span>${formatPrice(product.price)}${oldPrice} · ${escapeHtml(product.manufacturer || '—')} · ★ ${escapeHtml(product.rating)}</span>
              </div>
              <div class="admin-item__actions">
                <button class="btn btn--outline btn--small" type="button" data-action="edit">Редагувати</button>
                <button class="btn btn--outline btn--small btn--danger" type="button" data-action="delete">Видалити</button>
              </div>
            </article>`;
        }).join('')
      : '<p class="status-text">Нічого не знайдено</p>';
  }

  // Завантажити товари з бази й показати
  async function refreshList() {
    showLoading(listEl);
    countEl.textContent = '';
    try {
      await loadProducts();
      renderList();
      syncFeaturedProduct(); // рекомендований товар на головній мав би теж оновитись
    } catch (error) {
      listEl.innerHTML = '';
      showError(error.message);
    }
  }

  // ----- Історія дій -----
  async function refreshHistory() {
    showLoading(historyEl);
    try {
      const rows = await callApi('historyList');
      historyEl.innerHTML = rows.length
        ? rows.map((row) => {
            const date = new Date(row.created_at);
            const when = isNaN(date) ? '' : date.toLocaleString('uk-UA');
            return `<li><span>${escapeHtml(row.action)}</span><time>${escapeHtml(when)}</time></li>`;
          }).join('')
        : '<li class="status-text">Історія порожня</li>';
    } catch (error) {
      historyEl.innerHTML = '';
      showError(error.message);
    }
  }

  // Записати дію в історію. Якщо не вийшло — основна дія вже виконана,
  // тому помилку лише пишемо в консоль, а не лякаємо користувача
  async function logHistory(text) {
    try {
      await callApi('historyCreate', text.slice(0, 100)); // у db.js дія до 100 символів
    } catch (error) {
      console.warn('Історія не записана:', error.message);
    }
    await refreshHistory();
  }

  // ----- Форма -----
  function setEditMode(product) {
    editingId = product ? product.id : null;
    titleEl.textContent = product ? 'Редагувати товар' : 'Додати товар';
    submitBtn.textContent = product ? 'Зберегти зміни' : 'Додати товар';
    cancelBtn.hidden = !product;
  }

  function resetForm() {
    form.reset();
    setEditMode(null);
  }

  function fillForm(product) {
    const el = form.elements;
    el.name.value = product.name;
    el.description.value = product.description || '';
    el.price.value = product.price;
    el.oldPrice.value = product.oldPrice == null ? '' : product.oldPrice;
    el.rating.value = product.rating;
    el.manufacturer.value = product.manufacturer || '';
    el.image.value = product.image || '';
    setEditMode(product);
  }

  // Зібрати запис із полів форми. Числа перетворюємо через Number(),
  // бо поле форми завжди дає рядок
  function readForm() {
    const el = form.elements;
    const optionalNumber = (value) => (value.trim() === '' ? null : Number(value));
    return {
      name: el.name.value,
      description: el.description.value.trim(),
      price: Number(el.price.value),            // порожнє поле = 0 → помилка «більше нуля»
      oldPrice: optionalNumber(el.oldPrice.value), // порожнє = немає знижки
      rating: el.rating.value.trim() === '' ? 0 : Number(el.rating.value),
      manufacturer: el.manufacturer.value.trim(),
      image: el.image.value.trim(),
    };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');

    const record = readForm();

    // Перша перевірка — у вікні (app.js): назва й ціна.
    // Решту полів (стара ціна, рейтинг...) перевіряє база: її помилка теж покажеться під формою
    const check = validateRecord(record);
    if (!check.valid) {
      showError(check.errors.join('. '));
      return;
    }

    const name = record.name.trim();
    const wasEditing = editingId !== null;

    submitBtn.disabled = true; // щоб подвійний клік не створив два записи
    try {
      if (wasEditing) {
        await callApi('itemsUpdate', editingId, record); // зміна за id, а не за номером у масиві
      } else {
        await callApi('itemsCreate', record);
      }
      resetForm();
      await refreshList();
      await logHistory((wasEditing ? 'Змінено товар: ' : 'Додано товар: ') + name);
    } catch (error) {
      showError(error.message); // форму не очищаємо — можна виправити й спробувати ще раз
    } finally {
      submitBtn.disabled = false;
    }
  });

  cancelBtn.addEventListener('click', () => {
    resetForm();
    showError('');
  });

  searchInput.addEventListener('input', renderList);

  // ----- Гарячі клавіші -----
  // Ctrl+N — нова форма, Esc — закрити (скасувати) форму,
  // Enter — зберегти (Ctrl+Enter — зберегти з поля «Опис»)

  // Підготувати порожню форму для нового товару й поставити курсор у «Назву»
  function openNewForm() {
    resetForm();
    showError('');
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.elements.name.focus();
  }

  // Закрити форму: скасувати редагування, очистити поля й помилку
  function closeForm() {
    resetForm();
    showError('');
    if (document.activeElement && form.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  }

  document.addEventListener('keydown', (event) => {
    // event.code не залежить від розкладки: працює і з українською клавіатурою
    if ((event.ctrlKey || event.metaKey) && event.code === 'KeyN') {
      event.preventDefault();
      openNewForm();
      return;
    }

    if (event.key === 'Escape') {
      // Esc у полі пошуку або в іншому полі поза формою не чіпаємо
      const active = document.activeElement;
      const typingOutside = active && !form.contains(active) &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
      if (typingOutside) return;
      closeForm();
      return;
    }

    // Звичайний Enter у полях форми зберігає її сам (це стандартна поведінка
    // форми). У великому полі «Опис» Enter робить новий рядок,
    // тому там зберігаємо через Ctrl+Enter
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) &&
        form.contains(document.activeElement)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  // ----- Кнопки «Редагувати» та «Видалити» у списку -----
  listEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    showError('');
    const id = button.closest('.admin-item').dataset.id;
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return;

    if (button.dataset.action === 'edit') {
      fillForm(product);
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (button.dataset.action === 'delete') {
      if (!confirm('Видалити запис?')) return;

      button.disabled = true;
      try {
        await callApi('itemsDelete', id); // видалення за id
        if (editingId === id) resetForm(); // якщо саме його редагували — очищаємо форму
        await refreshList();
        await logHistory('Видалено товар: ' + product.name);
      } catch (error) {
        showError(error.message);
        button.disabled = false;
      }
    }
  });

  // ----- Старт: завантажуємо список і історію -----
  await refreshList();
  await refreshHistory();
});

// ====================================================================
// 7 КАТАЛОГ  (раніше: assets/js/catalog.js)
// ====================================================================
// ===== Каталог: показ карток, пошук, сортування =====
// Товари беремо з бази: loadProducts() → window.api.itemsList() (розділ 0)

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('catalog-grid')) return; // на цій сторінці немає потрібних елементів, виходимо
  const grid = document.getElementById('catalog-grid');
  const countEl = document.getElementById('catalog-count');
  const emptyEl = document.getElementById('catalog-empty');
  const sortSelect = document.getElementById('sort-select');

  const query = (new URLSearchParams(location.search).get('q') || '').trim().toLowerCase();

  // Захист від вставки HTML у текст
  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const formatPrice = (value) => '$' + value.toFixed(2);

  // HTML однієї картки
  function renderCard(product, index) {
    // Порожнє поле image не повинно давати адресу «../» (це папка, а не файл)
    const image = product.image ? '../' + product.image : '';
    const oldPrice = product.oldPrice
      ? `<span class="card__old-price">${formatPrice(product.oldPrice)}</span>`
      : '';

    return `
      <article class="card" style="animation-delay: ${index * 40}ms">
        <a href="product.html?id=${product.id}" class="card__image">
          <img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.remove()">
        </a>

        <div class="card__body">
          <h3 class="card__name"><a href="product.html?id=${product.id}">${escapeHtml(product.name)}</a></h3>

          <div class="rating">
            <span class="stars" style="--rating: ${product.rating}" aria-label="Рейтинг ${product.rating} з 5"></span>
            <span class="rating__value">${product.rating}</span>
          </div>

          <p class="card__desc">${escapeHtml(product.description)}</p>

          <div class="card__price">
            <span class="price">${formatPrice(product.price)}</span>
            ${oldPrice}
          </div>

          <button class="btn" type="button"
                  data-add-to-cart
                  data-id="${product.id}"
                  data-name="${escapeHtml(product.name)}"
                  data-price="${product.price}"
                  data-image="${escapeHtml(product.image)}">
            Додати до кошика
          </button>
        </div>
      </article>`;
  }

  // Сортування
  function sortProducts(list, mode) {
    const sorted = [...list];
    switch (mode) {
      case 'price-asc':  sorted.sort((a, b) => a.price - b.price); break;
      case 'price-desc': sorted.sort((a, b) => b.price - a.price); break;
      case 'rating':     sorted.sort((a, b) => b.rating - a.rating); break;
      case 'name':       sorted.sort((a, b) => a.name.localeCompare(b.name, 'uk')); break;
    }
    return sorted;
  }

  // Показати товари
  function render() {
    // Пошук за назвою, описом і виробником
    let list = searchRecords(PRODUCTS, query); // функція з app.js
    list = sortProducts(list, sortSelect.value);

    grid.innerHTML = list.map(renderCard).join('');
    emptyEl.hidden = list.length > 0;

    countEl.textContent = query
      ? `Результати за запитом «${query}»: ${countRecords(list)}`
      : `Товарів: ${countRecords(list)}`;
  }

  // Поки товари завантажуються з бази — показуємо текст
  showLoading(grid);
  countEl.textContent = '';
  try {
    await loadProducts();
  } catch (error) {
    showPageError(grid, error.message);
    return;
  }

  sortSelect.addEventListener('change', render);
  render();
});

// ====================================================================
// 8 ЗНИЖКИ  (раніше: assets/js/sale.js)
// ====================================================================
// ===== Сторінка знижок =====
// Показуємо товари з бази, у яких є oldPrice (стара ціна), від найбільшої знижки

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('sale-grid')) return; // на цій сторінці немає потрібних елементів, виходимо
  const grid = document.getElementById('sale-grid');
  const countEl = document.getElementById('sale-count');
  const emptyEl = document.getElementById('sale-empty');
  const maxEl = document.getElementById('sale-max');

  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatPrice = (value) => '$' + value.toFixed(2);

  // Знижка у відсотках і сума економії
  const percentOff = (p) => Math.round((1 - p.price / p.oldPrice) * 100);
  const saved = (p) => p.oldPrice - p.price;

  // Лише товари зі зниженою ціною, найбільша знижка першою (рахуємо після завантаження)
  const getSale = () => PRODUCTS
    .filter((p) => p.oldPrice && p.oldPrice > p.price)
    .sort((a, b) => percentOff(b) - percentOff(a));

  function renderCard(product, index) {
    return `
      <article class="card" style="animation-delay: ${index * 40}ms">
        <a href="product.html?id=${product.id}" class="card__image">
          <span class="card__discount">−${percentOff(product)}%</span>
          <img src="${product.image ? '../' + escapeHtml(product.image) : ''}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.remove()">
        </a>

        <div class="card__body">
          <h3 class="card__name"><a href="product.html?id=${product.id}">${escapeHtml(product.name)}</a></h3>

          <div class="rating">
            <span class="stars" style="--rating: ${product.rating}" aria-label="Рейтинг ${product.rating} з 5"></span>
            <span class="rating__value">${product.rating}</span>
          </div>

          <p class="card__desc">${escapeHtml(product.description)}</p>

          <div class="card__price">
            <span class="price">${formatPrice(product.price)}</span>
            <span class="card__old-price">${formatPrice(product.oldPrice)}</span>
          </div>
          <p class="card__save">Ви збережете ${formatPrice(saved(product))} (${percentOff(product)}%)</p>

          <button class="btn" type="button"
                  data-add-to-cart
                  data-id="${product.id}"
                  data-name="${escapeHtml(product.name)}"
                  data-price="${product.price}"
                  data-image="${escapeHtml(product.image)}">
            Додати до кошика
          </button>
        </div>
      </article>`;
  }

  // Поки товари завантажуються з бази — показуємо текст
  showLoading(grid);
  countEl.textContent = '';
  try {
    await loadProducts();
  } catch (error) {
    showPageError(grid, error.message);
    return;
  }

  const sale = getSale();
  grid.innerHTML = sale.map(renderCard).join('');
  emptyEl.hidden = sale.length > 0;
  countEl.textContent = sale.length ? `Товарів зі знижкою: ${sale.length}` : '';
  maxEl.textContent = sale.length ? `до −${percentOff(sale[0])}%` : '';
  maxEl.hidden = sale.length === 0;
});

// ====================================================================
// 9 ТОВАР  (раніше: assets/js/product.js)
// ====================================================================
// ===== Сторінка товару =====
// Товар беремо з бази за адресою product.html?id=<id із бази>
// Відгуки: приклади з REVIEWS + ті, що додав користувач (localStorage)

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('product-root')) return; // на цій сторінці немає потрібних елементів, виходимо
  const root = document.getElementById('product-root');
  const missingEl = document.getElementById('product-missing');
  const crumbName = document.getElementById('crumb-name');

  const id = new URLSearchParams(location.search).get('id'); // id — рядок із бази

  // Поки товар завантажується з бази — показуємо текст
  showLoading(root);
  try {
    await loadProducts();
  } catch (error) {
    showPageError(root, error.message);
    crumbName.textContent = 'Помилка';
    return;
  }
  const product = PRODUCTS.find((p) => p.id === id);

  if (!product) {
    root.innerHTML = '';
    missingEl.hidden = false;
    crumbName.textContent = 'Не знайдено';
    return;
  }

  document.title = `${product.name} — CAMPFIRE`;
  crumbName.textContent = product.name;

  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatPrice = (value) => '$' + value.toFixed(2);

  // ----- Відгуки -----
  const REVIEWS_KEY = 'campfire-reviews';

  function getUserReviews() {
    try {
      return JSON.parse(localStorage.getItem(REVIEWS_KEY)) || [];
    } catch {
      return [];
    }
  }

  function getReviews() {
    return [...getUserReviews(), ...REVIEWS]
      .filter((r) => r.productId === product.id || r.productName === product.name)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  function renderReviews() {
    const list = getReviews();
    const box = document.getElementById('reviews-list');
    document.getElementById('reviews-count').textContent = list.length ? `(${list.length})` : '';

    box.innerHTML = list.length
      ? list.map((r) => `
          <article class="review">
            <div class="review__top">
              <span class="review__author">${escapeHtml(r.author)}</span>
              <span class="review__date">${escapeHtml(r.date)}</span>
            </div>
            <span class="stars" style="--rating: ${r.rating}" aria-label="Оцінка ${r.rating} з 5"></span>
            <p>${escapeHtml(r.text)}</p>
          </article>`).join('')
      : '<p class="reviews__empty">Відгуків поки немає. Станьте першим!</p>';
  }

  // ----- Розмітка товару -----
  const oldPrice = product.oldPrice
    ? `<span class="product__old-price">${formatPrice(product.oldPrice)}</span>
       <span class="product__discount">−${Math.round((1 - product.price / product.oldPrice) * 100)}%</span>`
    : '';

  root.innerHTML = `
    <section class="product">
      <div class="product__image">
        <img src="${product.image ? '../' + escapeHtml(product.image) : ''}" alt="${escapeHtml(product.name)}" onerror="this.remove()">
      </div>

      <div class="product__info">
        <h1 class="product__name">${escapeHtml(product.name)}</h1>

        <div class="rating">
          <span class="stars" style="--rating: ${product.rating}" aria-label="Рейтинг ${product.rating} з 5"></span>
          <span class="rating__value">${product.rating}</span>
        </div>

        <div class="product__price">
          <span class="price">${formatPrice(product.price)}</span>
          ${oldPrice}
        </div>

        <p class="product__desc">${escapeHtml(product.description)}</p>
        <p class="product__maker">Виробник: <strong>${escapeHtml(product.manufacturer)}</strong></p>

        <div class="product__buy">
          <div class="qty">
            <button type="button" id="qty-minus" aria-label="Менше">−</button>
            <output id="qty-value">1</output>
            <button type="button" id="qty-plus" aria-label="Більше">+</button>
          </div>
          <button class="btn" type="button" id="add-btn">Додати до кошика</button>
        </div>
      </div>
    </section>

    <section class="reviews">
      <div class="reviews__head">
        <h2 class="section-title">Відгуки <span id="reviews-count"></span></h2>
      </div>
      <div class="reviews__list" id="reviews-list"></div>

      <form class="review-form" id="review-form">
        <h3>Залишити відгук</h3>
        <input name="author" placeholder="Ваше ім’я" maxlength="40" required>
        <select name="rating" aria-label="Оцінка">
          <option value="5">★★★★★ — відмінно</option>
          <option value="4">★★★★ — добре</option>
          <option value="3">★★★ — нормально</option>
          <option value="2">★★ — погано</option>
          <option value="1">★ — дуже погано</option>
        </select>
        <textarea name="text" placeholder="Ваш відгук" maxlength="500" required></textarea>
        <button class="btn" type="submit">Надіслати</button>
      </form>
    </section>`;

  // ----- Кількість і додавання в кошик -----
  let qty = 1;
  const qtyValue = document.getElementById('qty-value');
  const setQty = (n) => {
    qty = Math.min(20, Math.max(1, n));
    qtyValue.textContent = qty;
  };
  document.getElementById('qty-minus').addEventListener('click', () => setQty(qty - 1));
  document.getElementById('qty-plus').addEventListener('click', () => setQty(qty + 1));

  const addBtn = document.getElementById('add-btn');
  addBtn.addEventListener('click', () => {
    for (let i = 0; i < qty; i++) {
      addToCart({ id: product.id, name: product.name, price: product.price, image: product.image });
    }

    addBtn.textContent = '✓ Додано';
    addBtn.classList.add('is-added');
    setTimeout(() => {
      addBtn.textContent = 'Додати до кошика';
      addBtn.classList.remove('is-added');
    }, 1200);
  });

  // ----- Форма відгуку -----
  document.getElementById('review-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;

    const review = {
      productId: product.id,
      author: form.author.value.trim(),
      rating: Number(form.rating.value),
      text: form.text.value.trim(),
      date: new Date().toISOString().slice(0, 10),
    };
    if (!review.author || !review.text) return;

    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify([review, ...getUserReviews()]));
    } catch {
      // localStorage недоступний — відгук не збережеться після перезавантаження
    }

    form.reset();
    renderReviews();
  });

  renderReviews();
});

// ====================================================================
// 10 СТОРІНКА КОШИКА  (раніше: assets/js/cart-page.js)
// ====================================================================
// ===== Сторінка кошика =====
// Використовує функції з cart.js: getCart(), saveCart(), removeFromCart()


document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('cart-list')) return; // на цій сторінці немає потрібних елементів, виходимо
  const cartBox = document.getElementById('cart');
  const listEl = document.getElementById('cart-list');
  const emptyEl = document.getElementById('cart-empty');

  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatPrice = (value) => '$' + value.toFixed(2);

  // HTML одного товару
  function renderItem(item) {
    const image = item.image ? '../' + item.image : '';
    return `
      <article class="cart-item" data-id="${item.id}">
        <a href="product.html?id=${item.id}" class="cart-item__image">
          <img src="${escapeHtml(image)}" alt="${escapeHtml(item.name)}" onerror="this.remove()">
        </a>

        <div>
          <a href="product.html?id=${item.id}" class="cart-item__name">${escapeHtml(item.name)}</a>
          <p class="cart-item__price">${formatPrice(item.price)} за шт.</p>
        </div>

        <div class="qty">
          <button type="button" data-action="minus" aria-label="Менше">−</button>
          <output>${item.quantity}</output>
          <button type="button" data-action="plus" aria-label="Більше">+</button>
        </div>

        <div class="cart-item__total">${formatPrice(item.price * item.quantity)}</div>

        <button type="button" class="cart-item__remove" data-action="remove" aria-label="Видалити товар">✕</button>
      </article>`;
  }

  // Перемалювати кошик
  function render() {
    const cart = getCart();

    cartBox.hidden = cart.length === 0;
    emptyEl.hidden = cart.length !== 0;
    listEl.innerHTML = cart.map(renderItem).join('');
    // Анімація появи лише при першому показі, а не при кожному кліку
    setTimeout(() => listEl.classList.add('is-static'), 500);

    // Підсумок
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = subtotal >= FREE_SHIPPING_FROM || subtotal === 0 ? 0 : SHIPPING_PRICE;

    document.getElementById('summary-count').textContent = count;
    document.getElementById('summary-subtotal').textContent = formatPrice(subtotal);
    document.getElementById('summary-shipping').textContent = shipping ? formatPrice(shipping) : 'Безкоштовно';
    document.getElementById('cart-total').textContent = formatPrice(subtotal + shipping);

    document.getElementById('summary-hint').textContent = subtotal > 0 && shipping
      ? `Додайте ще на ${formatPrice(FREE_SHIPPING_FROM - subtotal)} — і доставка буде безкоштовною`
      : '';
  }

  // Кліки по кнопках товару (+, −, видалити)
  listEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    const id = button.closest('.cart-item').dataset.id; // id — рядок із бази
    const cart = getCart();
    const item = cart.find((i) => i.id === id);
    if (!item) return;

    switch (button.dataset.action) {
      case 'plus':
        item.quantity = Math.min(20, item.quantity + 1);
        break;
      case 'minus':
        item.quantity = Math.max(1, item.quantity - 1);
        break;
      case 'remove':
        removeFromCart(id);
        render();
        return;
    }

    saveCart(cart);
    render();
  });

  // Очистити кошик
  document.getElementById('clear-cart').addEventListener('click', () => {
    if (confirm('Видалити всі товари з кошика?')) {
      saveCart([]);
      render();
    }
  });

  render();
});

// ====================================================================
// 11 КОНТАКТИ  (раніше: assets/js/contacts.js)
// ====================================================================
// ===== Сторінка контактів: форма зворотного зв'язку =====
// Перевіряє поля й показує повідомлення про успіх.
// Повідомлення зберігаються в localStorage (поки немає сервера).
// Щоб надсилати на пошту, у функції submitMessage() замініть збереження на fetch() до вашого сервера.

const MESSAGES_KEY = 'campfire-messages';

document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('feedback-form')) return; // на цій сторінці немає потрібних елементів, виходимо
  const form = document.getElementById('feedback-form');
  const successEl = document.getElementById('form-success');

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // Правила перевірки: повертають текст помилки або порожній рядок
  const rules = {
    name: (v) => (v.length < 2 ? 'Введіть ім’я (мінімум 2 символи)' : ''),
    email: (v) => (!EMAIL_RE.test(v) ? 'Введіть коректну електронну пошту' : ''),
    message: (v) => (v.length < 10 ? 'Повідомлення занадто коротке (мінімум 10 символів)' : ''),
  };

  function showError(field, text) {
    form.querySelector(`[data-error="${field}"]`).textContent = text;
    form.elements[field].closest('.field').classList.toggle('has-error', Boolean(text));
  }

  function validate() {
    let valid = true;
    for (const field of Object.keys(rules)) {
      const error = rules[field](form.elements[field].value.trim());
      showError(field, error);
      if (error) valid = false;
    }
    return valid;
  }

  // Збереження повідомлення
  function submitMessage(data) {
    try {
      const all = JSON.parse(localStorage.getItem(MESSAGES_KEY)) || [];
      all.push({ ...data, date: new Date().toISOString() });
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(all));
    } catch {
      // localStorage недоступний — просто показуємо успіх
    }
  }

  // Прибираємо помилку, коли людина починає виправляти поле
  form.addEventListener('input', (event) => {
    const field = event.target.name;
    if (rules[field]) showError(field, '');
    successEl.hidden = true;
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validate()) return;

    submitMessage({
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim(),
    });

    form.reset();
    successEl.hidden = false;
  });
});

// ====================================================================
// 12 ОПЛАТА  (раніше: assets/js/checkout.js)
// ====================================================================
// ===== Доставка й оплата =====
// Показує товари з кошика, рахує суму з доставкою та промокодом,
// перевіряє дані доставки й оформлює замовлення.
// Використовує функції з cart.js: getCart(), saveCart()


// Промокоди беремо з app.js: їх же знає db.js, який перераховує замовлення
const PROMO_CODES = ORDER_PROMO_CODES;

// Записує замовлення в колекцію orders у MongoDB (через window.api.ordersCreate).
// Надсилаємо лише те, що ввів покупець, і пари «id + кількість».
// Ціни й суми сторінка НЕ надсилає: db.js бере ціни з колекції products і рахує сам.
// Повертає { number, total } або кидає помилку з текстом від бази.
async function saveOrderToDb(order) {
  return callApi('ordersCreate', {
    customer: order.customer,
    payment: order.payment,
    promoCode: order.promoCode,
    items: order.items.map(({ id, quantity }) => ({ id, quantity })),
  });
}

document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('checkout-form')) return; // на цій сторінці немає потрібних елементів, виходимо
  const form = document.getElementById('checkout-form');
  const emptyEl = document.getElementById('checkout-empty');
  const doneEl = document.getElementById('checkout-done');
  const listEl = document.getElementById('order-list');
  const promoInput = document.getElementById('promo-input');
  const promoMsg = document.getElementById('promo-msg');

  let discountPercent = 0;
  let promoCode = '';

  const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const formatPrice = (value) => '$' + value.toFixed(2);

  const cart = getCart();

  // Якщо кошик порожній — показуємо повідомлення замість форми
  if (cart.length === 0) {
    form.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  // ----- Список товарів -----
  listEl.innerHTML = cart.map((item) => `
    <li class="order-item">
      <div class="order-item__image">
        <img src="${item.image ? '../' + escapeHtml(item.image) : ''}" alt="" onerror="this.remove()">
      </div>
      <div class="order-item__info">
        <div class="order-item__name">${escapeHtml(item.name)}</div>
        <div class="order-item__qty">${item.quantity} × ${formatPrice(item.price)}</div>
      </div>
      <div class="order-item__price">${formatPrice(item.price * item.quantity)}</div>
    </li>`).join('');

  // ----- Підсумок -----
  function getTotals() {
    // Та сама функція з app.js, за якою суму потім перераховує db.js
    return calcOrderTotals(cart, discountPercent);
  }

  function renderTotals() {
    const t = getTotals();
    document.getElementById('sum-subtotal').textContent = formatPrice(t.subtotal);
    document.getElementById('sum-discount').textContent = '−' + formatPrice(t.discount);
    document.getElementById('sum-discount-row').hidden = t.discount === 0;
    document.getElementById('sum-shipping').textContent = t.shipping ? formatPrice(t.shipping) : 'Безкоштовно';
    document.getElementById('order-total').textContent = formatPrice(t.total);
  }

  // ----- Промокод -----
  function applyPromo() {
    const code = promoInput.value.trim().toUpperCase();
    promoMsg.className = 'promo__msg';

    if (!code) {
      promoMsg.textContent = 'Введіть промокод';
      promoMsg.classList.add('is-error');
      return;
    }

    if (PROMO_CODES[code]) {
      discountPercent = PROMO_CODES[code];
      promoCode = code;
      promoMsg.textContent = `Промокод застосовано: −${discountPercent}%`;
      promoMsg.classList.add('is-ok');
    } else {
      discountPercent = 0;
      promoCode = '';
      promoMsg.textContent = 'Такого промокоду не існує';
      promoMsg.classList.add('is-error');
    }
    renderTotals();
  }

  document.getElementById('promo-apply').addEventListener('click', applyPromo);
  promoInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault(); // щоб Enter не відправляв усю форму
      applyPromo();
    }
  });

  // ----- Перевірка даних доставки -----
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const rules = {
    fullname: (v) => (v.length < 3 ? 'Введіть ім’я та прізвище' : ''),
    phone: (v) => (v.replace(/\D/g, '').length < 10 ? 'Введіть коректний номер телефону' : ''),
    email: (v) => (!EMAIL_RE.test(v) ? 'Введіть коректну електронну пошту' : ''),
    city: (v) => (v.length < 2 ? 'Вкажіть місто' : ''),
    address: (v) => (v.length < 5 ? 'Вкажіть адресу або відділення' : ''),
  };

  // ----- Дані картки (лише для Visa та Mastercard) -----
  const cardBox = document.getElementById('card-fields');
  const paymentMethod = () => form.elements.payment.value;
  const isCardPayment = () => ['Visa', 'Mastercard'].includes(paymentMethod());

  // Перевірка номера за алгоритмом Луна (відсіює випадково набрані номери)
  function luhnValid(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      let n = Number(digits[digits.length - 1 - i]);
      if (i % 2 === 1) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      sum += n;
    }
    return sum % 10 === 0;
  }

  const isVisa = (d) => d.startsWith('4');
  const isMastercard = (d) => {
    const two = Number(d.slice(0, 2));
    const four = Number(d.slice(0, 4));
    return (two >= 51 && two <= 55) || (four >= 2221 && four <= 2720);
  };

  const cardRules = {
    cardname: (v) => (v.length < 3 ? 'Введіть ім’я, як на картці' : ''),
    cardnumber: (v) => {
      const d = v.replace(/\D/g, '');
      if (d.length !== 16 || !luhnValid(d)) return 'Введіть коректний номер картки (16 цифр)';
      if (paymentMethod() === 'Visa' && !isVisa(d)) return 'Цей номер не належить Visa';
      if (paymentMethod() === 'Mastercard' && !isMastercard(d)) return 'Цей номер не належить Mastercard';
      return '';
    },
    cardexp: (v) => {
      const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(v);
      if (!m) return 'Формат: ММ/РР';
      // картка діє до кінця вказаного місяця
      const expired = new Date(2000 + Number(m[2]), Number(m[1]), 1) <= new Date();
      return expired ? 'Термін дії картки минув' : '';
    },
    cardcvv: (v) => (!/^\d{3}$/.test(v) ? '3 цифри' : ''),
  };

  const allRules = { ...rules, ...cardRules };

  // Показуємо поля картки лише для Visa / Mastercard
  function toggleCardFields() {
    cardBox.hidden = !isCardPayment();
  }
  form.querySelectorAll('input[name="payment"]').forEach((radio) =>
    radio.addEventListener('change', toggleCardFields)
  );
  toggleCardFields();

  // Автоформатування: номер — групами по 4, термін — ММ/РР, CVV — лише цифри
  form.elements.cardnumber.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  });
  form.elements.cardexp.addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 4);
    e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
  });
  form.elements.cardcvv.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
  });

  function showError(field, text) {
    form.querySelector(`[data-error="${field}"]`).textContent = text;
    form.elements[field].closest('.field').classList.toggle('has-error', Boolean(text));
  }

  form.addEventListener('input', (event) => {
    if (allRules[event.target.name]) showError(event.target.name, '');
  });

  // ----- Оформлення замовлення -----
  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    let valid = true;
    let firstBad = null;
    const activeRules = isCardPayment() ? allRules : rules;
    for (const field of Object.keys(activeRules)) {
      const error = activeRules[field](form.elements[field].value.trim());
      showError(field, error);
      if (error && valid) firstBad = form.elements[field];
      if (error) valid = false;
    }
    if (!valid) {
      firstBad.focus();
      return;
    }

    const order = {
      customer: {
        fullname: form.elements.fullname.value.trim(),
        phone: form.elements.phone.value.trim(),
        email: form.elements.email.value.trim(),
        city: form.elements.city.value.trim(),
        address: form.elements.address.value.trim(),
      },
      payment: form.elements.payment.value,
      promoCode,
      items: cart,
    };

    // Блокуємо кнопку, щоб замовлення не відправилось двічі
    const payBtn = document.getElementById('pay-btn');
    payBtn.disabled = true;

    const orderError = document.getElementById('order-error');
    orderError.hidden = true;

    // Записуємо замовлення в MongoDB
    let saved;
    try {
      saved = await saveOrderToDb(order);
    } catch (error) {
      // Не вдалося: кошик не чистимо, покупець може виправити дані й спробувати ще раз
      orderError.textContent = error.message;
      orderError.hidden = false;
      payBtn.disabled = false;
      return;
    }

    saveCart([]); // очищаємо кошик
    form.hidden = true;
    document.getElementById('order-number').textContent = saved.number; // номер видала база
    doneEl.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  renderTotals();
});
