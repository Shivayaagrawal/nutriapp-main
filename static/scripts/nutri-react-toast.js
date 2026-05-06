/**
 * React + react-hot-toast: liquid-glass toasts for BnB replay step feedback.
 * Loaded as type="module"; dependencies resolve via import map in app.html.
 */
import React from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "react-hot-toast";

const host = document.getElementById("nutri-toast-root");
if (host) {
  const root = createRoot(host);
  root.render(
    React.createElement(Toaster, {
      position: "top-center",
      reverseOrder: false,
      gutter: 12,
      containerClassName: "nutri-toaster-wrap",
      toastOptions: {
        duration: 2200,
        className: "nutri-glass-toast",
      },
    })
  );
}

let maxReplayStep = 0;
try {
  const raw = document.getElementById("comparison-data");
  if (raw && raw.textContent.trim()) {
    const data = JSON.parse(raw.textContent.trim());
    const replay = data.bnb && data.bnb.execution_tree && data.bnb.execution_tree.replay_steps;
    if (Array.isArray(replay)) maxReplayStep = Math.max(0, replay.length - 1);
  }
} catch (_) {}

let debounceTimer = null;
let lastShown = -1;

function showReplayToast(step) {
  const s = Math.max(0, Math.min(maxReplayStep, step));
  if (s === lastShown) return;
  lastShown = s;
  toast.success(`Replay step ${s} / ${maxReplayStep}`, {
    id: "nutri-bnb-replay-step",
    duration: 2200,
  });
}

window.addEventListener(
  "nutri-bnb-step",
  (ev) => {
    const step = ev && ev.detail && typeof ev.detail.step === "number" ? ev.detail.step : null;
    if (step == null || Number.isNaN(step)) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => showReplayToast(step), 320);
  },
  false
);
