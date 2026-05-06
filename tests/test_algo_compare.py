"""Cross-check DP / Greedy / BnB on shared fixtures."""

import pytest

from modules import branch_and_bound as bnb
from modules import greedy as gr
from modules import knapsack_dp as kd


SMALL_OK = """A, 3, 12
B, 7, 42
C, 5, 25
D, 4, 40"""

DECIMAL_MIX = """A, 2, 40
B, 3.14, 50
C, 1.98, 100
D, 5, 95
E, 3, 30"""


def test_dp_matches_bnb_small():
    budget = 10
    b_prot, *_ = bnb.solve(budget, SMALL_OK)
    dp_prot, *_rest = kd.solve_dp_01(budget, SMALL_OK)
    assert pytest.approx(b_prot, rel=1e-9, abs=1e-9) == dp_prot


def test_dp_matches_bnb_decimals():
    budget = 10
    b_prot, *_ = bnb.solve(budget, DECIMAL_MIX)
    dp_prot, names, *_ = kd.solve_dp_01(budget, DECIMAL_MIX)
    assert pytest.approx(b_prot, rel=1e-6, abs=1e-6) == dp_prot
    assert b_prot > 200


@pytest.mark.parametrize(
    ("detail", "cap"),
    [
        ('A, 2, 40\nB, 4, 3\nC, 6, 1\nD, 5, 4', 8),
        ("X, 30, 10\nY, 10, 20\nZ, 40, 30\nW, 20, 40", 40),
    ],
)
def test_dp_always_leq_fractional_upper_bound(detail, cap):
    dp_prot, _, _, meta_dp = kd.solve_dp_01(cap, detail)
    frac, meta_frac = gr.solve_fractional(cap, detail)
    assert meta_dp["ok"], meta_dp
    assert meta_frac["ok"]
    assert dp_prot <= frac + 1e-6
