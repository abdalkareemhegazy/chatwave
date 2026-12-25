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
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-control transition-colors duration-200",
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "data-[state=checked]:bg-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      <RadixSwitch.Thumb className="block size-[1.125rem] translate-x-[3px] rounded-full bg-surface transition-transform duration-200 ease-out data-[state=checked]:translate-x-[1.4375rem] rtl:-translate-x-[3px] rtl:data-[state=checked]:-translate-x-[1.4375rem]" />
    </RadixSwitch.Root>
  );
}
