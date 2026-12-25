/** Shared styling for Radix dialogs: a dimmed page and a sheet over it. */
export const dialogOverlay = "fixed inset-0 z-40 animate-fade-in bg-black/45 dark:bg-black/60";

const sheet = "z-50 animate-pop rounded-panel bg-surface shadow-pop outline-none";

/** A small centered question (delete, block, confirm). Add a max width. */
export const alertContent = `fixed top-1/2 left-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 p-6 ${sheet}`;

/** A taller dialog with its own scrolling area, anchored near the top. Add a max width and top offset. */
export const dialogContent = `fixed inset-x-3 mx-auto flex flex-col overflow-hidden overscroll-contain ${sheet}`;

export const dialogTitle = "text-lg leading-snug font-semibold text-fg";

export const dialogDescription = "mt-1.5 text-[0.9375rem] leading-relaxed text-fg-muted";
