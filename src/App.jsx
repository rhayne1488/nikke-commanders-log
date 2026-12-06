/*! Portions (update banner, error boundary) from Open Historia © 2026 Nicholas Krol, MIT (see src/Editor/LICENSE). */
import { lazy, Suspense } from "react";
import ErrorBoundary from "./runtime/ErrorBoundary.jsx";
import AppUpdateBanner from "./runtime/AppUpdateBanner.jsx";

const NikkeGame = lazy(() => import("./Nikke/NikkeGame.jsx"));

export default function App() {
  return (
    <ErrorBoundary>
      <AppUpdateBanner />
      <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#0b0f17" }} />}>
        <NikkeGame />
      </Suspense>
    </ErrorBoundary>
  );
}
