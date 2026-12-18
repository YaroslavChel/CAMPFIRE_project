# 🔥 CAMPFIRE
 
> Десктопна програма інтернет-магазину настільних ігор на Electron: каталог, кошик, оформлення замовлення та керування товарами в MongoDB.
 
![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
 
## 📷 Скріншоти

![Головний екран](assets/screen1.png)
![Керування товарами](assets/screen2.png)
![Каталог](assets/screen3.png)
 
## ✨ Можливості
 
- Каталог із пошуком і сортуванням, сторінка товару з відгуками
- Кошик, безкоштовна доставка від $35, промокоди (`CAMPFIRE10`, `WELCOME5`)
- Сторінка знижок зі старою й новою ціною
- Додавання, редагування та видалення товарів (видалення з підтвердженням)
- Власна функція: оформлення замовлення. Кошик і підсумок замовлення, кнопка «Оплатити» записує замовлення в колекцію `orders` (ціни й суми програма перераховує з бази, номер вигляду `CF-XXXXXXXX`)
- Історія дій: кожне додавання, зміна й видалення товару записується в колекцію `history` і показується під списком
- Гарячі клавіші в розділі керування товарами: `Ctrl+N` (нова форма), `Esc` (закрити форму), `Enter` (зберегти)
- Назва вікна «CAMPFIRE» та власна іконка
- Товари, історія дій і замовлення зберігаються в локальній MongoDB
 
## 🛠 Технології
 
| Технологія | Для чого |
| --- | --- |
| Electron | вікно програми, назва й іконка вікна |
| Node.js | головний процес, зв'язок із базою |
| MongoDB | зберігання товарів, історії дій і замовлень |
| HTML, CSS, JavaScript | сторінки й логіка сайту |
| electron-builder | збірка установника для Windows |
 
## 🚀 Запуск
 
Програмі потрібні Node.js і запущена локальна MongoDB (за замовчуванням `127.0.0.1:27017`). Оберіть один зі способів.
 
### Спосіб 1. Windows
 
1. Встановіть [Node.js](https://nodejs.org) (LTS) і [MongoDB Community Server](https://www.mongodb.com/try/download/community).
2. Переконайтеся, що служба [MongoDB] запущена. Якщо вимкнена натисніть комбінацію клавіш [Win+R], у відкритому вікні введіть [services.msc], знайдіть [MongoDB Server (MongoDB)] та запустіть його на виконання.
3. У папці проєкту виконайте:
 
```bash
npm install
npm start
```
 
### Спосіб 2. Arch Linux
 
MongoDB немає в офіційних репозиторіях Arch, тому її ставлять з [AUR](https://aur.archlinux.org/packages/mongodb-bin) (потрібен AUR-помічник, наприклад `yay`).
 
1. Встановіть Node.js, npm і Git:
 
```bash
sudo pacman -S nodejs npm git
```
 
2. Встановіть MongoDB з AUR і запустіть службу (вона працюватиме й після перезавантаження):
 
```bash
yay -S mongodb-bin
sudo systemctl enable --now mongodb.service
systemctl status mongodb.service
```
 
3. (Необов'язково) Для перегляду даних встановіть MongoDB Compass: `yay -S mongodb-compass`.
4. У папці проєкту виконайте:
 
```bash
npm install
npm start
```
 
Якщо Electron скаржиться на `SUID sandbox helper binary`, запустіть так: `npx electron . --no-sandbox`.
 
Під час першого запуску програма сама створить базу `campfire_app` і додасть 12 тестових товарів. Переглядати дані зручно в MongoDB Compass: підключення `mongodb://127.0.0.1:27017`.

### Налаштування `.env` (необов'язково)
 
Адреса бази береться зі змінної `MONGODB_URI` у файлі `.env` у корені проєкту (поруч із `package.json`). Файл не потрапляє в Git, бо він є в `.gitignore`. Створіть його, якщо MongoDB працює не на стандартному порту:
 
```
MONGODB_URI=mongodb://127.0.0.1:27017
```
 
Без `.env` програма сама підключається до `mongodb://127.0.0.1:27017`.
 
## 📦 Установник для Windows
 
Установник збирається за допомогою `electron-builder`. Налаштування лежать у `package.json` (розділ `build`).
 
```bash
npm install
npm run build
```
 
Збірка може тривати кілька хвилин. Готовий файл `CAMPFIRE Setup 1.0.0.exe` з'явиться в папці `dist` (вона є в `.gitignore`, тому в Git не потрапляє).
 
Що варто знати:
- Установник не містить MongoDB. На комп'ютері користувача її треба встановити й запустити окремо (`127.0.0.1:27017`), інакше програма відкриється без товарів.
- Файл `.env` в установник не потрапляє, тому встановлена програма підключається до адреси за замовчуванням, `mongodb://127.0.0.1:27017`.
- Збирати `.exe` потрібно на Windows. На Linux для цього знадобиться Wine.
- Якщо під час першої збірки з'являється помилка про `symbolic link`, запустіть термінал від імені адміністратора або ввімкніть режим розробника (Developer Mode) у Windows.
 
## 📖 Як користуватися
 
1. Зверху розташоване меню: Каталог, Знижки, Контакти, Доставка й оплата, а також пошук і кошик.
2. Розділ «Керування товарами» знаходиться внизу головної сторінки. Заповніть форму й натисніть «Додати товар».
3. Кнопки «Редагувати» і «Видалити» є в рядку кожного товару. Перед видаленням програма просить підтвердження.
4. Гарячі клавіші: `Ctrl+N` очищає форму й ставить курсор у «Назву», `Esc` скасовує редагування й закриває помилку, `Enter` зберігає форму (у полі «Опис» зберігає `Ctrl+Enter`).
5. Щоб оформити замовлення, додайте товари в кошик, перейдіть до «Доставка й оплата», заповніть дані й натисніть «Оплатити». Замовлення з'явиться в колекції `orders`.
6. Помилки (наприклад, порожня назва або вимкнена база) показуються червоним під формою.
7. Ctrl+R перезавантажує вікно програми.
 
## 📁 Структура проєкту
 
<details>
<summary>Показати</summary>
 
```
my-site-app/
├── main.js                  # головний процес Electron
├── preload.js               # безпечний міст window.api
├── db.js                    # робота з MongoDB
├── index.html               # головна сторінка
├── package.json
├── .gitignore
├── README.md
├── pages/
│   ├── catalog.html
│   ├── product.html
│   ├── cart.html
│   ├── sale.html
│   ├── contacts.html
│   └── checkout.html
└── assets/
    ├── css/
    │   ├── variables.css
    │   ├── base.css
    │   ├── components.css
    │   └── pages/
    │       ├── cart.css
    │       ├── catagol.css
    │       ├── checkout.css
    │       ├── contacts.css
    │       ├── home.css
    │       ├── product.css
    │       └── sale.css
    ├── js/
    │   ├── app.js           # прості функції: пошук, перевірка, підрахунок
    │   └── renderer.js      # екрани та звернення до window.api
    ├── images/
    │   ├── logo/
    │   │   ├── icon.png
    │   │   ├── icon.ico
    │   │   ├── lodo-d20.svg
    │   │   └── favicon.svg
    │   ├── banners/
    │   │   └── cards-banner.jpg
    │   └── products/
    │       ├── carcassonne.jpg
    │       ├── catan.jpg
    │       ├── chess.jpg
    │       ├── classic-deck.jpg
    │       ├── d20-set.jpg
    │       ├── dixit.jpg
    │       ├── jenga.jpg
    │       ├── mafia.jpg
    │       ├── monopoly.jpg
    │       ├── pandemic.jpg
    │       ├── tarot.jpg
    │       └── uno.jpg
    ├── fonts/
    ├── screen1.png
    ├── screen2.png
    └── screen3.png
```
 
</details>
 
## 👤 Автор
 
Челомбітько Ярослав, КН-221, 2026
