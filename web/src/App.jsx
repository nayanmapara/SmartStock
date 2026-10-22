import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PAGES, SECTIONS, START_PAGE } from './areas.js';
import { PRODUCTS, STORE, isLowStock } from './data/store.js';
import Icon from './components/Icon.jsx';
import LoginPage from './components/LoginPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage startPage={START_PAGE} />} />
      <Route path="/*" element={<AppShell />} />
    </Routes>
  );
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const current = PAGES.find((p) => location.pathname.startsWith(`/${p.path}`));

  return (
    <div className={menuOpen ? 'shell menu-open' : 'shell'}>
      <aside className="sidebar" onClick={() => setMenuOpen(false)}>
        <Link to={`/${START_PAGE}`} className="brand">
          <span className="brand-mark">S</span> SmartStock
        </Link>
        {SECTIONS.map((section) => {
          const pages = PAGES.filter((p) => p.section === section);
          if (pages.length === 0) return null;
          return (
            <nav key={section}>
              <div className="nav-section">{section}</div>
              {pages.map((page) => (
                <NavLink key={page.path} to={`/${page.path}`} className="nav-link">
                  <Icon name={page.icon} /> {page.label}
                </NavLink>
              ))}
            </nav>
          );
        })}
      </aside>
      <div className="main">
        <TopBar title={current?.label ?? ''} onMenu={() => setMenuOpen((open) => !open)} />
        <main className="content">
          <Routes>
            {PAGES.map((page) => (
              <Route key={page.path} path={`/${page.path}/*`} element={page.element} />
            ))}
            <Route path="*" element={<Navigate to={`/${START_PAGE}`} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function TopBar({ title, onMenu }) {
  const navigate = useNavigate();
  const lowStock = PRODUCTS.filter(isLowStock).length;
  const hasProducts = PAGES.some((p) => p.path === 'products');

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu">
        <Icon name="menu" />
      </button>
      <div className="topbar-title">{title}</div>
      <div className="topbar-right">
        <button
          className="icon-btn"
          aria-label={`${lowStock} low-stock alerts`}
          title={`${lowStock} products are low on stock`}
          onClick={() => hasProducts && navigate('/products?filter=low')}
        >
          <Icon name="bell" />
          {lowStock > 0 && <span className="dot">{lowStock}</span>}
        </button>
        <div className="user">
          <span className="avatar">{STORE.owner.split(' ').map((w) => w[0]).join('')}</span>
          <span className="user-text">
            <strong>{STORE.name}</strong>
            <small>{STORE.owner} · {STORE.role}</small>
          </span>
        </div>
        <Link to="/" className="btn btn-ghost">Sign out</Link>
      </div>
    </header>
  );
}
