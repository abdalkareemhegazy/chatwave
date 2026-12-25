import { cn } from "../../lib/utils";

const tones = {
  danger: "bg-red-600 text-white hover:bg-red-500",
  accept: "bg-emerald-600 text-white hover:bg-emerald-500",
  quiet: "bg-fg/8 text-fg hover:bg-fg/14",
};

export const roundCallButton = (tone: keyof typeof tones) =>
  cn(
    "grid size-12 shrink-0 place-items-center rounded-full outline-none transition-[background-color,transform] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-90",
    tones[tone],
  );
