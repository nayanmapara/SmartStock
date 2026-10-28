"""The API must calculate exactly what web/src/data/store.js shows on the pages."""
import math

from smartstock_api.store import days_of_cover, is_low_stock, stock_risk, suggested_order


def product(data, sku):
    return next(p for p in data.products if p["sku"] == sku)


def test_loads_sample_data(data):
    assert data.store["name"] == "Maple Street Cafe"
    assert len(data.products) == 8
    assert {s["id"] for s in data.suppliers} == {"S1", "S2", "S3", "S4"}


def test_low_stock_matches_reorder_point(data):
    low = [p["sku"] for p in data.products if is_low_stock(p)]
    assert low == ["BEV-002", "BAK-002", "SUP-001"]


def test_days_of_cover_and_risk(data):
    oat2 = product(data, "BEV-002")          # 3 in stock, 2.5/day, lead time 3 days
    assert math.isclose(days_of_cover(oat2), 1.2)
    assert stock_risk(data, oat2) == "high"
    assert stock_risk(data, product(data, "BEV-003")) == "low"


def test_suggested_order_same_formula_as_web(data):
    # ceil(2.5 * (3 + 14) - 3) = ceil(39.5) = 40
    assert suggested_order(data, product(data, "BEV-002")) == 40
    # Sparkling water has plenty: never negative
    assert suggested_order(data, product(data, "BEV-003")) == 0


def test_find_products_by_name(data):
    assert [p["sku"] for p in data.find_products("how many Almond Croissant left?")] == ["BAK-002"]
