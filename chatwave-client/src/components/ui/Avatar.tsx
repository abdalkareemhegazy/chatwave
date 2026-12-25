import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn, initials } from "../../lib/utils";
import { personColor } from "./personColors";

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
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
  const { tint, ink } = personColor(name);

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {src && failedSrc !== src ? (
        <img src={src} alt="" onError={() => setFailedSrc(src)} className={cn("rounded-full bg-surface-3 object-cover", sizes[size])} />
      ) : (
        <span aria-hidden="true" className={cn("grid place-items-center rounded-full leading-none font-semibold", sizes[size], tint, ink)}>
          {initials(name)}
        </span>
      )}
      {online && (
        <span className={cn("absolute end-0 bottom-0 rounded-full border-surface bg-online", dots[size])}>
          <span className="sr-only">{t("chat.thread.online")}</span>
        </span>
      )}
    </span>
  );
}
