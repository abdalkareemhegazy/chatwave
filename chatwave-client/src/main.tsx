import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import "@fontsource-variable/plus-jakarta-sans";
// Covers Arabic. Each script is its own file, downloaded only when that script is on
// screen (Latin stays Plus Jakarta Sans, which comes first in the font stack).
import "@fontsource-variable/readex-pro";
import "./i18n";
import "./index.css";
import App from "./App";
import { FullScreenLoader } from "./components/ui/FullScreenLoader";
import { setUpApp } from "./lib/pwa";
import { queryClient } from "./lib/queryClient";

setUpApp();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* The first render waits for the language file. */}
      <Suspense fallback={<FullScreenLoader />}>
        <App />
      </Suspense>
      <Toaster
        position="top-center"
        containerStyle={{ top: 20 }}
        toastOptions={{
          duration: 3500,
          style: {
            background: "color-mix(in oklab, var(--surface) 88%, transparent)",
            backdropFilter: "blur(20px) saturate(1.6)",
            WebkitBackdropFilter: "blur(20px) saturate(1.6)",
            color: "var(--fg)",
            border: "1px solid var(--line)",
            borderRadius: "999px",
            padding: "10px 16px",
            boxShadow: "var(--elev-3)",
            fontSize: "0.875rem",
            fontWeight: 500,
            maxWidth: "min(28rem, calc(100vw - 2rem))",
          },
          success: { iconTheme: { primary: "var(--success)", secondary: "var(--surface)" } },
          error: { iconTheme: { primary: "var(--danger)", secondary: "var(--surface)" } },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
