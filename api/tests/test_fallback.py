from smartstock_api.conversation import fallback


def test_top_sellers(data):
    a = fallback.answer(data, "What were my top sellers last week?")
    assert a["kind"] == "answer"
    assert [r[0] for r in a["rows"]] == ["Paper Cups 12oz", "Espresso Beans 1kg", "Oat Milk 1L"]


def test_restock_lists_low_stock_with_order_quantities(data):
    a = fallback.answer(data, "What should I restock?")
    assert a["text"].startswith("3 products")
    assert a["rows"][0] == ["Oat Milk 2L", "3 left - order 40 from Green Dairy Co."]
    assert a["link"]["to"] == "/reorder"


def test_write_requests_are_refused(data):
    a = fallback.answer(data, "Set oat milk stock to 20")
    assert a["kind"] == "refused" and a["link"]["to"] == "/products"


def test_ambiguous_product_asks_which_one(data):
    a = fallback.answer(data, "How much oat milk do I have?")
    assert a["kind"] == "clarify"
    assert a["options"] == ["Oat Milk 1L", "Oat Milk 2L"]


def test_exact_product(data):
    a = fallback.answer(data, "How many Almond Croissant do I have?")
    assert a["text"] == "You have 4 Almond Croissant in stock (reorder point 8)."


def test_unknown_question(data):
    assert fallback.answer(data, "Who won the hockey game?")["kind"] == "refused"
