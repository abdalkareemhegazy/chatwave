import { cn } from "../../lib/utils";

/** A large radio choice (theme, language) that lights up when picked. Pair with <ChoiceCheck />. */
export const choiceCard = cn(
  "group relative rounded-3xl bg-fg/3 p-2 text-start ring-1 ring-line transition-[box-shadow,background-color,transform] duration-200 outline-none",
  "hover:-translate-y-0.5 hover:ring-line-strong focus-visible:ring-2 focus-visible:ring-ring",
  "data-[state=checked]:bg-primary-soft data-[state=checked]:ring-2 data-[state=checked]:ring-primary",
);
