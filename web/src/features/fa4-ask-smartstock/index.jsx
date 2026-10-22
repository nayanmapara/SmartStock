// Ask SmartStock & POS integration - owner: Nayan Mapara
import ChatPage from './ChatPage.jsx';
import IntegrationsPage from './IntegrationsPage.jsx';
import './fa4.css';

export const pages = [
  { path: 'ask', label: 'Ask SmartStock', icon: 'chat', section: 'Assistant', order: 70, element: <ChatPage /> },
  { path: 'integrations', label: 'Integrations', icon: 'plug', section: 'Settings', order: 90, element: <IntegrationsPage /> },
];
