import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { SUGGESTIONS } from './mockAnswers.js';
import { MODE_LABELS, askSmartStock, getAssistantStatus } from './api.js';

const MAX_LENGTH = 500;

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    getAssistantStatus().then(setStatus);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, thinking]);

  async function ask(text) {
    const question = text.trim();
    if (!question || thinking || question.length > MAX_LENGTH) return;
    // The last few turns let the assistant understand follow-ups like "and the 2L one?".
    const history = messages.slice(-6).map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text }));
    setMessages((list) => [...list, { from: 'user', text: question }]);
    setDraft('');
    setThinking(true);
    const reply = await askSmartStock(question, history);
    setMessages((list) => [...list, { from: 'bot', ...reply }]);
    setThinking(false);
    inputRef.current?.focus();
  }

  const suggestions = status?.suggestions?.length ? status.suggestions : SUGGESTIONS;

  return (
    <div className="card chat">
      <div className="chat-head">
        <strong>Ask SmartStock</strong>
        <AssistantBadge status={status} />
        {messages.length > 0 && (
          <button className="small btn-ghost" onClick={() => setMessages([])} disabled={thinking}>New chat</button>
        )}
      </div>
      <div className="chat-log" aria-live="polite">
        {messages.length === 0 && (
          <div className="chat-empty">
            <span className="chat-icon"><Icon name="chat" size={28} /></span>
            <h2>Ask SmartStock</h2>
            <p className="muted">Ask about your sales and stock in plain language. Answers come only from your store's data.</p>
            <div className="chips">
              {suggestions.map((s) => (
                <button key={s} onClick={() => ask(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <Message key={i} message={m} onPick={(name) => ask(`How many ${name} do I have?`)} />
        ))}
        {thinking && (
          <div className="bubble bot typing" aria-label="Answering">
            <span /><span /><span />
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <input
          ref={inputRef}
          value={draft}
          maxLength={MAX_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask a question, e.g. What should I restock?"
          aria-label="Your question"
        />
        <button className="primary" disabled={!draft.trim() || thinking} aria-label="Send">
          <Icon name="send" size={16} /> Send
        </button>
      </form>
    </div>
  );
}

function AssistantBadge({ status }) {
  if (!status) return <span className="status info">Checking assistant...</span>;
  if (!status.reachable) return <span className="status warn" title="Run scripts/dev to start the API">API not running: built-in answers</span>;
  if (status.mode === 'gemini') return <span className="status ok">Gemini &middot; {status.model}</span>;
  return <span className="status warn" title={status.problems?.join(' ')}>Built-in answers (add a Gemini key)</span>;
}

function Message({ message, onPick }) {
  if (message.from === 'user') return <div className="bubble user">{message.text}</div>;
  const modeLabel = message.mode === 'gemini' ? `Gemini${message.model ? ` (${message.model})` : ''}` : MODE_LABELS[message.mode];
  return (
    <div className={`bubble bot ${message.kind}`}>
      <p>{message.text}</p>
      {message.rows?.length > 0 && (
        <table className="answer-table">
          <tbody>
            {message.rows.map(([name, value]) => (
              <tr key={name}><td>{name}</td><td className="num">{value}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {message.options?.length > 0 && (
        <div className="chips left">
          {message.options.map((o) => (
            <button key={o} onClick={() => onPick(o)}>{o}</button>
          ))}
        </div>
      )}
      {message.notice && <p className="bubble-notice">{message.notice}</p>}
      <div className="bubble-foot">
        {message.source && <span>Source: {message.source}</span>}
        {message.link && <Link to={message.link.to}>{message.link.label} &rarr;</Link>}
        {modeLabel && (
          <span className="answer-mode" title={message.checked ? 'Every figure was checked against your data' : undefined}>
            {modeLabel}{message.checked && message.mode === 'gemini' ? ' · figures checked' : ''}
          </span>
        )}
      </div>
    </div>
  );
}
