export function localDay(now = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
}

export function shiftDay(day, offset) {
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new Error('date');
  }
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function money(value) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) throw new Error('cost');
  const paise = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(paise)) throw new Error('cost');
  return paise;
}

export function units(value) {
  const n = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('units');
  return n;
}

export function emptyBook() {
  return { revision: 0, events: [], batches: [] };
}

function clean(text) {
  return text.trim().replace(/\s+/g, ' ').normalize();
}

function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

export function byExpiry(a, b) {
  return a.expiry.localeCompare(b.expiry) || a.code.localeCompare(b.code);
}

function record(book, batches, event) {
  return { batches, revision: book.revision + 1, events: [event, ...book.events] };
}

export function receive(book, input, day) {
  const name = clean(input.name);
  const code = clean(input.code).toUpperCase();
  if (!name || !code) throw new Error('required');
  const product = book.batches.find(b => same(b.name, name));
  if (book.batches.some(b => same(b.name, name) && b.code === code)) throw new Error('duplicate');
  const batch = {
    name: product?.name ?? name, code, expiry: shiftDay(input.expiry, 0),
    qty: units(input.qty), cost: input.cost
  };
  if (!Number.isSafeInteger(batch.cost) || batch.cost < 0) throw new Error('cost');
  const batches = [...book.batches, batch];
  const total = batches.reduce((sum, b) => sum + b.cost * b.qty, 0);
  const count = batches.reduce((sum, b) => sum + b.qty, 0);
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(count)) throw new Error('limit');
  return record(book, batches, {
    type: 'receive', day, name: batch.name, code, qty: batch.qty, cost: batch.cost * batch.qty
  });
}

export function sellable(batch, day) {
  return batch.qty > 0 && batch.expiry >= day && batch.action !== 'hold';
}

export function mark(book, name, code, action, day) {
  const batch = book.batches.find(b => same(b.name, name) && b.code === code);
  if (!batch?.qty || batch.expiry < day) throw new Error('expired');
  if (!['shelf', 'hold', 'clear'].includes(action)) throw new Error('action');
  const batches = book.batches.map(b => b === batch ? { ...b, action } : b);
  return record(book, batches, { type: action, name, day, code, qty: batch.qty });
}

export function planSale(book, name, quantity, day, orderBy = byExpiry) {
  let remaining = units(quantity);
  const available = book.batches.filter(b => sellable(b, day) && same(b.name, name));
  const picks = [];
  for (const batch of available.sort(orderBy)) {
    const qty = Math.min(remaining, batch.qty);
    picks.push({ code: batch.code, expiry: batch.expiry, qty, cost: batch.cost * qty });
    remaining -= qty;
    if (!remaining) return picks;
  }
  throw new Error('short');
}

export function sell(book, name, quantity, day, orderBy) {
  const picks = planSale(book, name, quantity, day, orderBy);
  const taken = new Map(picks.map(p => [p.code, p.qty]));
  const batches = book.batches.map(b => {
    if (!same(b.name, name) || !taken.has(b.code)) return b;
    return { ...b, qty: b.qty - taken.get(b.code) };
  });
  return record(book, batches, {
    type: 'sale', day, name: clean(name), qty: units(quantity), picks,
    cost: picks.reduce((sum, p) => sum + p.cost, 0)
  });
}

export function discard(book, name, code, day) {
  const batch = book.batches.find(b => same(b.name, name) && b.code === code);
  if (!batch?.qty || batch.expiry >= day) throw new Error('expired');
  const batches = book.batches.map(b => b === batch ? { ...b, qty: 0 } : b);
  return record(book, batches, {
    type: 'discard', day, name, code, qty: batch.qty, cost: batch.qty * batch.cost
  });
}

export function summary(book, day) {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: shiftDay(day, i), qty: 0, cost: 0 }));
  const totals = { days, available: 0, expired: 0, risk: 0, expiredCost: 0 };
  for (const b of book.batches) {
    if (b.expiry < day) {
      totals.expired += b.qty;
      totals.expiredCost += b.qty * b.cost;
      continue;
    }
    if (sellable(b, day)) totals.available += b.qty;
    const bucket = days.find(d => d.date === b.expiry);
    if (bucket) {
      bucket.qty += b.qty;
      bucket.cost += b.qty * b.cost;
      totals.risk += b.qty * b.cost;
    }
  }
  return totals;
}

export function verifyPreview(book, revision, previewDay, day) {
  if (book.revision !== revision || day !== previewDay) throw new Error('stale');
}
