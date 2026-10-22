import { useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import { PRODUCTS, money } from '../../data/store.js';

const REPORTS = [
  { id: 'sales', name: 'Sales summary', description: 'Units and revenue per product.' },
  { id: 'valuation', name: 'Inventory valuation', description: 'Stock on hand multiplied by unit cost.' },
  { id: 'slow', name: 'Slow-moving products', description: 'Products that sold fewer than 10 units.' },
];

function rowsFor(report) {
  if (report === 'valuation') {
    return PRODUCTS.map((p) => [p.name, p.stock, money(p.stock * p.cost)]);
  }
  if (report === 'slow') {
    return PRODUCTS.filter((p) => p.soldLastWeek < 10).map((p) => [p.name, p.soldLastWeek, p.stock]);
  }
  return PRODUCTS.map((p) => [p.name, p.soldLastWeek, money(p.soldLastWeek * p.price)]);
}

const HEADERS = {
  sales: ['Product', 'Units sold', 'Revenue'],
  valuation: ['Product', 'In stock', 'Value at cost'],
  slow: ['Product', 'Units sold', 'In stock'],
};

function downloadCsv(report) {
  const lines = [HEADERS[report], ...rowsFor(report)].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','));
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `smartstock-${report}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [report, setReport] = useState('sales');
  const [period, setPeriod] = useState('7');

  return (
    <>
      <PageHeader title="Reports" subtitle="Preview a report, then download it as CSV for your records or accountant." />
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        {REPORTS.map((r) => (
          <button
            key={r.id}
            className={report === r.id ? 'card report-tile selected' : 'card report-tile'}
            onClick={() => setReport(r.id)}
          >
            <strong>{r.name}</strong>
            <span className="muted small">{r.description}</span>
          </button>
        ))}
      </div>
      <div className="card">
        <div className="spread">
          <h2>{REPORTS.find((r) => r.id === report).name}</h2>
          <div className="row">
            <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period">
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
            <button className="primary" onClick={() => downloadCsv(report)}>Download CSV</button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>{HEADERS[report].map((h, i) => <th key={h} className={i ? 'num' : ''}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rowsFor(report).map((row) => (
                <tr key={row[0]}>{row.map((c, i) => <td key={i} className={i ? 'num' : ''}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
