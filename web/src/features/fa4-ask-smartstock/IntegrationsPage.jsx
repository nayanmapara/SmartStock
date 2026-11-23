import { useEffect, useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import { checkAssistant, getAssistantStatus } from './api.js';

const HISTORY = [
  { at: 'Today, 9:15 AM', imported: 23, ok: true },
  { at: 'Yesterday, 9:00 PM', imported: 118, ok: true },
  { at: 'Yesterday, 2:30 PM', imported: 0, ok: false },
  { at: 'Yesterday, 9:00 AM', imported: 64, ok: true },
];

export default function IntegrationsPage() {
  const [connected, setConnected] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [history, setHistory] = useState(HISTORY);

  function syncNow() {
    setSyncing(true);
    setTimeout(() => {
      setHistory((list) => [{ at: 'Just now', imported: 7, ok: true }, ...list]);
      setSyncing(false);
    }, 1200);
  }

  return (
    <>
      <PageHeader title="Integrations" subtitle="Connect SmartStock to the tools your store already uses." />
      <div className="grid grid-2">
        <div className="card">
          <div className="spread">
            <div className="row">
              <span className="logo-tile">Sq</span>
              <div>
                <h2>Square POS</h2>
                <span className="muted small">Imports every sale automatically, once.</span>
              </div>
            </div>
            <span className={connected ? 'status ok' : 'status warn'}>{connected ? 'Connected' : 'Not connected'}</span>
          </div>
          {connected ? (
            <>
              <p className="muted">Last sync: <strong>{history[0].at}</strong> &middot; Location: Maple Street Cafe</p>
              <div className="row">
                <button className="primary" onClick={syncNow} disabled={syncing}>
                  {syncing ? 'Syncing...' : 'Sync now'}
                </button>
                <button onClick={() => setConnected(false)}>Disconnect</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">Connect Square so SmartStock can read your sales. SmartStock never changes your Square data.</p>
              <button className="primary" onClick={() => setConnected(true)}>Connect Square</button>
            </>
          )}
        </div>
        <AssistantCard />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Sync history</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th className="num">Sales imported</th><th>Status</th></tr></thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <td>{h.at}</td>
                  <td className="num">{h.imported}</td>
                  <td>
                    <span className={h.ok ? 'status ok' : 'status danger'}>{h.ok ? 'Completed' : 'Failed, retried later'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function AssistantCard() {
  const [status, setStatus] = useState(null);
  const [check, setCheck] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    getAssistantStatus().then(setStatus);
  }, []);

  async function test() {
    setTesting(true);
    setCheck(await checkAssistant());
    setTesting(false);
  }

  const label = !status ? 'Checking...'
    : !status.reachable ? 'API not running'
    : status.mode === 'gemini' ? 'Gemini active' : 'Built-in answers';
  const tone = !status ? 'info' : status.reachable && status.mode === 'gemini' ? 'ok' : 'warn';

  return (
    <div className="card">
      <div className="spread">
        <div className="row">
          <span className="logo-tile ai">AI</span>
          <div>
            <h2>Ask SmartStock assistant</h2>
            <span className="muted small">Read-only. Answers only from your store data.</span>
          </div>
        </div>
        <span className={`status ${tone}`}>{label}</span>
      </div>
      <p className="muted">
        Questions are answered from your own sales and stock. Figures in answers are checked against the data before
        they are shown.
      </p>
      {status?.reachable && (
        <p className="small">
          Provider: <strong>{status.provider === 'gemini' ? 'Google Gemini' : 'None (keyword answers)'}</strong>
          {status.model && <> &middot; Model: <strong>{status.model}</strong> &middot; API: {status.apiStyle}</>}
        </p>
      )}
      {status && !status.reachable && (
        <p className="notice warn">Start the API with <code>scripts/dev</code> (see README) to use Gemini.</p>
      )}
      {status?.problems?.map((p) => <p key={p} className="notice warn small">{p}</p>)}
      <div className="row" style={{ marginTop: 10 }}>
        <button onClick={test} disabled={testing || !status?.reachable}>
          {testing ? 'Testing...' : 'Test Gemini connection'}
        </button>
        {check && <span className={check.ok ? 'status ok' : 'status danger'}>{check.ok ? 'Connected' : check.message}</span>}
      </div>
    </div>
  );
}
