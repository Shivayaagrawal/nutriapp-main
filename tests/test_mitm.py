import pytest

from modules import branch_and_bound as bnb
from modules import meet_in_middle as mitm


def test_mitm_matches_bnb_small():
    detail = "A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"
    b_prot, *_ = bnb.solve(10, detail)
    mt_prot, _, _, meta = mitm.solve_mitm(10, detail)
    assert meta.get("ok")
    assert pytest.approx(b_prot, rel=1e-9, abs=1e-9) == mt_prot
