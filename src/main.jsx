import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { StoreProvider } from "./lib/store.jsx";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/manrope/700.css";
import "./styles.css";

// V13: errors are kept (without personal data) for System Admin's "System health" screen.
const logError = (message, where) => {
  try {
    const list = JSON.parse(localStorage.getItem("tijapass-v13-errors") || "[]");
    list.unshift({ at: new Date().toISOString(), message: String(message).slice(0, 200), where: String(where || "").slice(0, 120) });
    localStorage.setItem("tijapass-v13-errors", JSON.stringify(list.slice(0, 100)));
  } catch { /* ignore */ }
};
window.addEventListener("error", (e) => logError(e.message, `${e.filename || ""}:${e.lineno || ""}`));
window.addEventListener("unhandledrejection", (e) => logError(e.reason?.message || e.reason, "promise"));

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>
);
