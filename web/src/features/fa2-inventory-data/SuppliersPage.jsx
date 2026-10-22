import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import { PRODUCTS, SUPPLIERS, isLowStock } from '../../data/store.js';

export default function SuppliersPage() {
  return (
    <>
      <PageHeader title="Suppliers" subtitle="Who you buy from, how to reach them and how long deliveries take." />
      <div className="grid grid-2">
        {SUPPLIERS.map((s) => {
          const items = PRODUCTS.filter((p) => p.supplierId === s.id);
          const low = items.filter(isLowStock);
          return (
            <div key={s.id} className="card">
              <div className="spread">
                <h2>{s.name}</h2>
                {low.length > 0 ? (
                  <span className="status warn">{low.length} low</span>
                ) : (
                  <span className="status ok">All stocked</span>
                )}
              </div>
              <p className="muted small">{s.contact} &middot; {s.phone}</p>
              <p className="small">Lead time: <strong>{s.leadTimeDays} {s.leadTimeDays === 1 ? 'day' : 'days'}</strong></p>
              <table>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.sku}>
                      <td>{p.name}</td>
                      <td className="num">{p.stock} in stock</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {low.length > 0 && (
                <p style={{ marginTop: 10 }}><Link to="/reorder">See reorder suggestions &rarr;</Link></p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
