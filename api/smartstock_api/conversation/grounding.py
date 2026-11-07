"""NumberGroundingCheck: every number in an answer must come from the store data.

If Gemini writes a figure that isn't in the context (or a simple total of the rows
it shows), the answer is rejected and the built-in answer is used instead (BRU-10).
"""
from __future__ import annotations

import re
from typing import Iterable

NUMBER = re.compile(r"(?<![A-Za-z])[-+]?\$?\d[\d,]*(?:\.\d+)?%?")
SMALL_COUNTS = set(range(0, 32))  # counts of products, days in a month, "top 3", etc.


def _to_float(token: str) -> float | None:
    t = token.replace("$", "").replace(",", "").replace("%", "").lstrip("+")
    try:
        return float(t)
    except ValueError:
        return None


def numbers_in(text: str) -> list[float]:
    out = []
    for m in NUMBER.finditer(text or ""):
        v = _to_float(m.group())
        if v is not None:
            out.append(abs(v))
    return out


def _walk(value) -> Iterable[float]:
    if isinstance(value, bool):
        return
    if isinstance(value, (int, float)):
        yield abs(float(value))
    elif isinstance(value, str):
        yield from numbers_in(value)
    elif isinstance(value, dict):
        for k, v in value.items():
            yield from _walk(k)
            yield from _walk(v)
    elif isinstance(value, (list, tuple)):
        for v in value:
            yield from _walk(v)


class NumberGroundingCheck:
    def __init__(self, context: dict):
        allowed = set()
        for v in _walk(context):
            allowed.update({v, round(v), round(v, 1), round(v, 2)})
            if v <= 1:
                allowed.add(round(v * 100))  # 0.9 accuracy shown as 90%
        self.allowed = allowed

    def _ok(self, v: float, extra: set[float]) -> bool:
        if v in SMALL_COUNTS and v == int(v):
            return True
        pool = self.allowed | extra
        # Only rounding differences are tolerated: 1,234 for 1234.4, or 2.6 for 2.60.
        tolerance = 0.5 if v == int(v) else 0.011
        return any(abs(v - a) <= tolerance for a in pool)

    def ungrounded(self, text: str, rows: list[list[str]] | None = None) -> list[float]:
        """Numbers in the answer that can't be traced to the data (empty list = answer is grounded)."""
        rows = rows or []
        row_values = [numbers_in(str(cell)) for r in rows for cell in r[1:]]
        # A total of the figures shown in the table is fine ("3 + 40 + 60 = 103 units").
        firsts = [vals[0] for vals in row_values if vals]
        extra = {round(sum(firsts), 2)} if firsts else set()
        found = numbers_in(text) + [v for r in rows for cell in r for v in numbers_in(str(cell))]
        return sorted({v for v in found if not self._ok(v, extra)})
