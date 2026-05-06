import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import "./App.css";

const DEFAULT_DETAIL = `masala dosa, 70, 6.0
idli sambar, 45, 5.0
chole bhature, 110, 16.0`;

const BACKEND_DEFAULT = "http://127.0.0.1:8000";

export default function App() {
  const [limit, setLimit] = useState("200");
  const [maxCalories, setMaxCalories] = useState("");
  const [detail, setDetail] = useState(DEFAULT_DETAIL);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const urls = useMemo(() => {
    const react = typeof window !== "undefined" ? window.location.origin : "http://localhost:5173";
    return {
      react,
      backend: import.meta.env.VITE_BACKEND_ORIGIN || BACKEND_DEFAULT,
      classicApp: `${import.meta.env.VITE_BACKEND_ORIGIN || BACKEND_DEFAULT}/app`,
    };
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    const body = {
      limit,
      detail,
      max_calories: maxCalories.trim() ? Number(maxCalories) : null,
    };
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || `Request failed (${res.status})`);
        return;
      }
      setResult(data);
      const prot = data.bnb?.protein;
      if (prot != null) toast.success(`Optimal protein: ${prot} g`);
    } catch (err) {
      toast.error(err.message || "Network error — is Flask running on port 8000?");
    } finally {
      setLoading(false);
    }
  }

  const bnb = result?.bnb;
  const names = bnb?.selected;

  return (
    <>
      <div className="nutri-root-bg" aria-hidden />
      <div className="nutri-main">
        <header className="app-header glass-panel">
          <h1 className="app-title">NutriApp</h1>
          <p className="app-sub">
            React frontend · maximise protein (g) within your ₹ budget. API:{" "}
            <code className="mono">POST /api/optimize</code>
          </p>
        </header>

        <form className="glass-panel app-form" onSubmit={onSubmit}>
          <label className="label-glass">
            Daily budget (₹)
            <input
              className="input-glass mono"
              type="text"
              inputMode="decimal"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              required
            />
          </label>
          <label className="label-glass">
            Max calories (optional)
            <input
              className="input-glass mono"
              type="number"
              min={0}
              step={1}
              value={maxCalories}
              onChange={(e) => setMaxCalories(e.target.value)}
              placeholder="e.g. 2200"
            />
          </label>
          <label className="label-glass">
            Menu (one line per dish: name, ₹ price, protein g)
            <textarea
              className="input-glass mono textarea-glass"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              rows={8}
              spellCheck={false}
            />
          </label>
          <button className="btn-glass-primary" type="submit" disabled={loading}>
            {loading ? "Calculating…" : "Calculate maximum protein"}
          </button>
        </form>

        {result && bnb && (
          <section className="glass-panel app-results">
            <h2 className="results-title">Results</h2>
            <p className="mono results-line">
              <strong>Protein</strong> · {bnb.protein} g · <strong>Time</strong> ·{" "}
              {typeof bnb.time_sec === "number" ? `${bnb.time_sec.toFixed(4)} s` : "—"}
            </p>
            {Array.isArray(names) && names.length > 0 && (
              <>
                <p className="form-label-glass">Best combo</p>
                <ol className="ordered">
                  {names.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ol>
              </>
            )}
            <p className="small-muted">
              Full comparison JSON (DP, greedy, trace…) is in the browser devtools network
              response. For the 3D B&amp;B replay and charts, open the classic app (same run via
              form POST).
            </p>
          </section>
        )}
      </div>

      <footer className="nutri-link-footer">
        <span>
          <strong>React UI:</strong>{" "}
          <a href={urls.react}>{urls.react}</a>
        </span>
        <span>
          <strong>Flask API:</strong>{" "}
          <a href={urls.backend}>{urls.backend}</a>
        </span>
        <span>
          <strong>Classic app (Jinja + 3D replay):</strong>{" "}
          <a href={urls.classicApp}>{urls.classicApp}</a>
        </span>
      </footer>
    </>
  );
}
