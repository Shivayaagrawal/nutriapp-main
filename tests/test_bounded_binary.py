"""Binary splitting produces O(log q) bundles."""

import pytest

from modules.bounded_qty import binary_bundle


def test_binary_bundle_length():
    b = binary_bundle(10.0, 50.0, 13)
    assert len(b) <= 5
    ws = sum(t[0] for t in b)
    ps = sum(t[1] for t in b)
    assert abs(ws - 130.0) < 1e-6
    assert abs(ps - 650.0) < 1e-6


def test_binary_bundle_quantity_one():
    b = binary_bundle(7.0, 3.0, 1)
    assert len(b) == 1
    assert pytest.approx(b[0][0]) == 7.0
