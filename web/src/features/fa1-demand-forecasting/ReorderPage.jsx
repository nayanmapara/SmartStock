import { useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import { PRODUCTS, SUPPLIERS, money, stockRisk, suggestedOrder } from '../../data/store.js';

export default function ReorderPage() {
  const items = PRODUCTS.filter((p) => stockRisk(p) !== 'low' && suggestedOrder(p) > 0);
  const [qty, setQty] = useState(() => Object.fromEntries(items.map((p) => [p.sku, suggestedOrder(p)])));
  const [sent, setSent] = useState([]);

  const bySupplier = SUPPLIERS.map((s) => ({ ...s, items: items.filter((p) => p.supplierId === s.id) }))
    .filter((s) => s.items.length > 0);

  return (
    <>
      <PageHeader
        title="Reorder suggestions"
        subtitle="Quantities cover each supplier's lead time plus two weeks of forecast demand."
      />
      {bySupplier.length === 0 && <div className="card">Nothing needs reordering right now.</div>}
      <div className="stack">
        {bySupplier.map((s) => {
          const total = s.items.reduce((sum, p) => sum + (qty[p.sku] || 0) * p.cost, 0);
          const done = sent.includes(s.id);
          return (
            <div key={s.id} className="card">
              <div className="spread">
                <div>
                  <h2>{s.name}</h2>
                  <span className="muted small">{s.contact} &middot; lead time {s.leadTimeDays} {s.leadTimeDays === 1 ? 'day' : 'days'}</span>
                </div>
                {done ? (
                  <span className="status ok">Order list sent</span>
                ) : (
                  <button className="primary" onClick={() => setSent((list) => [...list, s.id])}>
                    Send order list
                  </button>
                )}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Product</th><th className="num">In stock</th><th>Risk</th><th className="num">Order qty</th><th className="num">Cost</th></tr>
                  </thead>
                  <tbody>
                    {s.items.map((p) => (
                      <tr key={p.sku}>
                        <td>{p.name}</td>
                        <td className="num">{p.stock}</td>
                        <td><span className={`status ${stockRisk(p)}`}>{stockRisk(p)}</span></td>
                        <td className="num">
                          <input
                            type="number"
                            min="0"
                            value={qty[p.sku]}
                            disabled={done}
                            style={{ width: 90, textAlign: 'right' }}
                            onChange={(e) => setQty({ ...qty, [p.sku]: Math.max(0, Number(e.target.value)) })}
                            aria-label={`Order quantity for ${p.name}`}
                          />
                        </td>
                        <td className="num">{money((qty[p.sku] || 0) * p.cost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted" style={{ textAlign: 'right', marginTop: 10 }}>Estimated total: <strong>{money(total)}</strong></p>
            </div>
          );
        })}
      </div>
    </>
  );
}
