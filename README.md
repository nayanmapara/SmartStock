# SmartStock
Inventory Analysis for Small Businesses

## Web UI (prototype)

The first version of the SmartStock web app lives in [`web/`](web/). It is a React + Vite single-page app
with sample data (no backend yet), split into the four feature areas:

| Area | Folder | Owner |
|---|---|---|
| FA1 Demand Forecasting | `web/src/features/fa1-demand-forecasting/` | Shubham Bhardwaj |
| FA2 Inventory Data | `web/src/features/fa2-inventory-data/` | Rohit Patil |
| FA3 Dashboard & Reporting | `web/src/features/fa3-dashboard-reporting/` | Abhijot Kaur |
| FA4 Ask SmartStock & POS | `web/src/features/fa4-ask-smartstock/` | Nayan Mapara |

The app shell (`web/src/App.jsx`, `web/src/areas.js`) finds each feature folder automatically, so work only
inside your own folder and you will not conflict with anyone else.

### Run it locally

Needs [Node.js 20 LTS](https://nodejs.org/) or newer.

```powershell
cd web
npm install
npm run dev
```

The site opens at http://localhost:5173.
