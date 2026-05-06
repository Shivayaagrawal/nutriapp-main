from app import app


def test_api_optimize_json():
    """POST /api/optimize returns comparison JSON."""
    client = app.test_client()
    detail = "A, 3, 12\nB, 7, 42\nC, 5, 25\nD, 4, 40"
    res = client.post(
        "/api/optimize",
        json={"limit": "10", "detail": detail},
        content_type="application/json",
    )
    assert res.status_code == 200
    body = res.get_json()
    assert "bnb" in body and "dp" in body and "parsed_items" in body
    assert "pareto" in body and "scalar_samples" in body["pareto"]
    assert body["bnb"]["protein"] >= 0
    et = body["bnb"].get("execution_tree") or {}
    assert isinstance(et, dict) and et.get("nodes")
    assert et.get("replay_steps")


def test_api_optimize_missing_fields():
    client = app.test_client()
    assert client.post("/api/optimize", json={}).status_code == 400
