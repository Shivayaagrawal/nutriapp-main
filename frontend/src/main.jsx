import React from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-center"
      gutter={12}
      containerClassName="nutri-toaster-wrap"
      toastOptions={{
        duration: 2400,
        className: "nutri-glass-toast",
      }}
    />
  </React.StrictMode>
);
