"""Builds the store context Gemini answers from.

Everything the assistant may say is precomputed here with the same rules the web
pages use, so Gemini only has to pick and phrase figures, never invent them.
The NumberGroundingCheck then verifies every number in the answer appears here.
"""
from __future__ import annotations

import math

from ..store import StoreData, days_of_cover, is_low_stock, stock_risk, suggested_order

# Pages the answer may link to (must exist in web/src/features/*/index.jsx).
PAGES = {
    "/dashboard": "Dashboard: sales, inventory value, low-stock alerts, top sellers",
    "/reports": "Reports: sales summary, inventory valuation, slow movers (CSV download)",
    "/products": "Products: catalogue, stock levels, add product, adjust stock",
    "/suppliers": "Suppliers: contacts and delivery lead times",
    "/forecasts": "Forecasts: expected demand per product for 7, 14 or 30 days",
    "/reorder": "Reorder: suggested order quantities grouped by supplier",
    "/integrations": "Integrations: Square POS sync and assistant status",
}

RULES = {
    "lowStock": "A product is low on stock when stock <= reorderPoint.",
    "daysOfCover": "daysOfCover = stock / forecastPerDay (how many days the stock lasts).",
    "stockRisk": "high = runs out before a new order from the supplier could arrive (daysOfCover <= leadTimeDays); "
                 "medium = runs out within 7 days after that; low = otherwise.",
    "suggestedOrder": "suggestedOrder = forecastPerDay x (leadTimeDays + 14) - stock, rounded up, never below 0.",
    "forecast": "forecastNext7/14/30Days = forecastPerDay x days, rounded.",
    "value": "stockValueAtCost = stock x unitCost. revenueLastWeek = soldLastWeek x price.",
    "accuracy": "forecastAccuracyPct compares past forecasts with actual sales over the last 4 weeks; the target is 80% or more.",
}


def _r(x: float, nd: int = 2) -> float | int:
    if x is None or (isinstance(x, float) and math.isinf(x)):
        return None
    v = round(float(x), nd)
    return int(v) if v == int(v) else v


def build_context(data: StoreData) -> dict:
    products = []
    for p in data.products:
        sup = data.supplier_of(p) or {}
        cover = days_of_cover(p)
        products.append({
            "sku": p["sku"],
            "name": p["name"],
            "category": p["category"],
            "supplier": sup.get("name"),
            "leadTimeDays": data.lead_days(p),
            "stock": p["stock"],
            "reorderPoint": p["reorderAt"],
            "lowStock": is_low_stock(p),
            "price": _r(p["price"]),
            "unitCost": _r(p["cost"]),
            "forecastPerDay": _r(p["dailyDemand"], 1),
            "forecastNext7Days": round(p["dailyDemand"] * 7),
            "forecastNext14Days": round(p["dailyDemand"] * 14),
            "forecastNext30Days": round(p["dailyDemand"] * 30),
            "daysOfCover": _r(cover, 1),
            "stockRisk": stock_risk(data, p),
            "suggestedOrder": suggested_order(data, p),
            "soldLastWeek": p["soldLastWeek"],
            "revenueLastWeek": _r(p["soldLastWeek"] * p["price"]),
            "stockValueAtCost": _r(p["stock"] * p["cost"]),
            "forecastAccuracyPct": round(p.get("accuracy", 0) * 100),
        })
    low = [x for x in products if x["lowStock"]]
    weekly_total = sum(d["units"] for d in data.weekly_sales)
    return {
        "store": {"name": data.store["name"], "owner": data.store["owner"], "currency": "CAD"},
        "rules": RULES,
        "totals": {
            "productCount": len(products),
            "lowStockCount": len(low),
            "highRiskCount": sum(1 for x in products if x["stockRisk"] == "high"),
            "inventoryValueAtCost": _r(sum(x["stockValueAtCost"] for x in products)),
            "revenueLastWeek": _r(sum(x["revenueLastWeek"] for x in products)),
            "unitsSoldLastWeekAllProducts": sum(x["soldLastWeek"] for x in products),
            "unitsSoldThisWeekByDay": {d["day"]: d["units"] for d in data.weekly_sales},
            "unitsSoldThisWeekTotal": weekly_total,
            "averageForecastAccuracyPct": round(sum(x["forecastAccuracyPct"] for x in products) / max(1, len(products))),
        },
        "suppliers": [{"name": s["name"], "email": s["contact"], "phone": s["phone"], "leadTimeDays": s["leadTimeDays"]}
                      for s in data.suppliers],
        "products": products,
        "pages": PAGES,
    }
