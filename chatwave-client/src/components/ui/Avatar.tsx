import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn, hashString, initials } from "../../lib/utils";

// A gradient per person, picked from their name. Full class names so Tailwind can see them.
const palettes = [
  "from-violet-500 to-indigo-600",
  "from-sky-600 to-blue-700",
  "from-pink-500 to-rose-600",
  "from-orange-600 to-rose-600",
  "from-emerald-600 to-teal-700",
  "from-fuchsia-600 to-purple-700",
  "from-cyan-600 to-sky-700",
  "from-indigo-500 to-blue-700",
];

const sizes = {
  sm: "size-8 text-[0.6875rem]",
  md: "size-10 text-[0.8125rem]",
  lg: "size-12 text-[0.9375rem]",
  xl: "size-16 text-xl",
  hero: "size-24 text-3xl",
  "2xl": "size-40 text-5xl",
};

// The online dot grows with the photo.
const dots = {
  sm: "size-2.5 border-[1.5px]",
  md: "size-3 border-2",
  lg: "size-3.5 border-2",
  xl: "size-4 border-[2.5px]",
  hero: "end-1 bottom-1 size-5 border-[3px]",
  "2xl": "end-3 bottom-3 size-6 border-4",
};

interface AvatarProps {
  name: string | null | undefined;
  src?: string | null;
  size?: keyof typeof sizes;
  online?: boolean | null;
  className?: string;
}

export function Avatar({ name, src, size = "md", online, className }: AvatarProps) {
  const { t } = useTranslation();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const palette = palettes[hashString(name ?? "") % palettes.length];

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {src && failedSrc !== src ? (
        <img
          src={src}
          alt=""
          onError={() => setFailedSrc(src)}
          className={cn("rounded-full object-cover ring-1 ring-fg/10", sizes[size])}
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "grid place-items-center rounded-full bg-linear-to-br font-bold tracking-wide text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28)]",
            sizes[size],
            palette,
          )}
        >
          {initials(name)}
        </span>
      )}
      {online && (
        <span
          className={cn(
            "absolute end-0 bottom-0 rounded-full border-surface bg-emerald-500 shadow-[0_0_10px_rgb(16_185_129/0.7)]",
            dots[size],
          )}
        >
          <span className="sr-only">{t("chat.thread.online")}</span>
        </span>
      )}
    </span>
  );
}
