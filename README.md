# NutriApp

A Flask web app that picks the **highest total protein** you can afford for a given **budget in Indian rupees (₹)**. You enter each dish with **price in ₹** and **protein in grams**. All on-screen text is in **Indian English** (₹, Indian menu examples, simple wording).

## Run locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Open **http://127.0.0.1:8000** (if the port is busy, change the port in `app.py` or run `FLASK_APP=app:app flask run --port=8001`).

## React frontend (Vite)

The SPA lives in **`frontend/`**. Start Flask first, then:

```bash
cd frontend && npm install && npm run dev
```

| URL | Purpose |
| --- | --- |
| **http://localhost:5173** | React UI (Vite proxies `/api` → Flask) |
| **http://127.0.0.1:8000** | Flask API & static routes |
| **http://127.0.0.1:8000/app** | Classic Jinja app (form POST, 3D B&B replay, charts) |

Production build: `cd frontend && npm run build` → output in `frontend/dist/` (serve with any static host; set `VITE_BACKEND_ORIGIN` if the API is not same-origin).

## How to use

1. Open **App** in the menu.
2. Set **Budget (₹)**.
3. Add one line per item: `dish name, price in rupees, protein in grams` (comma-separated, one dish per line).
4. Click **Calculate**.

**Example curl (dummy menu):**

```bash
curl -sS -X POST "http://127.0.0.1:8000/app" \
  -F "limit=200" \
  -F "detail=masala dosa, 70, 6.0
idli sambar, 45, 5.0
chole bhature, 110, 16.0"
```

You should get HTTP `200` and a **Results** section with max protein in grams.

## Optional: Docker

```bash
docker build -t nutriapp .
docker run -p 8000:8000 nutriapp
```

Graph visualisation in the browser needs Graphviz; on macOS: `brew install graphviz` if the tree does not draw.

---

Python 3.10+ and dependencies are listed in `requirements.txt`.
