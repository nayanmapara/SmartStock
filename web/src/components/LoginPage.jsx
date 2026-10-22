import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Placeholder sign-in: any email and password are accepted until real accounts exist.
export default function LoginPage({ startPage }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('alex@maplestreetcafe.ca');
  const [password, setPassword] = useState('demo1234');

  function signIn(e) {
    e.preventDefault();
    navigate(`/${startPage}`);
  }

  return (
    <div className="login">
      <div className="login-pitch">
        <div className="brand"><span className="brand-mark">S</span> SmartStock</div>
        <h1>Know what to restock before you run out.</h1>
        <p>
          SmartStock reads your Square sales, forecasts demand and answers your inventory questions in plain
          language.
        </p>
        <ul>
          <li>Live stock levels and low-stock alerts</li>
          <li>Demand forecasts and reorder suggestions</li>
          <li>Ask questions like &ldquo;What should I restock?&rdquo;</li>
        </ul>
      </div>
      <form className="login-card" onSubmit={signIn}>
        <h2>Sign in</h2>
        <p className="muted">Welcome back! Sign in to your store.</p>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="primary block" type="submit">Sign in</button>
        <p className="muted small">Prototype: any email and password work.</p>
      </form>
    </div>
  );
}
