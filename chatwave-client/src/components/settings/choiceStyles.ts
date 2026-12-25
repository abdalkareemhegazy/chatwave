import { cn } from "../../lib/utils";

/** A choice with a picture of what it looks like (theme, language). Show a <CheckMark /> in it. */
export const choiceCard = cn(
  "flex flex-col rounded-card border border-line-strong bg-surface p-2 text-start outline-none transition-colors duration-150",
  "hover:border-control focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
  "data-[state=checked]:border-primary data-[state=checked]:ring-1 data-[state=checked]:ring-primary data-[state=checked]:focus-visible:ring-2",
);
