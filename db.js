// db.js — робота з локальною базою MongoDB (виконується в головному процесі Electron)
const { MongoClient, ObjectId } = require('mongodb');
const { randomInt } = require('crypto');
// Чисті функції з app.js: перевірка замовлення й підрахунок сум (їх же використовує вікно)
const { validateOrderInput, buildOrderDocument } = require('./assets/js/app.js');

// ---- Налаштування ----
const URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = 'campfire_app'; // назва бази (латиницею, без пробілів)
const ITEMS = 'products';       // колекція 1: товари магазину
const HISTORY = 'history';      // колекція 2: історія дій (що і коли робили в програмі)
const ORDERS = 'orders';        // колекція 3: замовлення з кошика

let client = null;
let db = null;

// Підключення до бази. Виконується один раз, далі повертає готове з'єднання
async function connect() {
  if (db) return db;
  try {
    client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    db = client.db(DB_NAME);
  } catch (err) {
    client = null;
    db = null;
    throw new Error('Не вдалося підключитися до MongoDB. Перевірте, що служба запущена. (' + err.message + ')');
  }
  await seed();
  return db;
}

// Тестові дані: 12 товарів зі специфікації. Додаються, лише якщо колекція порожня
async function seed() {
  const items = db.collection(ITEMS);
  if ((await items.countDocuments()) === 0) {
    const docs = [
      { name: 'Колода гральних карт Classic', description: 'Преміальна колода з 54 карт для покеру та фокусів', price: 12.99, oldPrice: null,  rating: 4.7, manufacturer: 'Bicycle',       image: 'assets/images/products/classic-deck.jpg' },
      { name: 'Набір кісток D20',             description: '7 поліедричних кісток для рольових ігор',          price: 9.50,  oldPrice: 14.00, rating: 4.9, manufacturer: 'Chessex',       image: 'assets/images/products/d20-set.jpg' },
      { name: 'Каркасон',                     description: 'Класична гра з будівництва середньовічних міст',    price: 29.99, oldPrice: null,  rating: 4.8, manufacturer: 'Hans im Glück', image: 'assets/images/products/carcassonne.jpg' },
      { name: 'Катан',                        description: 'Торгуй, будуй і стань володарем острова',           price: 44.00, oldPrice: 52.00, rating: 4.8, manufacturer: 'Kosmos',        image: 'assets/images/products/catan.jpg' },
      { name: 'Uno',                          description: 'Швидка карткова гра для всієї родини',              price: 7.99,  oldPrice: null,  rating: 4.5, manufacturer: 'Mattel',        image: 'assets/images/products/uno.jpg' },
      { name: 'Dixit',                        description: 'Гра з ілюстраціями про уяву та асоціації',          price: 34.50, oldPrice: null,  rating: 4.7, manufacturer: 'Libellud',      image: 'assets/images/products/dixit.jpg' },
      { name: 'Монополія',                    description: 'Легендарна економічна гра для компанії',            price: 32.00, oldPrice: 39.99, rating: 4.4, manufacturer: 'Hasbro',        image: 'assets/images/products/monopoly.jpg' },
      { name: 'Мафія. Подарункове видання',   description: 'Гра для великої компанії з 8–20 гравців',           price: 18.90, oldPrice: null,  rating: 4.6, manufacturer: 'Rozum',         image: 'assets/images/products/mafia.jpg' },
      { name: 'Pandemic',                     description: 'Кооперативна гра: врятуйте світ від епідемій',      price: 39.00, oldPrice: null,  rating: 4.8, manufacturer: 'Z-Man Games',   image: 'assets/images/products/pandemic.jpg' },
      { name: 'Шахи дерев\'яні',              description: 'Складана дошка з фігурами з натурального дерева',   price: 27.50, oldPrice: 33.00, rating: 4.6, manufacturer: 'Wegiel',        image: 'assets/images/products/chess.jpg' },
      { name: 'Колода Tarot Classic',         description: '78 карт Таро для колекціонерів',                    price: 15.99, oldPrice: null,  rating: 4.5, manufacturer: 'US Games',      image: 'assets/images/products/tarot.jpg' },
      { name: 'Jenga',                        description: 'Вежа з блоків: хто рухнув — той програв',           price: 14.00, oldPrice: null,  rating: 4.3, manufacturer: 'Hasbro',        image: 'assets/images/products/jenga.jpg' }
    ].map((doc) => ({ ...doc, created_at: new Date() }));
    await items.insertMany(docs);
  }

  // Номер замовлення не повинен повторюватися
  await db.collection(ORDERS).createIndex({ number: 1 }, { unique: true });
}

// Перевірка даних із вікна. Невалідні дані = помилка українською.
// Поля товару — зі SPEC.md: name, description, price, oldPrice, rating, manufacturer, image
function cleanItem(data) {
  if (typeof data !== 'object' || data === null) throw new Error('Некоректні дані');
  const { name, description = '', price, oldPrice = null, rating = 0, manufacturer = '', image = '' } = data;

  if (typeof name !== 'string' || name.trim() === '' || name.length > 50) {
    throw new Error('Назва: непорожній текст до 50 символів');
  }
  if (typeof description !== 'string' || description.length > 500) {
    throw new Error('Опис: текст до 500 символів');
  }
  if (typeof price !== 'number' || !(price > 0)) {
    throw new Error('Ціна: число більше нуля');
  }
  // Стара ціна необов'язкова (null = знижки немає), а якщо є — більша за поточну
  if (oldPrice !== null && (typeof oldPrice !== 'number' || !(oldPrice > price))) {
    throw new Error('Стара ціна: порожньо або число більше за ціну');
  }
  if (typeof rating !== 'number' || !(rating >= 0 && rating <= 5)) {
    throw new Error('Рейтинг: число від 0 до 5');
  }
  if (typeof manufacturer !== 'string' || manufacturer.length > 50) {
    throw new Error('Виробник: текст до 50 символів');
  }
  if (typeof image !== 'string' || image.length > 200) {
    throw new Error('Зображення: шлях до файлу до 200 символів');
  }

  // Беремо лише дозволені поля: інші, що надійшли з вікна, ігноруємо
  return { name: name.trim(), description, price, oldPrice, rating, manufacturer, image };
}

// id приходить рядком; перевіряємо формат і перетворюємо на ObjectId
function toObjectId(id) {
  if (typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new Error('Некоректний id');
  }
  return new ObjectId(id);
}

// У вікно віддаємо id як рядок
function out(doc) {
  const { _id, ...rest } = doc;
  return { id: String(_id), ...rest };
}

// ---- Колекція 1: товари ----
async function listItems() {
  const d = await connect();
  const docs = await d.collection(ITEMS).find({}).sort({ name: 1 }).toArray();
  return docs.map(out);
}

async function createItem(data) {
  const d = await connect();
  const doc = { ...cleanItem(data), created_at: new Date() };
  const res = await d.collection(ITEMS).insertOne(doc);
  return out({ _id: res.insertedId, ...doc });
}

async function updateItem(id, data) {
  const d = await connect();
  const res = await d.collection(ITEMS).updateOne(
    { _id: toObjectId(id) },
    { $set: cleanItem(data) }
  );
  if (res.matchedCount === 0) throw new Error('Запис не знайдено');
  return { id };
}

async function removeItem(id) {
  const d = await connect();
  const res = await d.collection(ITEMS).deleteOne({ _id: toObjectId(id) });
  if (res.deletedCount === 0) throw new Error('Запис не знайдено');
  return { id };
}

// ---- Колекція 2: історія дій ----
async function addHistory(action) {
  const d = await connect();
  if (typeof action !== 'string' || action.trim() === '' || action.length > 100) {
    throw new Error('Дія: непорожній текст до 100 символів');
  }
  const doc = { action: action.trim(), created_at: new Date() };
  const res = await d.collection(HISTORY).insertOne(doc);
  return out({ _id: res.insertedId, ...doc });
}

async function listHistory() {
  const d = await connect();
  const docs = await d.collection(HISTORY).find({}).sort({ created_at: -1 }).limit(50).toArray();
  return docs.map(out);
}

// ---- Колекція 3: замовлення ----

// Номер замовлення, наприклад CF-7K2M9QXA (без схожих символів 0/O, 1/I)
function makeOrderNumber() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let number = 'CF-';
  for (let i = 0; i < 8; i++) number += alphabet[randomInt(alphabet.length)];
  return number;
}

// Створити замовлення. Вікно надсилає лише контакти, оплату, промокод і пари
// { id, quantity }. Ціни й суми ми беремо з колекції products і рахуємо тут самі.
async function createOrder(data) {
  const d = await connect();

  // 1) Перевірка й очищення даних із вікна (app.js)
  const check = validateOrderInput(data);
  if (!check.valid) throw new Error(check.errors.join('. '));

  // 2) Шукаємо товари в базі за перевіреними id (у запит іде лише масив ObjectId)
  const ids = check.value.items.map((item) => toObjectId(item.id));
  const found = await d.collection(ITEMS).find({ _id: { $in: ids } }).toArray();

  // 3) Збираємо документ із цінами з бази (app.js)
  const built = buildOrderDocument(check.value, found.map(out), makeOrderNumber(), new Date());
  if (!built.ok) throw new Error(built.errors.join('. '));

  // 4) Записуємо в колекцію orders
  await d.collection(ORDERS).insertOne(built.order);
  return { number: built.order.number, total: built.order.total };
}

// Закрити з'єднання (викликається при виході з програми)
async function close() {
  if (client) await client.close();
  client = null;
  db = null;
}

module.exports = {
  connect, close,
  listItems, createItem, updateItem, removeItem,
  addHistory, listHistory,
  createOrder
};
