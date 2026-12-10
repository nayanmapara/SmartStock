// Inventory data: products, stock levels and suppliers - owner: Rohit Patil
import ProductsPage from './ProductsPage.jsx';
import SuppliersPage from './SuppliersPage.jsx';
import './fa2.css';

export const pages = [
  { path: 'products', label: 'Products', icon: 'box', section: 'Inventory', order: 30, element: <ProductsPage /> },
  { path: 'suppliers', label: 'Suppliers', icon: 'truck', section: 'Inventory', order: 40, element: <SuppliersPage /> },
];
