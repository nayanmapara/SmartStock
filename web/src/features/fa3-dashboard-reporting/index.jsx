// Dashboard & reporting - owner: Abhijot Kaur
import OverviewPage from './OverviewPage.jsx';
import ReportsPage from './ReportsPage.jsx';
import './fa3.css';

export const pages = [
  { path: 'dashboard', label: 'Dashboard', icon: 'dashboard', section: 'Overview', order: 10, element: <OverviewPage /> },
  { path: 'reports', label: 'Reports', icon: 'file', section: 'Overview', order: 20, element: <ReportsPage /> },
];
