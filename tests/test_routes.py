from flask import Flask
from handlers.routes import configure_routes


def test_index():
    app = Flask(__name__, template_folder="../templates")
    configure_routes(app)
    app.testing = True
    client = app.test_client()
    response = client.get('/')
    assert response.status_code == 200


def test_app_post_calculate():
    app = Flask(__name__, template_folder="../templates")
    configure_routes(app)
    app.testing = True
    client = app.test_client()
    response = client.post(
        "/app",
        data={
            "limit": "200",
            "detail": "dosa, 70, 6.0\nidli, 45, 5.0\nchole, 110, 16.0",
        },
    )
    assert response.status_code == 200
    body = response.get_data(as_text=True)
    assert "Results" in body
    assert "Protein (optimised)" in body
    assert "Internal Server Error" not in body
