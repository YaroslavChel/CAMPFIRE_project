// ===== Простий сервер CAMPFIRE =====
// 1) Показує сайт за адресою http://localhost:3000
// 2) Приймає замовлення (POST /api/orders) і дописує їх у файл backend/orders.json
//
// Запуск:  node backend/server.js      (потрібен Node.js, інші пакети не потрібні)

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const ROOT = path.join(__dirname, '..');              // папка campfire (корінь сайту)
const BACKEND = __dirname;                            // папка backend — її НЕ віддаємо в браузер
const ORDERS_FILE = path.join(BACKEND, 'orders.json');

const PAYMENT_METHODS = ['Mastercard', 'Visa', 'Apple Pay', 'Google Pay'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// ---------- Файл із замовленнями ----------
function readOrders() {
  try {
    return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
  } catch {
    return []; // файлу ще немає або він порожній
  }
}

function writeOrders(orders) {
  // Спочатку пишемо у тимчасовий файл, потім перейменовуємо —
  // так файл із замовленнями не пошкодиться, якщо щось піде не так посеред запису.
  const tmp = ORDERS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(orders, null, 2), 'utf8');
  fs.renameSync(tmp, ORDERS_FILE);
}

// ---------- Перевірка замовлення ----------
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : NaN);

// Повертає «чисте» замовлення (лише дозволені поля) або null, якщо дані неправильні.
// Дані картки сюди не потрапляють взагалі — беремо тільки перелічені поля.
function cleanOrder(body) {
  if (!body || typeof body !== 'object') return null;

  const c = body.customer || {};
  const customer = {
    fullname: text(c.fullname, 80),
    phone: text(c.phone, 20),
    email: text(c.email, 100),
    city: text(c.city, 60),
    address: text(c.address, 150),
  };
  if (Object.values(customer).some((v) => !v)) return null;

  if (!PAYMENT_METHODS.includes(body.payment)) return null;

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) return null;
  const items = [];
  for (const i of body.items) {
    const item = { id: num(i.id), name: text(i.name, 120), price: num(i.price), quantity: num(i.quantity) };
    if (!item.name || !(item.price >= 0) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return null;
    items.push(item);
  }

  const t = body.totals || {};
  const totals = { subtotal: num(t.subtotal), discount: num(t.discount), shipping: num(t.shipping), total: num(t.total) };
  if (Object.values(totals).some((v) => !Number.isFinite(v))) return null;

  return { customer, payment: body.payment, promoCode: text(body.promoCode, 30), items, totals };
}

// ---------- Обробка запитів ----------
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function handleNewOrder(req, res) {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 100_000) req.destroy(); // занадто великий запит
  });
  req.on('end', () => {
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return sendJson(res, 400, { error: 'Некоректні дані' });
    }

    const order = cleanOrder(body);
    if (!order) return sendJson(res, 400, { error: 'Некоректне замовлення' });

    const orders = readOrders();
    order.number = 'CF-' + String(orders.length + 1).padStart(5, '0'); // CF-00001, CF-00002 ...
    order.date = new Date().toISOString();
    orders.push(order);
    writeOrders(orders);

    console.log(`Нове замовлення ${order.number}: $${order.totals.total.toFixed(2)}`);
    sendJson(res, 201, { number: order.number });
  });
}

function serveFile(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.normalize(path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath));

  const outsideSite = !file.startsWith(ROOT + path.sep);
  const insideBackend = file === BACKEND || file.startsWith(BACKEND + path.sep);
  if (outsideSite || insideBackend) {
    res.writeHead(404);
    return res.end('Not found');
  }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
}

http
  .createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/orders') return handleNewOrder(req, res);
    if (req.method === 'GET' || req.method === 'HEAD') return serveFile(req, res);
    res.writeHead(405);
    res.end();
  })
  .listen(PORT, () => {
    console.log(`CAMPFIRE працює: http://localhost:${PORT}`);
    console.log(`Замовлення зберігаються у файл: ${ORDERS_FILE}`);
  });
