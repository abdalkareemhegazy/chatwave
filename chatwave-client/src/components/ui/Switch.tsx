import { Switch as RadixSwitch } from "radix-ui";
import { cn } from "../../lib/utils";

interface SwitchProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-describedby"?: string;
  className?: string;
}

export function Switch({ className, ...props }: SwitchProps) {
  return (
    <RadixSwitch.Root
      {...props}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-fg/15 shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)] transition-[background-color,box-shadow] duration-300",
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "data-[state=checked]:bg-action data-[state=checked]:shadow-glow disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <RadixSwitch.Thumb className="block size-[1.375rem] translate-x-[3px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.25)] transition-transform duration-300 ease-(--ease-spring) data-[state=checked]:translate-x-[1.4375rem] rtl:-translate-x-[3px] rtl:data-[state=checked]:-translate-x-[1.4375rem]" />
    </RadixSwitch.Root>
  );
}
