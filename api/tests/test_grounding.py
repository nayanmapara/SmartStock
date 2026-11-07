from smartstock_api.conversation.context import build_context
from smartstock_api.conversation.grounding import NumberGroundingCheck, numbers_in


def test_numbers_in_handles_money_percent_and_commas():
    assert numbers_in("Worth $1,234.50, 90% accurate, order 40 units") == [1234.5, 90.0, 40.0]


def test_context_has_store_rules_and_precomputed_figures(data):
    ctx = build_context(data)
    assert ctx["store"]["name"] == "Maple Street Cafe"
    oat2 = next(p for p in ctx["products"] if p["sku"] == "BEV-002")
    assert oat2["suggestedOrder"] == 40 and oat2["stockRisk"] == "high" and oat2["lowStock"] is True
    assert ctx["totals"]["lowStockCount"] == 3
    assert "/reorder" in ctx["pages"]


def test_real_figures_pass(data):
    check = NumberGroundingCheck(build_context(data))
    text = "You have 3 Oat Milk 2L left; order 40 from Green Dairy Co. (lead time 3 days). Accuracy is 91%."
    assert check.ungrounded(text) == []


def test_made_up_figure_fails(data):
    check = NumberGroundingCheck(build_context(data))
    assert check.ungrounded("You sold 999 croissants last week.") == [999.0]


def test_total_of_shown_rows_is_allowed(data):
    check = NumberGroundingCheck(build_context(data))
    rows = [["Oat Milk 2L", "40 units"], ["Almond Croissant", "43 units"], ["Paper Cups 12oz", "302 units"]]
    assert check.ungrounded("Order 385 units in total.", rows) == []
    assert check.ungrounded("Order 386 units in total.", rows) == [386.0]
