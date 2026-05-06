"""Extended menu line parsing (calories, taste, prep, stock)."""

import pytest

from modules.parser import parse_detail


def test_parse_three_field_line():
    items = parse_detail("A, 2, 10\nB, 3, 5")
    assert len(items) == 2
    assert items[0].calories == 0.0
    assert items[0].taste == 0.0


def test_parse_seven_field_line():
    detail = "Paneer, 100, 20, 300, 8, 15, 2"
    items = parse_detail(detail)
    assert len(items) == 1
    it = items[0]
    assert it.name == "Paneer"
    assert it.price == 100
    assert it.protein == 20
    assert it.calories == 300
    assert it.taste == 8
    assert it.prep_min == 15
    assert it.stock == 2


def test_reject_price_below_one_paisa():
    """``price_to_paise`` uses rounding — sub-paisa values can become 0 paise and break discrete solvers."""
    with pytest.raises(ValueError, match="one paisa"):
        parse_detail("A, 0.004, 10")
