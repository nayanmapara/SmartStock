import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { SUGGESTIONS, answer } from './mockAnswers.js';

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, thinking]);

  function ask(text) {
    const question = text.trim();
    if (!question || thinking) return;
    setMessages((list) => [...list, { from: 'user', text: question }]);
    setDraft('');
    setThinking(true);
    setTimeout(() => {
      setMessages((list) => [...list, { from: 'bot', ...answer(question) }]);
      setThinking(false);
    }, 700);
  }

  return (
    <div className="card chat">
      <div className="chat-log">
        {messages.length === 0 && (
          <div className="chat-empty">
            <span className="chat-icon"><Icon name="chat" size={28} /></span>
            <h2>Ask SmartStock</h2>
            <p className="muted">Ask about your sales and stock in plain language. Answers come only from your store's data.</p>
            <div className="chips">
              {SUGGESTIONS.map((s) => (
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
          value={draft}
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

function Message({ message, onPick }) {
  if (message.from === 'user') return <div className="bubble user">{message.text}</div>;
  return (
    <div className={`bubble bot ${message.kind}`}>
      <p>{message.text}</p>
      {message.rows && (
        <table className="answer-table">
          <tbody>
            {message.rows.map(([name, value]) => (
              <tr key={name}><td>{name}</td><td className="num">{value}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {message.options && (
        <div className="chips left">
          {message.options.map((o) => (
            <button key={o} onClick={() => onPick(o)}>{o}</button>
          ))}
        </div>
      )}
      <div className="bubble-foot">
        {message.source && <span>Source: {message.source}</span>}
        {message.link && <Link to={message.link.to}>{message.link.label} &rarr;</Link>}
      </div>
    </div>
  );
}
