// Demand forecasting & reorder recommendations - owner: Shubham Bhardwaj
import ForecastPage from './ForecastPage.jsx';
import ReorderPage from './ReorderPage.jsx';

export const pages = [
  { path: 'forecasts', label: 'Forecasts', icon: 'chart', section: 'Planning', order: 50, element: <ForecastPage /> },
  { path: 'reorder', label: 'Reorder', icon: 'cart', section: 'Planning', order: 60, element: <ReorderPage /> },
];
