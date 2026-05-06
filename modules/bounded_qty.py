"""Binary splitting for bounded quantities (reduces repeated lines to O(log q) 0/1 items)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, List, Tuple


@dataclass(frozen=True)
class BoundedRow:
    name: str
    unit_weight: float
    unit_profit: float
    quantity: int


def binary_bundle(unit_weight: float, unit_profit: float, quantity: int) -> List[Tuple[float, float, str]]:
    """
    Produce bundles so any integer count up to ``quantity`` can be chosen with 0/1 items.
    Each tuple: ``(combined_price, combined_protein, label_suffix)``.
    """
    if quantity <= 0:
        return []
    out: List[Tuple[float, float, str]] = []
    k = 1
    remaining = quantity
    while remaining > 0:
        chunk = min(k, remaining)
        w_val = chunk * unit_weight
        p_val = chunk * unit_profit
        out.append((w_val, p_val, f"×{chunk}"))
        remaining -= chunk
        k <<= 1
    return out


def bounded_rows_to_detail(lines: Iterable[BoundedRow]) -> str:
    """Serialize ``BoundedRow`` instances with binary splitting into ``detail`` text."""
    rows: List[str] = []
    for row in lines:
        for w_val, p_val, suf in binary_bundle(row.unit_weight, row.unit_profit, row.quantity):
            label = f"{row.name.strip()} ({suf.strip()})"
            rows.append(f"{label}, {w_val}, {p_val}")
    return "\n".join(rows)
