/** Shared styling for Radix dialogs: a dimmed, blurred backdrop and a rounded sheet. */
export const dialogOverlay = "fixed inset-0 z-40 animate-fade-in bg-[#0a0818]/55 backdrop-blur-sm";

const sheet = "z-50 animate-pop border border-line bg-surface shadow-pop outline-none rounded-[1.75rem]";

/** A small centered question (delete, block, confirm). Add a max width. */
export const alertContent = `fixed top-1/2 left-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 p-6 sm:p-7 ${sheet}`;

/** A taller dialog with its own scrolling area, anchored near the top. Add a max width and top offset. */
export const dialogContent = `fixed inset-x-3 mx-auto flex flex-col overflow-hidden ${sheet}`;

export const dialogTitle = "font-display text-xl font-extrabold tracking-[-0.02em] text-fg";

export const dialogDescription = "mt-1.5 text-sm leading-relaxed text-fg-muted";
