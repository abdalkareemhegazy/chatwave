import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AudioLines, LockKeyhole, UsersRound, Video } from "lucide-react";
import { useBandAtTop } from "../../hooks/useApplyTheme";
import { LanguageToggle } from "../ui/LanguageToggle";
import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { preloadPhoneField } from "../ui/phoneFieldLoader";

const onBand = "text-white/90 hover:bg-white/12 hover:text-white focus-visible:ring-white";

/**
 * The sign-in pages: a green band with what ChatWave is, what it does under it, and the form
 * on a sheet that floats over the band's edge. The band is as tall as its text, whatever the
 * language or the width. The sheet is on the other side in Arabic, and under the
 * introduction on phones.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  useEffect(preloadPhoneField, []);
  useBandAtTop();

  return (
    <div className="grid min-h-dvh [--drop:clamp(0.5rem,50vh-22.5rem,7rem)] grid-cols-[1rem_minmax(0,1fr)_1rem] grid-rows-[auto_auto_auto_1fr_auto] sm:grid-cols-[minmax(1rem,1fr)_minmax(0,28rem)_minmax(1rem,1fr)] lg:grid-cols-[minmax(2.5rem,1fr)_minmax(0,36rem)_minmax(0,27rem)_minmax(2.5rem,1fr)] lg:grid-rows-[auto_auto_1fr_auto] lg:gap-x-12 xl:gap-x-20">
      <div aria-hidden="true" className="relative icon-pattern col-span-full row-start-1 row-end-3 bg-band [--pattern:rgb(255_255_255/0.05)]" />

      <header className="relative col-start-2 -col-end-2 row-start-1 flex h-16 items-center justify-between gap-3 lg:h-20">
        <Link to="/login" aria-label={t("common.appName")} className="flex rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Logo inverted />
        </Link>
        <div className="-me-2 flex items-center gap-1">
          <LanguageToggle className={onBand} />
          <ThemeToggle className={onBand} />
        </div>
      </header>

      <section className="relative col-start-2 row-start-2 pt-2 pb-18 text-white lg:pt-(--drop) lg:pb-12">
        <h2 className="text-[1.75rem] leading-snug font-bold lg:text-[2.5rem]">{t("auth.intro.headline")}</h2>
        <p className="mt-3 max-w-[34rem] leading-relaxed text-pretty text-band-muted lg:mt-4 lg:text-lg lg:leading-relaxed">{t("auth.intro.body")}</p>
      </section>

      <main className="relative col-start-2 row-start-3 -mt-12 lg:col-start-3 lg:row-start-2 lg:row-end-4 lg:mt-(--drop)">
        <div className="rounded-panel bg-surface p-6 shadow-float sm:p-8">{children}</div>
      </main>

      <Features className="col-start-2 row-start-4 pt-10 lg:row-start-3" />

      <footer className="col-start-2 -col-end-2 py-6 text-[0.8125rem] text-fg-subtle">
        {/* A brand line: reads "© 2026 ChatWave" in every language. */}
        <span dir="ltr">{t("common.copyright", { year: new Date().getFullYear() })}</span>
      </footer>
    </div>
  );
}

const features = [
  { key: "voice", icon: AudioLines },
  { key: "calls", icon: Video },
  { key: "groups", icon: UsersRound },
  { key: "privacy", icon: LockKeyhole },
] as const;

/** What the app does, in four short points. */
function Features({ className }: { className: string }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t("auth.intro.featuresLabel")} className={className}>
      <ul className="grid gap-x-10 gap-y-6 sm:gap-y-8 lg:grid-cols-2">
        {features.map(({ key, icon: Icon }) => (
          <li key={key} className="flex gap-3.5">
            <Icon className="mt-0.5 size-6 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h3 className="font-semibold">{t(`auth.intro.features.${key}.title`)}</h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-fg-muted">{t(`auth.intro.features.${key}.body`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // A new step starts at its title, also when the form before it was scrolled down.
  useEffect(() => {
    if (ref.current && ref.current.getBoundingClientRect().top < 0) ref.current.scrollIntoView();
  }, []);

  return (
    <div ref={ref} className="mb-6 scroll-mt-20">
      <h1 className="text-2xl leading-snug font-bold">{title}</h1>
      {description && <p className="mt-1.5 leading-relaxed text-fg-muted">{description}</p>}
    </div>
  );
}

/** The line under a form that leads to another page ("New here? Create an account"). */
export function AuthFooter({ children }: { children: ReactNode }) {
  return <p className="mt-6 border-t border-line pt-5 text-center text-[0.9375rem] text-fg-muted">{children}</p>;
}
