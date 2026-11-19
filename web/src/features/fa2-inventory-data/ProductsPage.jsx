import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import { CATEGORIES, PRODUCTS, SUPPLIERS, isLowStock, money, supplierOf } from '../../data/store.js';

const SORTS = {
  name: (a, b) => a.name.localeCompare(b.name),
  stock: (a, b) => a.stock - b.stock,
  price: (a, b) => a.price - b.price,
};

function SortHeader({ field, label, className, sort, onSort }) {
  const active = sort.key === field;
  return (
    <th className={className} aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="sort-btn" onClick={() => onSort(field)}>
        {label} {active ? (sort.dir === 1 ? '\u25B2' : '\u25BC') : ''}
      </button>
    </th>
  );
}

// Unique per business (BRU-08). Letters, digits and dashes, e.g. BEV-010.
const SKU_PATTERN = /^(?=.{1,20}$)[A-Z0-9]+(-[A-Z0-9]+)*$/;

const EMPTY = { sku: '', name: '', category: CATEGORIES[0], stock: 0, reorderAt: 0, supplierId: SUPPLIERS[0].id, price: 0, cost: 0 };

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState(PRODUCTS);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState('All');
  const lowOnly = params.get('filter') === 'low';
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 1 });

  const shown = products.filter(
    (p) =>
      `${p.sku} ${p.name}`.toLowerCase().includes(search.toLowerCase()) &&
      (category === 'All' || p.category === category) &&
      (!lowOnly || isLowStock(p)),
  ).sort((a, b) => SORTS[sort.key](a, b) * sort.dir);

  function sortBy(key) {
    setSort((cur) => ({ key, dir: cur.key === key ? -cur.dir : 1 }));
  }


  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function addProduct(e) {
    e.preventDefault();
    const sku = form.sku.trim().toUpperCase();
    const name = form.name.trim();
    if (!sku || !name) return setError('SKU and product name are required.');
    if (!SKU_PATTERN.test(sku)) {
      return setError('SKU can only use letters, numbers and dashes (max 20 characters), e.g. BEV-010.');
    }
    if (products.some((p) => p.sku.toLowerCase() === sku.toLowerCase())) {
      return setError(`A product with SKU ${sku} already exists.`);
    }
    const sameName = products.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (sameName) {
      return setError(`${sameName.name} (${sameName.sku}) already exists. Use a different name or adjust that product.`);
    }
    if ([form.stock, form.reorderAt, form.price, form.cost].some((n) => n < 0)) {
      return setError('Numbers cannot be negative.');
    }
    setProducts((list) => [{ ...form, sku, name, dailyDemand: 0 }, ...list]);
    setForm(EMPTY);
    setError('');
    setShowForm(false);
  }

  function adjust(sku, delta) {
    setProducts((list) => list.map((p) => (p.sku === sku ? { ...p, stock: Math.max(0, p.stock + delta) } : p)));
  }

  return (
    <>
      <PageHeader title="Products" subtitle={`${products.length} products in your catalogue`}>
        <button className="primary" onClick={() => setShowForm((v) => !v)}>{showForm ? 'Cancel' : '+ Add product'}</button>
      </PageHeader>

      {showForm && (
        <form className="card" onSubmit={addProduct} style={{ marginBottom: 16 }}>
          <h2>New product</h2>
          <div className="form-grid" style={{ marginTop: 12 }}>
            <label>SKU<input value={form.sku} maxLength={20} onChange={(e) => update('sku', e.target.value.toUpperCase())} placeholder="e.g. BEV-010" /></label>
            <label>Product name<input value={form.name} onChange={(e) => update('name', e.target.value)} /></label>
            <label>
              Category
              <select value={form.category} onChange={(e) => update('category', e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>
              Supplier
              <select value={form.supplierId} onChange={(e) => update('supplierId', e.target.value)}>
                {SUPPLIERS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>Opening stock<input type="number" min="0" value={form.stock} onChange={(e) => update('stock', Number(e.target.value))} /></label>
            <label>Reorder point<input type="number" min="0" value={form.reorderAt} onChange={(e) => update('reorderAt', Number(e.target.value))} /></label>
            <label>Unit cost ($)<input type="number" min="0" step="0.01" value={form.cost} onChange={(e) => update('cost', Number(e.target.value))} /></label>
            <label>Sell price ($)<input type="number" min="0" step="0.01" value={form.price} onChange={(e) => update('price', Number(e.target.value))} /></label>
          </div>
          {error && <p className="error">{error}</p>}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="primary" type="submit">Save product</button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="spread">
          <div className="row">
            <input placeholder="Search by name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option>All</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <label className="row" style={{ flexDirection: 'row' }}>
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setParams(e.target.checked ? { filter: 'low' } : {})}
            />
            Low stock only
          </label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <SortHeader field="name" label="Product" sort={sort} onSort={sortBy} />
                <th>Category</th><th>Supplier</th>
                <SortHeader field="price" label="Price" className="num" sort={sort} onSort={sortBy} />
                <SortHeader field="stock" label="In stock" className="num" sort={sort} onSort={sortBy} />
                <th>Status</th><th>Adjust</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.sku}>
                  <td><strong>{p.name}</strong><div className="muted small">{p.sku}</div></td>
                  <td>{p.category}</td>
                  <td>{supplierOf(p)?.name}</td>
                  <td className="num">{p.price ? money(p.price) : '-'}</td>
                  <td className="num">{p.stock}</td>
                  <td>
                    {p.stock === 0 ? <span className="status danger">Out of stock</span>
                      : isLowStock(p) ? <span className="status warn">Low stock</span>
                      : <span className="status ok">In stock</span>}
                  </td>
                  <td>
                    <div className="row">
                      <button className="small" onClick={() => adjust(p.sku, -1)} aria-label={`Remove one ${p.name}`}>-</button>
                      <button className="small" onClick={() => adjust(p.sku, 1)} aria-label={`Add one ${p.name}`}>+</button>
                    </div>
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan="7" className="muted">No products match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
