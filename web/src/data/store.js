// Sample data for the whole app until the database is connected. Every screen reads
// from here, so the numbers on the dashboard, products, forecasts and chat agree.
// The data itself lives in sample-data.json so the Flask API (api/) reads exactly
// the same numbers when Ask SmartStock answers questions.
import data from './sample-data.json';

export const STORE = data.store;

export const CATEGORIES = data.categories;

export const SUPPLIERS = data.suppliers;

// dailyDemand = forecast units per day; soldLastWeek comes from POS sales.
export const PRODUCTS = data.products;

export const WEEKLY_SALES = data.weeklySales;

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
