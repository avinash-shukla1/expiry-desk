import { emptyBook, receive, shiftDay, localDay, verifyPreview } from './stock.js';

export function demo(day) {
  const examples = [
    ['Fresh curd · 400 g', 'C-102', 8, 5, 4500],
    ['Fresh curd · 400 g', 'C-101', 1, 3, 4200],
    ['Full cream milk · 1 L', 'M-287', 0, 12, 6200],
    ['Whole wheat bread · 400 g', 'B-512', 2, 6, 3800],
    ['Almond milk · 1 L', 'A-271', 6, 4, 19500],
    ['Paneer · 200 g', 'P-208', -1, 2, 8500],
    ['Salted butter · 100 g', 'S-805', 18, 16, 5400],
    ['Orange juice · 1 L', 'J-472', 4, 10, 9900],
    ['Fresh curd · 400 g', 'C-099', -2, 2, 4050],
    ['Cheddar cheese · 200 g', 'D-735', 12, 8, 11500]
  ];
  const book = examples.reduce((current, [name, code, offset, qty, cost]) =>
    receive(current, { name, code, qty, cost, expiry: shiftDay(day, offset) }, day), emptyBook());
  return { ...book, events: [], revision: 0 };
}

let connection;
function openDatabase() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('expiry-desk-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('books');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('storage'));
    });
  }
  return connection;
}

// Read and validate inside the same write transaction so two tabs cannot both
// confirm a preview of the same last pack. Resolve only after the commit.
export async function transact(shop, preview, change) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('books', 'readwrite');
    const store = tx.objectStore('books');
    const request = store.get(shop);
    let next;
    tx.oncomplete = () => resolve(next);
    tx.onabort = () => reject(new Error('storage'));
    request.onsuccess = () => {
      try {
        const day = localDay();
        const book = request.result ?? (shop === 'demo' ? demo(day) : emptyBook());
        next = book;
        if (change) {
          verifyPreview(book, preview.revision, preview.day, day);
          next = change(book, day);
          next.revision = book.revision + 1;
        }
        if (!request.result || change) store.put(next, shop);
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
  });
}
