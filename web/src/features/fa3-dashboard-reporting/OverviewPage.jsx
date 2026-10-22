import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import { PRODUCTS, STORE, WEEKLY_SALES, isLowStock, money, stockRisk } from '../../data/store.js';

export default function OverviewPage() {
  const low = PRODUCTS.filter(isLowStock);
  const value = PRODUCTS.reduce((sum, p) => sum + p.stock * p.cost, 0);
  const revenue = PRODUCTS.reduce((sum, p) => sum + p.soldLastWeek * p.price, 0);
  const health = Math.round((1 - low.length / PRODUCTS.length) * 100);
  const max = Math.max(...WEEKLY_SALES.map((d) => d.units));
  const top = [...PRODUCTS].sort((a, b) => b.soldLastWeek - a.soldLastWeek).slice(0, 5);
  const firstName = STORE.owner.split(' ')[0];

  return (
    <>
      <PageHeader title={`Good morning, ${firstName}`} subtitle="Here's how your inventory is doing today.">
        <Link to="/ask" className="btn">Ask SmartStock</Link>
        <Link to="/reports" className="btn primary">View reports</Link>
      </PageHeader>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Kpi label="Sales last 7 days" value={money(revenue)} note="From Square POS" />
        <Kpi label="Inventory value" value={money(value)} note={`${PRODUCTS.length} products at cost`} />
        <Kpi label="Low-stock items" value={low.length} note={<Link to="/products?filter=low">Review now &rarr;</Link>} />
        <Kpi
          label="Inventory health"
          value={`${health}/100`}
          note={<span className={health >= 75 ? 'status ok' : 'status warn'}>{health >= 75 ? 'Healthy' : 'Needs attention'}</span>}
        />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <div className="card">
          <h2>Units sold this week</h2>
          <p className="muted small">{WEEKLY_SALES.reduce((s, d) => s + d.units, 0)} units in total</p>
          <div className="chart">
            {WEEKLY_SALES.map((d) => (
              <div key={d.day} className="chart-col">
                <span className="chart-value">{d.units}</span>
                <div className="chart-bar" style={{ height: `${(d.units / max) * 150}px` }} title={`${d.units} units`} />
                <span className="chart-label">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="spread">
            <h2>Low-stock alerts</h2>
            <Link to="/reorder" className="small">Reorder &rarr;</Link>
          </div>
          <table>
            <thead><tr><th>Product</th><th className="num">Stock</th><th className="num">Reorder point</th><th>Risk</th></tr></thead>
            <tbody>
              {low.map((p) => (
                <tr key={p.sku}>
                  <td><Link to={`/products?q=${encodeURIComponent(p.name)}`}>{p.name}</Link></td>
                  <td className="num">{p.stock}</td>
                  <td className="num">{p.reorderAt}</td>
                  <td><span className={`status ${stockRisk(p)}`}>{stockRisk(p)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="spread">
          <h2>Top sellers last week</h2>
          <Link to="/forecasts" className="small">See forecast &rarr;</Link>
        </div>
        <table>
          <thead><tr><th>Product</th><th>Category</th><th className="num">Units sold</th><th className="num">In stock</th></tr></thead>
          <tbody>
            {top.map((p) => (
              <tr key={p.sku}>
                <td>{p.name}</td>
                <td>{p.category}</td>
                <td className="num">{p.soldLastWeek}</td>
                <td className="num">{p.stock}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Kpi({ label, value, note }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}
