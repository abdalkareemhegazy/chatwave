import { useEffect } from "react";
import { useUIStore } from "../stores/uiStore";

/** What's at the top of the page: the browser's own bar on phones takes its color. */
let top: "--surface" | "--band" = "--surface";

const paintBrowserBar = () => {
  const color = getComputedStyle(document.documentElement).getPropertyValue(top).trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
};

/** Keeps the `dark` class on <html> in sync with the saved preference and the OS setting. */
export function useApplyTheme() {
  const theme = useUIStore((s) => s.theme);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      paintBrowserBar();
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
}

/** For pages with the green band at the top. */
export function useBandAtTop() {
  useEffect(() => {
    top = "--band";
    paintBrowserBar();
    return () => {
      top = "--surface";
      paintBrowserBar();
    };
  }, []);
}
