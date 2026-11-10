import { Check } from "lucide-react";

/** The tick beside the picked choice in a `choiceCard`. */
export function ChoiceCheck() {
  return (
    <span
      aria-hidden="true"
      className="bg-action grid size-6 shrink-0 scale-50 place-items-center rounded-full text-white opacity-0 shadow-glow transition-[opacity,transform] duration-300 ease-(--ease-spring) group-data-[state=checked]:scale-100 group-data-[state=checked]:opacity-100"
    >
      <Check className="size-3.5" strokeWidth={3} />
    </span>
  );
}
