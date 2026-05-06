import React, { useCallback, useEffect, useRef, useState } from "react";

const FOODS = ["🍛", "🍜", "🥗", "🍕", "🧀", "🍙", "🥙", "🌯", "🍲", "🫛"];

function randBetween(a, b) {
  return a + Math.random() * (b - a);
}

export default function LoadingCatchGame({ onComplete }) {
  const stageRef = useRef(null);
  const rafRef = useRef(0);
  const dimsRef = useRef({ w: 320, h: 260 });
  const dishesRef = useRef([]);
  const basketXRef = useRef(0.5);
  const spawnTimerRef = useRef(0);
  const burstRef = useRef(false);
  const caughtRef = useRef(0);
  const completingRef = useRef(false);

  const [basketNorm, setBasketNorm] = useState(0.5);
  const [caught, setCaught] = useState(0);
  const [catchLog, setCatchLog] = useState([]);
  const [, bumpDims] = useState(0);
  const [, bump] = useState(0);

  const basketPx = basketNorm * dimsRef.current.w;

  const pushBasket = useCallback((clientX) => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(0.06, Math.min(0.94, (clientX - r.left) / r.width));
    basketXRef.current = x;
    setBasketNorm(x);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      dimsRef.current = { w: Math.max(40, r.width), h: Math.max(40, r.height) };
      bumpDims((n) => n + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onMove = (e) => {
      pushBasket(e.clientX);
    };
    const onTouch = (e) => {
      if (!e.touches[0]) return;
      pushBasket(e.touches[0].clientX);
      e.preventDefault();
    };
    const stage = stageRef.current;
    if (!stage) return undefined;
    stage.addEventListener("mousemove", onMove);
    stage.addEventListener("mousedown", onMove);
    stage.addEventListener("touchmove", onTouch, { passive: false });
    stage.addEventListener("touchstart", onTouch, { passive: false });
    return () => {
      stage.removeEventListener("mousemove", onMove);
      stage.removeEventListener("mousedown", onMove);
      stage.removeEventListener("touchmove", onTouch);
      stage.removeEventListener("touchstart", onTouch);
    };
  }, [pushBasket]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowLeft") {
        basketXRef.current = Math.max(0.06, basketXRef.current - 0.045);
        setBasketNorm(basketXRef.current);
      }
      if (e.key === "ArrowRight") {
        basketXRef.current = Math.min(0.94, basketXRef.current + 0.045);
        setBasketNorm(basketXRef.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    dishesRef.current = [];
    burstRef.current = false;
    caughtRef.current = 0;
    completingRef.current = false;
    spawnTimerRef.current = 0;
    setCaught(0);
    setCatchLog([]);

    const basketHalf = 48;
    const basketBottomPad = 12;
    const basketTopOffset = 34;

    const loop = () => {
      const { w, h } = dimsRef.current;
      if (w < 40 || h < 40) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      if (!burstRef.current) {
        spawnTimerRef.current += 16;
        const spawnMs = caughtRef.current >= 1 ? 820 : 950;
        const maxAir = caughtRef.current >= 2 ? 8 : 7;
        if (spawnTimerRef.current > spawnMs && dishesRef.current.length < maxAir) {
          spawnTimerRef.current = 0;
          dishesRef.current.push({
            id: `${performance.now()}-${Math.random().toString(36).slice(2)}`,
            x: randBetween(0.08, 0.92) * w,
            y: -20,
            vy: randBetween(1.9, 3.6),
            emoji: FOODS[(Math.random() * FOODS.length) | 0],
          });
        }
      }

      const bx = basketXRef.current * w;
      const basketY = h - basketBottomPad - basketTopOffset;

      if (!burstRef.current) {
        dishesRef.current = dishesRef.current.filter((d) => {
          d.y += d.vy;
          const caughtHere =
            d.y >= basketY - 8 &&
            d.y <= basketY + 22 &&
            Math.abs(d.x - bx) < basketHalf + 18;

          if (caughtHere && caughtRef.current < 3 && !completingRef.current) {
            caughtRef.current += 1;
            setCaught(caughtRef.current);
            setCatchLog((prev) => [
              ...prev.slice(-4),
              { id: `${performance.now()}`, emoji: d.emoji, n: caughtRef.current },
            ]);
            if (caughtRef.current >= 3) {
              burstRef.current = true;
              dishesRef.current = [];
              completingRef.current = true;
              window.setTimeout(() => {
                onComplete?.();
              }, 520);
            }
            return false;
          }

          return d.y < h + 40;
        });
      }

      bump((t) => (t + 1) % 99999);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [onComplete]);

  const pct = Math.min(100, Math.round((caught / 3) * 100));

  const dishesList = dishesRef.current;

  return (
    <div className="nutri-loading-shell">
      <h2 id="nutri-loader-heading" className="visually-hidden">
        Loading NutriApp workspace — catch dishes into the basket
      </h2>
      <header className="nutri-loading-header">
        <span className="nutri-loading-header-dot" aria-hidden />
        <span className="nutri-loading-header-title">nutriapp / workspace</span>
        <span className="nutri-loading-header-meta">GitHub vibe loader</span>
      </header>

      <div className="nutri-loading-console" aria-live="polite">
        <p className="nutri-loading-console-line">
          <span className="prompt">➜</span>
          <strong>~/menus</strong> initializing optimiser…
        </p>
        <p className="nutri-loading-console-line">
          <span className="prompt">$</span> fetch favourites —{" "}
          <span style={{ color: "var(--gh-green)" }}>catch 3 dishes</span> into the basket
        </p>
        <div className="nutri-loading-progress" role="progressbar" aria-valuenow={pct}>
          <div className="nutri-loading-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        {catchLog.length > 0 && (
          <ul className="nutri-loading-job-log" aria-label="Catch log">
            {catchLog.map((row) => (
              <li key={row.id} className="nutri-loading-job-step">
                <span className="nutri-loading-job-check" aria-hidden>
                  ✓
                </span>
                <span>
                  Basket ← {row.emoji} dish <span className="nutri-loading-job-meta">({row.n}/3)</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="nutri-loading-body">
        <p className="nutri-loading-hint">
          Move basket with <kbd>←</kbd>
          <kbd>→</kbd>, drag, or touch · dishes fall continuously
        </p>

        <div className="nutri-loading-stage-wrap">
          <div className="nutri-loading-stage" ref={stageRef}>
            {dishesList.map((d) => (
              <span
                key={d.id}
                className="nutri-loading-dish"
                style={{ left: d.x, top: d.y }}
                aria-hidden
              >
                {d.emoji}
              </span>
            ))}
            <div className="nutri-loading-basket" style={{ left: basketPx }} />
          </div>
        </div>

        <div className="nutri-loading-score">
          <span className="nutri-loading-score-count">
            caught <span className="dim">{caught}</span> / 3
          </span>
          <span style={{ color: "var(--gh-muted)", fontSize: "11px" }}>
            Menu optimiser unlocks next
          </span>
        </div>

        <div className="nutri-loading-footer">
          <button type="button" className="nutri-loading-skip" onClick={() => onComplete?.()}>
            Skip setup (same as completing)
          </button>
        </div>
      </div>
    </div>
  );
}
