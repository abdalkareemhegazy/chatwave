import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { CheckCheck, Languages, Smartphone } from "lucide-react";
import { LanguageToggle } from "../ui/LanguageToggle";
import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { preloadPhoneField } from "../ui/phoneFieldLoader";
import { ChatPreview } from "./ChatPreview";

/**
 * The sign-in pages: an introduction on one side and the form in a pane of glass on the
 * other (they swap sides in Arabic), over slow-moving lights. The lights only move with
 * transforms, so they stay cheap; with reduced motion they hold still.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  useEffect(preloadPhoneField, []);

  return (
    <div className="relative isolate min-h-dvh overflow-hidden">
      <Backdrop />

      <div className="mx-auto grid min-h-dvh w-full max-w-[92rem] px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-10 lg:px-10 xl:gap-16 xl:px-16">
        <Intro />

        <div className="flex min-h-dvh flex-col">
          <header className="flex items-center justify-between gap-3 pt-5 sm:pt-7">
            <Link
              to="/login"
              aria-label={t("common.appName")}
              className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring lg:invisible"
            >
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </header>

          <main className="flex flex-1 items-center py-8 sm:py-10">
            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              {/* A glow behind the glass, so the pane reads as lit from within. */}
              <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[3rem] bg-primary/15 blur-3xl" />
              <div className="panel stagger-rise relative rounded-[2rem] p-6 before:absolute before:inset-x-12 before:top-0 before:h-px before:bg-linear-to-r before:from-transparent before:via-primary/70 before:to-transparent sm:p-9">
                {children}
              </div>
            </div>
          </main>

          <footer className="pb-6 text-center text-xs text-fg-subtle lg:text-start">
            {/* A brand line: reads "© 2026 ChatWave" in every language. */}
            <span dir="ltr">{t("common.copyright", { year: new Date().getFullYear() })}</span>
          </footer>
        </div>
      </div>
    </div>
  );
}

/** Three lights drifting slowly, under a fine grid that fades out toward the edges. */
function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -start-48 -top-56 size-[46rem] animate-drift-a rounded-full bg-[radial-gradient(closest-side,var(--blob-1),transparent)]" />
      <div className="absolute -end-40 top-1/4 size-[40rem] animate-drift-b rounded-full bg-[radial-gradient(closest-side,var(--blob-2),transparent)]" />
      <div className="absolute start-1/4 -bottom-64 size-[44rem] animate-drift-c rounded-full bg-[radial-gradient(closest-side,var(--blob-3),transparent)]" />
      <div className="grid-overlay absolute inset-0" />
    </div>
  );
}

const features = [
  { key: "status", icon: CheckCheck },
  { key: "phone", icon: Smartphone },
  { key: "languages", icon: Languages },
] as const;

/** Wide screens: what ChatWave is, with a live-looking example of message status. */
function Intro() {
  const { t } = useTranslation();

  return (
    <aside className="relative hidden min-h-dvh flex-col justify-between gap-10 py-7 lg:flex xl:py-9">
      <Link to="/login" aria-label={t("common.appName")} className="w-fit rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Logo />
      </Link>

      <div className="stagger-rise">
        <p className="inline-flex items-center gap-2 rounded-full bg-surface/70 px-3.5 py-1.5 text-xs font-semibold text-fg-muted shadow-soft ring-1 ring-line backdrop-blur-md">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          {t("auth.intro.eyebrow")}
        </p>
        <h2 className="mt-6 max-w-2xl font-display text-[clamp(2.5rem,4.2vw,4.25rem)] leading-[1.05] font-extrabold tracking-[-0.04em] text-balance text-fg">
          <Trans i18nKey="auth.intro.headline" components={{ hl: <span className="text-gradient" /> }} />
        </h2>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">{t("auth.intro.body")}</p>

        <div className="relative mt-10 max-w-md ps-2">
          {/* A tinted plate behind the preview, for depth. */}
          <div aria-hidden="true" className="absolute inset-0 start-6 rotate-[5deg] rounded-[2rem] bg-action opacity-25 blur-[2px] rtl:-rotate-[5deg]" />
          <ChatPreview className="relative animate-float" />
        </div>
      </div>

      <ul className="stagger-rise flex flex-wrap gap-2.5">
        {features.map(({ key, icon: Icon }) => (
          <li
            key={key}
            className="flex items-center gap-2.5 rounded-full bg-surface/65 py-1.5 ps-1.5 pe-4 text-[0.8125rem] font-medium text-fg-muted shadow-soft ring-1 ring-line backdrop-blur-md"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-fg">
              <Icon className="size-3.5" aria-hidden="true" />
            </span>
            {t(`auth.intro.features.${key}`)}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function AuthHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-7">
      {children}
      <h1 className="font-display text-[2rem] leading-[1.12] font-extrabold tracking-[-0.035em] text-fg">{title}</h1>
      {description && <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-fg-muted">{description}</p>}
    </div>
  );
}

/** The round icon above a step's title ("Check your phone"). */
export function AuthIcon({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "success" }) {
  return (
    <span
      className={
        tone === "success"
          ? "mb-5 grid size-14 animate-pop place-items-center rounded-2xl bg-success-soft text-success ring-1 ring-success/25"
          : "bg-action mb-5 grid size-14 place-items-center rounded-2xl text-white shadow-glow"
      }
    >
      {children}
    </span>
  );
}
