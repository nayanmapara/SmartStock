// Sample data for the whole app until the Flask API exists. Every screen reads
// from here, so the numbers on the dashboard, products, forecasts and chat agree.

export const STORE = { name: 'Maple Street Cafe', owner: 'Alex Chen', role: 'Owner' };

export const CATEGORIES = ['Beverages', 'Coffee', 'Bakery', 'Supplies'];

export const SUPPLIERS = [
  { id: 'S1', name: 'Green Dairy Co.', contact: 'orders@greendairy.example', phone: '905-555-0110', leadTimeDays: 3 },
  { id: 'S2', name: 'Roast House', contact: 'sales@roasthouse.example', phone: '905-555-0127', leadTimeDays: 4 },
  { id: 'S3', name: 'Daily Bread', contact: 'hello@dailybread.example', phone: '905-555-0142', leadTimeDays: 1 },
  { id: 'S4', name: 'PackRight', contact: 'support@packright.example', phone: '905-555-0199', leadTimeDays: 5 },
];

// dailyDemand = forecast units per day; soldLastWeek comes from POS sales.
export const PRODUCTS = [
  { sku: 'BEV-001', name: 'Oat Milk 1L', category: 'Beverages', stock: 14, reorderAt: 10, supplierId: 'S1', price: 4.5, cost: 2.6, dailyDemand: 5.9, soldLastWeek: 41, accuracy: 0.9 },
  { sku: 'BEV-002', name: 'Oat Milk 2L', category: 'Beverages', stock: 3, reorderAt: 10, supplierId: 'S1', price: 7.99, cost: 4.4, dailyDemand: 2.5, soldLastWeek: 17, accuracy: 0.91 },
  { sku: 'BEV-003', name: 'Sparkling Water', category: 'Beverages', stock: 96, reorderAt: 24, supplierId: 'S1', price: 2.25, cost: 0.9, dailyDemand: 4.1, soldLastWeek: 29, accuracy: 0.84 },
  { sku: 'COF-001', name: 'Espresso Beans 1kg', category: 'Coffee', stock: 22, reorderAt: 15, supplierId: 'S2', price: 32, cost: 18, dailyDemand: 6.9, soldLastWeek: 48, accuracy: 0.86 },
  { sku: 'COF-002', name: 'Decaf Beans 500g', category: 'Coffee', stock: 18, reorderAt: 6, supplierId: 'S2', price: 17, cost: 9.5, dailyDemand: 0.9, soldLastWeek: 6, accuracy: 0.77 },
  { sku: 'BAK-001', name: 'Croissant', category: 'Bakery', stock: 60, reorderAt: 20, supplierId: 'S3', price: 3.75, cost: 1.2, dailyDemand: 5.3, soldLastWeek: 37, accuracy: 0.79 },
  { sku: 'BAK-002', name: 'Almond Croissant', category: 'Bakery', stock: 4, reorderAt: 8, supplierId: 'S3', price: 4.5, cost: 1.6, dailyDemand: 3.1, soldLastWeek: 22, accuracy: 0.81 },
  { sku: 'SUP-001', name: 'Paper Cups 12oz', category: 'Supplies', stock: 40, reorderAt: 100, supplierId: 'S4', price: 0, cost: 0.11, dailyDemand: 18, soldLastWeek: 126, accuracy: 0.88 },
];

export const WEEKLY_SALES = [
  { day: 'Mon', units: 142 }, { day: 'Tue', units: 128 }, { day: 'Wed', units: 160 }, { day: 'Thu', units: 151 },
  { day: 'Fri', units: 204 }, { day: 'Sat', units: 236 }, { day: 'Sun', units: 98 },
];

export function supplierOf(product) {
  return SUPPLIERS.find((s) => s.id === product.supplierId);
}

export function isLowStock(product) {
  return product.stock <= product.reorderAt;
}

export function daysOfCover(product) {
  return product.dailyDemand > 0 ? product.stock / product.dailyDemand : Infinity;
}

// high: runs out before a new order could arrive; medium: within a week after that.
export function stockRisk(product) {
  const cover = daysOfCover(product);
  const lead = supplierOf(product)?.leadTimeDays ?? 3;
  if (cover <= lead) return 'high';
  if (cover <= lead + 7) return 'medium';
  return 'low';
}

// Enough to cover the supplier lead time plus two weeks of forecast demand.
export function suggestedOrder(product) {
  const lead = supplierOf(product)?.leadTimeDays ?? 3;
  return Math.max(0, Math.ceil(product.dailyDemand * (lead + 14) - product.stock));
}

export function money(value) {
  return value.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
}
