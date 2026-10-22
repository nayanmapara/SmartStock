// Inventory data: products, stock levels and suppliers - owner: Rohit Patil
import ProductsPage from './ProductsPage.jsx';

export const pages = [
  { path: 'products', label: 'Products', icon: 'box', section: 'Inventory', order: 30, element: <ProductsPage /> },
];
