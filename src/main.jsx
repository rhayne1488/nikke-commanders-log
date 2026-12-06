import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

if (!import.meta.env.DEV && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => console.warn("Service worker registration failed:", error));
  });
}
createRoot(document.getElementById("root")).render(<App />);
