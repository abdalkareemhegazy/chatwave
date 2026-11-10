/** Shared styling for Radix dropdown menus: a small pane of glass. */
export const menuContent =
  "z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) animate-pop rounded-2xl border border-line bg-surface/92 p-1.5 text-fg shadow-pop outline-none backdrop-blur-xl backdrop-saturate-150";

export const menuItem =
  "flex cursor-default select-none items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none transition-colors data-[highlighted]:bg-fg/6 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle";

export const menuItemDanger = "text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger";

export const menuSeparator = "-mx-1.5 my-1.5 h-px bg-line";

export const menuLabel = "px-3 pt-2 pb-1 text-xs font-semibold text-fg-subtle";
