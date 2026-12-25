/** Shared styling for Radix dropdown menus. */
export const menuContent =
  "z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) animate-pop rounded-card bg-surface p-1.5 text-fg shadow-pop outline-none";

export const menuItem =
  "flex cursor-default select-none items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] outline-none data-[highlighted]:bg-fg/6 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:text-fg-subtle";

export const menuItemDanger = "text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger";

export const menuSeparator = "mx-1.5 my-1.5 h-px bg-line";

export const menuLabel = "px-3 pt-2 pb-1 text-[0.8125rem] font-medium text-fg-subtle";
