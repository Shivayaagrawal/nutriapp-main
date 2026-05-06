import { createRoot } from "react-dom/client";
import React from "react";
import LoadingCatchGame from "./LoadingCatchGame.jsx";
import "./loading.css";

const STORAGE_KEY = "nutriapp_gh_loader_done";

let loaderFinishOnce = false;

function finishLoader() {
  if (loaderFinishOnce) return;
  loaderFinishOnce = true;
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch (_) {
    /* ignore private mode */
  }
  document.documentElement.classList.add("nutri-loader-done");
  const overlay = document.getElementById("nutri-loading-overlay");
  if (overlay) {
    overlay.classList.add("nutri-loading-overlay--exiting");
    window.setTimeout(() => {
      overlay.remove();
      document.body.classList.remove("nutri-loading-active");
    }, 480);
  } else {
    document.body.classList.remove("nutri-loading-active");
  }
}

const rootEl = document.getElementById("nutri-loading-root");
const overlay = document.getElementById("nutri-loading-overlay");

if (!rootEl) {
  /* Mount point missing — noop */
} else if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(STORAGE_KEY) === "1") {
  overlay?.remove();
  document.body.classList.remove("nutri-loading-active");
} else {
  document.body.classList.add("nutri-loading-active");
  createRoot(rootEl).render(
    <React.StrictMode>
      <LoadingCatchGame onComplete={finishLoader} />
    </React.StrictMode>
  );
}
