"""Read-only access to the store's data and the same inventory calculations the web
app uses (web/src/data/store.js). Until the MongoDB repositories exist, the data
comes from web/src/data/sample-data.json, so the chatbot and the pages always agree.
"""
from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from threading import Lock

DEFAULT_LEAD_DAYS = 3


@dataclass(frozen=True)
class StoreData:
    store: dict
    categories: list[str]
    suppliers: list[dict]
    products: list[dict]
    weekly_sales: list[dict]

    # --- lookups -------------------------------------------------------------
    def supplier_of(self, product: dict) -> dict | None:
        return next((s for s in self.suppliers if s["id"] == product.get("supplierId")), None)

    def lead_days(self, product: dict) -> int:
        sup = self.supplier_of(product)
        return int(sup["leadTimeDays"]) if sup else DEFAULT_LEAD_DAYS

    def find_products(self, text: str) -> list[dict]:
        """Products whose full name appears in the text (case-insensitive)."""
        t = text.lower()
        hits = [p for p in self.products if p["name"].lower() in t]
        # "Almond Croissant" also contains "Croissant": keep only the longest names.
        return [p for p in hits
                if not any(o is not p and p["name"].lower() in o["name"].lower() for o in hits)]


# --- the same rules as store.js ----------------------------------------------------
def is_low_stock(p: dict) -> bool:
    return p["stock"] <= p["reorderAt"]


def days_of_cover(p: dict) -> float:
    return p["stock"] / p["dailyDemand"] if p.get("dailyDemand", 0) > 0 else math.inf


def stock_risk(data: StoreData, p: dict) -> str:
    """high: runs out before a new order could arrive; medium: within a week after that."""
    cover, lead = days_of_cover(p), data.lead_days(p)
    if cover <= lead:
        return "high"
    if cover <= lead + 7:
        return "medium"
    return "low"


def suggested_order(data: StoreData, p: dict) -> int:
    """Enough to cover the supplier lead time plus two weeks of forecast demand."""
    return max(0, math.ceil(p.get("dailyDemand", 0) * (data.lead_days(p) + 14) - p["stock"]))


def money(value: float) -> str:
    return f"${value:,.2f}"


# --- loading -----------------------------------------------------------------------
_cache: dict[Path, tuple[float, StoreData]] = {}
_lock = Lock()


def load_store(path: Path) -> StoreData:
    """Load (and cache until the file changes) the store data JSON."""
    path = Path(path)
    mtime = path.stat().st_mtime
    with _lock:
        hit = _cache.get(path)
        if hit and hit[0] == mtime:
            return hit[1]
        raw = json.loads(path.read_text(encoding="utf-8"))
        data = StoreData(store=raw["store"], categories=raw["categories"], suppliers=raw["suppliers"],
                         products=raw["products"], weekly_sales=raw["weeklySales"])
        _cache[path] = (mtime, data)
        return data
