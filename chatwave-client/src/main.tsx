import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import "./i18n";
import "./fonts.css";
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
        // Over the call screen (60), but never over a call coming in (70).
        containerStyle={{ top: 20, zIndex: 65 }}
        toastOptions={{
          duration: 3500,
          style: {
            background: "var(--surface)",
            color: "var(--fg)",
            borderRadius: "var(--radius-card)",
            padding: "10px 14px",
            boxShadow: "var(--elev-pop)",
            fontSize: "0.9375rem",
            maxWidth: "min(28rem, calc(100vw - 2rem))",
          },
          success: { iconTheme: { primary: "var(--success)", secondary: "var(--surface)" } },
          error: { iconTheme: { primary: "var(--danger)", secondary: "var(--surface)" } },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
