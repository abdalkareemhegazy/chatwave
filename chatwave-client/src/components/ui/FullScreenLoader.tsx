import { LogoMark } from "./Logo";

/** While a screen (or the language file) loads. */
export function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8">
      <LogoMark className="size-14" />
      <span aria-hidden="true" dir="ltr" className="h-0.5 w-40 overflow-hidden rounded-full bg-fg/10">
        <span className="block h-full w-2/5 animate-loading rounded-full bg-primary" />
      </span>
    </div>
  );
}
