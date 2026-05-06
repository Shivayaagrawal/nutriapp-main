"""Dummy menu + strict JSON round-trip: no NaN/Infinity in embedded lab payload."""

from __future__ import annotations

import json
import math

from modules.optimization_bundle import build_comparison

# Binary-split style lines (qty > 1) — same shape as app-form.js output
DUMMY_DETAIL = """Masala dosa (×1), 70, 6
Masala dosa (×2), 140, 12
Paneer bowl (×1), 120, 18, 340, 0, 0, 1000000000000000.0
Paneer bowl (×4), 480, 72, 1360, 0, 0, 1000000000000000.0
Boiled eggs (×2), 80, 24"""


def _assert_no_nonfinite(obj: object, path: str = "") -> None:
    if isinstance(obj, float):
        assert math.isfinite(obj), f"non-finite float at {path or 'root'}: {obj!r}"
    elif isinstance(obj, dict):
        for k, v in obj.items():
            _assert_no_nonfinite(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _assert_no_nonfinite(v, f"{path}[{i}]")


def test_build_comparison_dummy_strict_json() -> None:
    c = build_comparison("320", DUMMY_DETAIL, max_calories=2000.0, taste_weight=0.0)
    _assert_no_nonfinite(c)
    raw = json.dumps(c, allow_nan=False)
    back = json.loads(raw)
    assert back["limit_rupees"] == 320.0
    assert "bnb" in back and back["bnb"].get("trace") is not None


def test_build_comparison_zero_budget_json_round_trip() -> None:
    """Budget 0 must still produce RFC-safe numbers for the browser."""
    d = """Snack, 40, 8\nMeal, 90, 20"""
    c = build_comparison("0", d, max_calories=None, taste_weight=0.0)
    _assert_no_nonfinite(c)
    json.dumps(c, allow_nan=False)
