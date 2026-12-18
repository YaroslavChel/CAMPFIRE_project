require('dotenv').config();
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const db = require('./db');
function createWindow() {
 const win = new BrowserWindow({
 width: 1100,
 height: 750,
 minWidth: 1024,
 minHeight: 700,
 title: 'CAMPFIRE', // назва вікна
 icon: path.join(__dirname, 'assets/images/logo/icon.png'), // іконка вікна
 webPreferences: {
 preload: path.join(__dirname, 'preload.js'),
 contextIsolation: true,
 nodeIntegration: false
 }
 });
 // Назва вікна завжди «CAMPFIRE»: не даємо заголовку <title> сторінок її замінити
 win.on('page-title-updated', (event) => event.preventDefault());
 win.loadFile('index.html');
}
function handle(channel, fn) {
 ipcMain.handle(channel, async (event, ...args) => {
 try {
 return { ok: true, data: await fn(...args) };
 } catch (err) {
 return { ok: false, error: err.message };
 }
 });
}
handle('ping', async () => 'pong');
handle('items:list', () => db.listItems());
handle('items:create', (data) => db.createItem(data));
handle('items:update', (id, data) => db.updateItem(id, data));
handle('items:delete', (id) => db.removeItem(id));
handle('history:list', () => db.listHistory());
handle('history:create', (action) => db.addHistory(action));
// Замовлення: db.createOrder сама перевіряє дані з вікна
handle('orders:create', (data) => db.createOrder(data));
app.whenReady().then(async () => {
 try {
 await db.connect();
 } catch (err) {
 console.error(err.message);
 }
 createWindow();
 app.on('activate', () => {
 if (BrowserWindow.getAllWindows().length === 0) createWindow();
 });
});
app.on('before-quit', () => { db.close(); });
app.on('window-all-closed', () => {
 if (process.platform !== 'darwin') app.quit();
});
