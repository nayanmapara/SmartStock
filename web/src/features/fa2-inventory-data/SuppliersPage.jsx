import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import { PRODUCTS, SUPPLIERS, isLowStock } from '../../data/store.js';

const SORTS = {
  name: { label: 'Name', fn: (a, b) => a.name.localeCompare(b.name) },
  lead: { label: 'Fastest delivery', fn: (a, b) => a.leadTimeDays - b.leadTimeDays },
  low: { label: 'Most low-stock items', fn: (a, b) => b.low.length - a.low.length || a.name.localeCompare(b.name) },
};

export default function SuppliersPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');

  const suppliers = SUPPLIERS.map((s) => {
    const items = PRODUCTS.filter((p) => p.supplierId === s.id);
    return { ...s, items, low: items.filter(isLowStock) };
  })
    .filter((s) => {
      const q = search.trim().toLowerCase();
      return !q || s.name.toLowerCase().includes(q) || s.items.some((p) => p.name.toLowerCase().includes(q));
    })
    .sort(SORTS[sort].fn);

  return (
    <>
      <PageHeader title="Suppliers" subtitle="Who you buy from, how to reach them and how long deliveries take." />
      <div className="row" style={{ marginBottom: 16 }}>
        <input
          placeholder="Search suppliers or products"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search suppliers"
        />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort suppliers">
          {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>Sort: {s.label}</option>)}
        </select>
      </div>
      {suppliers.length === 0 && <div className="card muted">No suppliers match &ldquo;{search}&rdquo;.</div>}
      <div className="grid grid-2">
        {suppliers.map((s) => (
          <div key={s.id} className="card">
            <div className="spread">
              <h2>{s.name}</h2>
              {s.low.length > 0 ? (
                <span className="status warn">{s.low.length} low</span>
              ) : (
                <span className="status ok">All stocked</span>
              )}
            </div>
            <p className="muted small">
              <a href={`mailto:${s.contact}`}>{s.contact}</a> &middot; <a href={`tel:${s.phone}`}>{s.phone}</a>
            </p>
            <p className="small">Lead time: <strong>{s.leadTimeDays} {s.leadTimeDays === 1 ? 'day' : 'days'}</strong></p>
            <table>
              <tbody>
                {s.items.map((p) => (
                  <tr key={p.sku}>
                    <td>{p.name}</td>
                    <td className="num">{p.stock} in stock</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {s.low.length > 0 && (
              <p style={{ marginTop: 10 }}><Link to="/reorder">See reorder suggestions &rarr;</Link></p>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
