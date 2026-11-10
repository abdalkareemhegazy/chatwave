import { LogoMark } from "./Logo";

/** While a screen (or the language file) loads. */
export function FullScreenLoader() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <span className="relative grid place-items-center">
        <span aria-hidden="true" className="absolute size-24 animate-glow-pulse rounded-full bg-primary/25 blur-2xl" />
        <LogoMark className="relative size-12 animate-float" />
      </span>
    </div>
  );
}
