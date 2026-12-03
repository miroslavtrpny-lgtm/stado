import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import App from "./App";

// Po nasazení nové verze má mobil v paměti starou stránku, která hledá už smazané soubory.
// Místo zaseknutí stránku jednou obnovíme → načte se nová verze.
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  try {
    const k = "stado-reload";
    const posledni = Number(sessionStorage.getItem(k) ?? 0);
    if (Date.now() - posledni < 10_000) return; // ochrana proti smyčce
    sessionStorage.setItem(k, String(Date.now()));
  } catch {
    /* bez sessionStorage */
  }
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
