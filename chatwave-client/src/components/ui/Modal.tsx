import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { cn } from "../../lib/utils";
import { dialogContent, dialogOverlay } from "./dialogStyles";

/**
 * Starts at the first field. On touch screens (where that would open the keyboard), and
 * where there's nothing to fill in, at the dialog itself.
 */
function startInside(event: Event) {
  event.preventDefault();
  const dialog = event.currentTarget as HTMLElement;
  const field = window.matchMedia("(pointer: coarse)").matches ? null : dialog.querySelector<HTMLElement>("input:not([type=file], [type=range]), textarea");
  (field ?? dialog).focus();
}

/** A dialog over the page, near the top. Give it a max width, and a <DialogHeader />. */
export function Modal({ open, onOpenChange, className, children }: { open: boolean; onOpenChange: (open: boolean) => void; className: string; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialogOverlay} />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={startInside} className={cn(dialogContent, className)}>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
