"""Parse menu `detail` strings into stable item records and paise scaling helpers."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Tuple

# ₹ → integer weight in paise (1 rupee = 100 paise) for DP / MITM.
PAISE_PER_RUPEE = 100
# Refuse DP/O(nW) when scaled capacity exceeds this (memory ~ 8 bytes per float cell).
MAX_DP_CAPACITY_PAISE = 2_000_000


@dataclass(frozen=True)
class Item:
    """One 0/1 knapsack row: price in ₹, protein in g, stable input order index."""

    index: int
    name: str
    price: float  # rupees
    protein: float  # grams
    calories: float = 0.0  # kcal (optional constraint axis)
    taste: float = 0.0  # unitless score, combined with protein when taste_weight > 0
    prep_min: float = 0.0  # metadata (scheduling hook)
    stock: float = math.inf  # metadata / future cap (logical stock per line)

    def effective_protein(self, taste_weight: float) -> float:
        """Scalarized objective term maximized by BnB / DP when taste_weight is set."""
        return self.protein + taste_weight * self.taste


def _parse_line(line: str) -> Tuple[str, float, float, float, float, float, float]:
    """
    ``name, price, protein`` or seven fields from the right:
    ``name, price, protein, calories, taste, prep_min, stock``.
    Name may contain commas; numeric fields are taken as the last 2 or 6 segments.
    """
    parts = [s.strip() for s in line.rsplit(",", 6)]
    if len(parts) == 3:
        name, ps, prs = parts
        price = float(ps)
        protein = float(prs)
        return name, price, protein, 0.0, 0.0, 0.0, math.inf
    if len(parts) == 7:
        name = parts[0]
        price = float(parts[1])
        protein = float(parts[2])
        calories = float(parts[3])
        taste = float(parts[4])
        prep_min = float(parts[5])
        stock = float(parts[6])
        if stock <= 0 or not math.isfinite(stock):
            stock = math.inf
        return name, price, protein, calories, taste, prep_min, stock
    raise ValueError(
        f"Each line needs name, price, protein — or seven fields: "
        f"name, price, protein, calories, taste, prep_min, stock. Got: {line!r}"
    )


def parse_detail(detail: str) -> List[Item]:
    """Parse menu lines into ``Item`` rows (0/1 pieces after any client-side bundling)."""
    lines = [ln.strip() for ln in detail.replace("\r\n", "\n").split("\n") if ln.strip()]
    items: List[Item] = []
    for i, line in enumerate(lines):
        name, price, protein, calories, taste, prep_min, stock = _parse_line(line)
        if not math.isfinite(price) or price <= 0:
            raise ValueError(
                f"Price must be a finite number > 0 ₹ (needed for density / knapsack). Problem line: {line!r}"
            )
        if price_to_paise(price) < 1:
            raise ValueError(
                f"Price must be at least ₹0.01 (one paisa after rounding) for discrete solvers; "
                f"got ~{price} ₹. Problem line: {line!r}"
            )
        if not math.isfinite(protein) or protein < 0:
            raise ValueError(
                f"Protein must be a finite number ≥ 0 g. Problem line: {line!r}"
            )
        if calories < 0 or taste < 0 or prep_min < 0:
            raise ValueError(f"calories, taste, prep_min must be ≥ 0. Problem line: {line!r}")
        items.append(
            Item(
                index=i,
                name=name,
                price=price,
                protein=protein,
                calories=calories,
                taste=taste,
                prep_min=prep_min,
                stock=stock,
            )
        )
    if not items:
        raise ValueError(
            "Add at least one line: dish name, price in ₹, protein in g"
        )
    return items


def budget_to_paise(limit: str | float | int) -> int:
    """Floor budget in rupees to whole paise capacity (matches greedy use of discrete fill)."""
    w = float(limit)
    return int(w * PAISE_PER_RUPEE + 1e-9)


def price_to_paise(price: float) -> int:
    return int(round(price * PAISE_PER_RUPEE))


def items_to_paise_weights(items: List[Item]) -> List[int]:
    return [price_to_paise(it.price) for it in items]
