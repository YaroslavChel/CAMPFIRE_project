// ====================================================================
// CAMPFIRE — app.js: проста логіка роботи із записами (товарами)
// ====================================================================
// Усі функції "чисті": вони отримують дані як параметри й повертають
// результат. Вони НЕ звертаються до document, НЕ змінюють сторінку
// і НЕ змінюють масив, який їм передали (замість цього повертають новий).
//
// "Запис" — це об'єкт товару з PRODUCTS у renderer.js. Кожен запис має
// поле id; назва — name; ціна — price (число).
//
// Підключається у HTML ПЕРЕД renderer.js (див. інструкцію).
// Назви функцій і констант підібрані так, щоб не збігатися з тими,
// що вже є в renderer.js (інакше браузер видасть помилку).
// ====================================================================

// Максимальна довжина назви запису (за вимогою завдання)
const RECORD_NAME_MAX_LENGTH = 50;

// Поля запису, у яких шукаємо слово (так само, як зараз шукає каталог)
const RECORD_SEARCH_FIELDS = ['name', 'description', 'manufacturer'];

// --------------------------------------------------------------------
// 1) ПОШУК
// Шукає слово в назві, описі та виробнику, не зважаючи на регістр.
// Параметри: records — масив записів, word — слово для пошуку.
// Повертає: НОВИЙ масив записів, які містять слово.
// Якщо слово порожнє — повертає всі записи (копію масиву).
// --------------------------------------------------------------------
function searchRecords(records, word) {
  if (!Array.isArray(records)) return [];

  const query = String(word ?? '').trim().toLowerCase();
  if (!query) return [...records];

  return records.filter((record) => {
    // Склеюємо потрібні поля в один рядок (відсутнє поле = порожній рядок)
    const text = RECORD_SEARCH_FIELDS
      .map((field) => (record[field] == null ? '' : String(record[field])))
      .join(' ')
      .toLowerCase();
    return text.includes(query);
  });
}

// --------------------------------------------------------------------
// 5) ПЕРЕВІРКА (описана раніше за "додавання", бо додавання її викликає)
// Правила: назва не порожня і не довша за 50 символів;
// ціна (якщо вона є) — число більше нуля.
// Пробіли на початку й в кінці назви не враховуються.
// Параметр: record — об'єкт запису.
// Повертає: { valid: true/false, errors: [тексти помилок] }
// Увага: ціна має бути саме числом (12.5), а не рядком ("12.5") —
// якщо береш її з поля форми, спершу перетвори через Number().
// --------------------------------------------------------------------
function validateRecord(record) {
  const errors = [];

  if (record === null || typeof record !== 'object') {
    return { valid: false, errors: ['Запис має бути об’єктом'] };
  }

  // Назва
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (name.length === 0) {
    errors.push('Назва не може бути порожньою');
  } else if (name.length > RECORD_NAME_MAX_LENGTH) {
    errors.push(`Назва не може бути довшою за ${RECORD_NAME_MAX_LENGTH} символів`);
  }

  // Ціна (перевіряємо, лише якщо вона передана)
  if (record.price !== undefined && record.price !== null) {
    const isPositiveNumber =
      typeof record.price === 'number' && Number.isFinite(record.price) && record.price > 0;
    if (!isPositiveNumber) {
      errors.push('Ціна має бути числом більше нуля');
    }
  }

  return { valid: errors.length === 0, errors };
}

// --------------------------------------------------------------------
// 2) ДОДАВАННЯ
// Спершу перевіряє запис (validateRecord). Якщо все гаразд — створює
// новий запис з новим унікальним id (найбільший id + 1) і додає в кінець.
// Параметри: records — поточний масив, newRecord — запис без id
// (якщо id вказано — він ігнорується).
// Повертає: { ok, records, errors }
//   ok      — true, якщо запис додано;
//   records — НОВИЙ масив (або старий без змін, якщо запис не пройшов перевірку);
//   errors  — список помилок (порожній, якщо все добре).
// --------------------------------------------------------------------
function addRecord(records, newRecord) {
  const list = Array.isArray(records) ? records : [];

  const check = validateRecord(newRecord);
  if (!check.valid) {
    return { ok: false, records: list, errors: check.errors };
  }

  // Новий id: більший за всі наявні (для порожнього списку буде 1)
  const maxId = list.reduce(
    (max, record) => (typeof record.id === 'number' && record.id > max ? record.id : max),
    0
  );

  const created = { ...newRecord, id: maxId + 1, name: newRecord.name.trim() };

  return { ok: true, records: [...list, created], errors: [] };
}

// --------------------------------------------------------------------
// 3) ВИДАЛЕННЯ
// Параметри: records — масив записів, id — id запису, який треба видалити.
// Повертає: НОВИЙ масив без запису з таким id.
// Якщо такого id немає — повертає копію масиву без змін.
// Увага: id порівнюється строго, тобто 3 і "3" — це різні значення.
// --------------------------------------------------------------------
function removeRecord(records, id) {
  if (!Array.isArray(records)) return [];
  return records.filter((record) => record.id !== id);
}

// --------------------------------------------------------------------
// 4) ПІДСУМОК
// Рахує кількість записів (це відповідає лічильнику "Товарів: N"
// у каталозі). Суму цін для каталогу не рахуємо: сума цін усіх товарів
// магазину не має практичного сенсу. Підсумок кошика вже є в renderer.js.
// Параметр: records — масив записів.
// Повертає: число — кількість записів.
// --------------------------------------------------------------------
function countRecords(records) {
  return Array.isArray(records) ? records.length : 0;
}

// ====================================================================
// ЗАМОВЛЕННЯ  (власна функція: кошик → запис у колекцію orders)
// ====================================================================
// Чисті функції: рахують суми, перевіряють дані з вікна й збирають документ
// замовлення. Ними користуються і renderer.js (підсумок на екрані), і db.js
// (запис у MongoDB), тому суми на екрані й у базі рахуються однаково.

const ORDER_FREE_SHIPPING_FROM = 35;  // безкоштовна доставка від $35
const ORDER_SHIPPING_PRICE = 4;       // вартість доставки, якщо сума менша
const ORDER_PROMO_CODES = { CAMPFIRE10: 10, WELCOME5: 5 }; // знижка у відсотках
const ORDER_PAYMENTS = ['Mastercard', 'Visa', 'Apple Pay', 'Google Pay'];
const ORDER_MAX_QUANTITY = 20;        // максимум одного товару (як у кошику)
const ORDER_MAX_ITEMS = 50;           // максимум різних товарів у замовленні
const ORDER_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// --------------------------------------------------------------------
// Заокруглення до копійок (щоб не було 16.990000000000002)
// --------------------------------------------------------------------
function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

// --------------------------------------------------------------------
// Підсумок замовлення.
// Параметри: lines — масив { price, quantity }, discountPercent — знижка від промокоду.
// Повертає: { subtotal, discount, shipping, total }.
// --------------------------------------------------------------------
function calcOrderTotals(lines, discountPercent) {
  const list = Array.isArray(lines) ? lines : [];
  const percent = Number(discountPercent) > 0 ? Number(discountPercent) : 0;

  const subtotal = roundMoney(list.reduce((sum, line) => sum + line.price * line.quantity, 0));
  const discount = Math.round(subtotal * percent) / 100;
  const afterDiscount = subtotal - discount;
  const shipping = afterDiscount >= ORDER_FREE_SHIPPING_FROM ? 0 : ORDER_SHIPPING_PRICE;

  return { subtotal, discount, shipping, total: roundMoney(afterDiscount + shipping) };
}

// --------------------------------------------------------------------
// Перевірка замовлення, яке прийшло з вікна.
// Параметр: input — об'єкт { customer, payment, promoCode, items: [{ id, quantity }] }.
// Повертає: { valid, errors, value }, де value — ОЧИЩЕНА копія лише з дозволеними
// полями (усе зайве, що прийшло з вікна, відкидається).
// --------------------------------------------------------------------
function validateOrderInput(input) {
  const errors = [];

  if (input === null || typeof input !== 'object') {
    return { valid: false, errors: ['Замовлення має бути об’єктом'], value: null };
  }

  // Рядок із поля форми: обрізаємо пробіли; не рядок = порожньо
  const text = (v) => (typeof v === 'string' ? v.trim() : '');

  // Дані покупця
  const source = input.customer !== null && typeof input.customer === 'object' ? input.customer : {};
  const customer = {
    fullname: text(source.fullname),
    phone: text(source.phone),
    email: text(source.email),
    city: text(source.city),
    address: text(source.address),
  };
  if (customer.fullname.length < 3 || customer.fullname.length > 100) errors.push('Ім’я та прізвище: від 3 до 100 символів');
  if (customer.phone.replace(/\D/g, '').length < 10 || customer.phone.length > 30) errors.push('Телефон: щонайменше 10 цифр');
  if (!ORDER_EMAIL_RE.test(customer.email) || customer.email.length > 100) errors.push('Електронна пошта: некоректна адреса');
  if (customer.city.length < 2 || customer.city.length > 60) errors.push('Місто: від 2 до 60 символів');
  if (customer.address.length < 5 || customer.address.length > 200) errors.push('Адреса: від 5 до 200 символів');

  // Спосіб оплати
  const payment = text(input.payment);
  if (!ORDER_PAYMENTS.includes(payment)) errors.push('Спосіб оплати: оберіть зі списку');

  // Промокод: порожній або відомий
  const promoCode = text(input.promoCode).toUpperCase();
  if (promoCode && !Object.prototype.hasOwnProperty.call(ORDER_PROMO_CODES, promoCode)) {
    errors.push('Такого промокоду не існує');
  }

  // Товари: лише id (24 символи 0-9 a-f) і кількість; однакові id складаємо
  const items = [];
  if (!Array.isArray(input.items) || input.items.length === 0) {
    errors.push('Кошик порожній');
  } else if (input.items.length > ORDER_MAX_ITEMS) {
    errors.push(`У замовленні не більше ${ORDER_MAX_ITEMS} товарів`);
  } else {
    for (const row of input.items) {
      const id = row !== null && typeof row === 'object' ? row.id : undefined;
      const quantity = row !== null && typeof row === 'object' ? row.quantity : undefined;

      if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
        errors.push('Некоректний id товару');
        break;
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        errors.push('Кількість товару: ціле число від 1');
        break;
      }
      const existing = items.find((item) => item.id === id);
      if (existing) existing.quantity += quantity;
      else items.push({ id, quantity });
    }
    if (items.some((item) => item.quantity > ORDER_MAX_QUANTITY)) {
      errors.push(`Кількість одного товару — не більше ${ORDER_MAX_QUANTITY}`);
    }
  }

  if (errors.length > 0) return { valid: false, errors, value: null };
  return { valid: true, errors: [], value: { customer, payment, promoCode, items } };
}

// --------------------------------------------------------------------
// Збирає документ замовлення для колекції orders.
// Параметри: value — результат validateOrderInput; products — товари з бази
// ({ id, name, price }); number — номер замовлення; createdAt — дата.
// Ціни беруться з products, а не з вікна. Поля — зі SPEC.md.
// Повертає: { ok, errors, order }.
// --------------------------------------------------------------------
function buildOrderDocument(value, products, number, createdAt) {
  const list = Array.isArray(products) ? products : [];
  const errors = [];

  const items = value.items.map((row) => {
    const product = list.find((p) => p.id === row.id);
    if (!product) {
      errors.push('Одного з товарів немає в базі. Видаліть його з кошика й спробуйте ще раз');
      return null;
    }
    return { id: product.id, name: product.name, price: product.price, quantity: row.quantity };
  });
  if (errors.length > 0) return { ok: false, errors: [errors[0]], order: null };

  const percent = value.promoCode ? ORDER_PROMO_CODES[value.promoCode] : 0;
  const totals = calcOrderTotals(items, percent);

  return {
    ok: true,
    errors: [],
    order: {
      number,
      fullname: value.customer.fullname,
      phone: value.customer.phone,
      email: value.customer.email,
      city: value.customer.city,
      address: value.customer.address,
      payment: value.payment,
      promo_code: value.promoCode || null,
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping: totals.shipping,
      total: totals.total,
      created_at: createdAt,
    },
  };
}

// У браузері об'єкта module немає, тому цей рядок там нічого не робить.
// У Node.js (db.js) він дозволяє підключити ці функції через require.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calcOrderTotals, validateOrderInput, buildOrderDocument };
}
