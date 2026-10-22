// Every feature folder in src/features/<folder>/index.jsx exports `pages`:
//   [{ path, label, icon, section, order, element }]
// The app collects them automatically, so each team member only works inside
// their own folder and nobody has to edit a shared file to add a screen.
//
//   fa1-demand-forecasting   Shubham Bhardwaj
//   fa2-inventory-data       Rohit Patil
//   fa3-dashboard-reporting  Abhijot Kaur
//   fa4-ask-smartstock       Nayan Mapara
const modules = import.meta.glob('./features/*/index.jsx', { eager: true });

export const SECTIONS = ['Overview', 'Inventory', 'Planning', 'Assistant', 'Settings'];

export const PAGES = Object.values(modules)
  .flatMap((mod) => mod.pages ?? [])
  .sort((a, b) => a.order - b.order);

export const START_PAGE = PAGES[0]?.path ?? '';
