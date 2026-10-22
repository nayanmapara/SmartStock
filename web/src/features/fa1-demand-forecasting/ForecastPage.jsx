import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import { CATEGORIES, PRODUCTS, daysOfCover, stockRisk } from '../../data/store.js';

const HORIZONS = [7, 14, 30];
const RISK_ORDER = { high: 0, medium: 1, low: 2 };

export default function ForecastPage() {
  const [horizon, setHorizon] = useState(7);
  const [category, setCategory] = useState('All');

  const rows = PRODUCTS.filter((p) => category === 'All' || p.category === category)
    .map((p) => ({ ...p, demand: Math.round(p.dailyDemand * horizon), risk: stockRisk(p) }))
    .sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || daysOfCover(a) - daysOfCover(b));
  const maxDemand = Math.max(1, ...rows.map((r) => r.demand));
  const atRisk = rows.filter((r) => r.risk === 'high').length;
  const avgAccuracy = rows.length ? rows.reduce((s, r) => s + r.accuracy, 0) / rows.length : 0;

  return (
    <>
      <PageHeader title="Demand forecast" subtitle="Expected sales per product, based on your Square sales history.">
        <Link to="/reorder" className="btn primary">View reorder suggestions</Link>
      </PageHeader>

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="stat-label">Products at high risk</div>
          <div className="stat-value">{atRisk}</div>
          <div className="stat-note">Will run out before a new order arrives</div>
        </div>
        <div className="card">
          <div className="stat-label">Forecast units, next {horizon} days</div>
          <div className="stat-value">{rows.reduce((s, r) => s + r.demand, 0)}</div>
          <div className="stat-note">Across {rows.length} products</div>
        </div>
        <div className="card">
          <div className="stat-label">Forecast accuracy</div>
          <div className="stat-value">{Math.round(avgAccuracy * 100)}%</div>
          <div className="stat-note">Compared with actual sales, last 4 weeks</div>
        </div>
      </div>

      <div className="card">
        <div className="spread">
          <h2>Forecast by product</h2>
          <div className="row">
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option>All</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} aria-label="Forecast horizon">
              {HORIZONS.map((h) => <option key={h} value={h}>Next {h} days</option>)}
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th><th className="num">In stock</th><th>Forecast demand</th>
                <th className="num">Days of stock left</th><th className="num">Accuracy</th><th>Stock-out risk</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.sku}>
                  <td><strong>{r.name}</strong><div className="muted small">{r.category}</div></td>
                  <td className="num">{r.stock}</td>
                  <td style={{ minWidth: 170 }}>
                    {r.demand} units
                    <div className="bar"><span style={{ width: `${(r.demand / maxDemand) * 100}%` }} /></div>
                  </td>
                  <td className="num">{daysOfCover(r).toFixed(1)}</td>
                  <td className="num">{Math.round(r.accuracy * 100)}%</td>
                  <td><span className={`status ${r.risk}`}>{r.risk}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
