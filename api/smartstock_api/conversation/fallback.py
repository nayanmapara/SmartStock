"""Built-in keyword answers (no AI). Used when there is no Gemini key, when Gemini is
unavailable, or when its answer fails the number check, so the chat always works.
Same behaviour as web/src/features/fa4-ask-smartstock/mockAnswers.js.
"""
from __future__ import annotations

import re

from ..store import StoreData, is_low_stock, money, suggested_order

WRITE_WORDS = re.compile(r"\b(delete|remove|change|update|set|add|edit|increase|decrease|order me|place an order)\b")

SUGGESTIONS = [
    "What were my top sellers last week?",
    "What should I restock?",
    "How much oat milk do I have?",
    "What is my inventory worth?",
]


def answer(data: StoreData, question: str) -> dict:
    q = question.lower()

    if is_write_request(q):
        return refused_write()

    if re.search(r"\b(top|best|sell(ing|ers)?)\b", q):
        top = sorted(data.products, key=lambda p: p["soldLastWeek"], reverse=True)[:3]
        return reply("Your top sellers last week were:", [[p["name"], f"{p['soldLastWeek']} sold"] for p in top],
                     "Square POS sales, last 7 days", ("/dashboard", "Open dashboard"))

    if re.search(r"restock|reorder|\blow\b|run(ning)? out", q):
        low = [p for p in data.products if is_low_stock(p)]
        rows = [[p["name"], f"{p['stock']} left - order {suggested_order(data, p)} from {data.supplier_of(p)['name']}"]
                for p in low]
        return reply(f"{len(low)} products are at or below their reorder point:", rows,
                     "Current stock and demand forecast", ("/reorder", "Open reorder list"))

    if re.search(r"worth|value", q):
        value = sum(p["stock"] * p["cost"] for p in data.products)
        return reply(f"Your stock is worth {money(value)} at cost.", [], "Current stock x unit cost",
                     ("/reports", "Inventory valuation report"))

    matches = data.find_products(q)
    if len(matches) == 1:
        p = matches[0]
        return reply(f"You have {p['stock']} {p['name']} in stock (reorder point {p['reorderAt']}).", [],
                     "Current stock levels", ("/products", "Open products"))

    loose = [p for p in data.products
             if any(w in q for w in p["name"].lower().split() if len(w) > 3)]
    if len(loose) > 1:
        return {"kind": "clarify", "text": "I found more than one product. Which one do you mean?",
                "rows": [], "options": [p["name"] for p in loose], "source": "", "link": None}
    if len(loose) == 1:
        return answer(data, f"how many {loose[0]['name']}")

    return {"kind": "refused", "rows": [], "options": [], "source": "", "link": None,
            "text": "Sorry, I can't answer that yet. Try asking about sales, stock levels, value or restocking."}


def is_write_request(question: str) -> bool:
    return bool(WRITE_WORDS.search(question.lower()))


def refused_write() -> dict:
    return {"kind": "refused", "rows": [], "options": [], "source": "",
            "text": "I can only read your data, so I can't make changes. You can edit stock on the Products page.",
            "link": {"to": "/products", "label": "Go to Products"}}


def reply(text: str, rows: list, source: str, link: tuple[str, str] | None) -> dict:
    return {"kind": "answer", "text": text, "rows": rows, "options": [], "source": source,
            "link": {"to": link[0], "label": link[1]} if link else None}
