import { hashString } from "../../lib/utils";

/**
 * Everyone gets one of these from their name: the background and letters of their photo
 * until they add one, and their name above what they write in a group. Letters and names
 * are at least 4.5:1 on their tint and on a message bubble. Full class names, so Tailwind
 * can see them.
 */
const colors = [
  { tint: "bg-[#d8e8fb] dark:bg-[#1b3350]", ink: "text-[#1c5293] dark:text-[#a3caf6]" },
  { tint: "bg-[#fbe0e6] dark:bg-[#4a2230]", ink: "text-[#99324d] dark:text-[#f5abbd]" },
  { tint: "bg-[#d3efec] dark:bg-[#133d3a]", ink: "text-[#11615b] dark:text-[#86d9d0]" },
  { tint: "bg-[#fde5d2] dark:bg-[#4a2c16]", ink: "text-[#8f4513] dark:text-[#f6bd93]" },
  { tint: "bg-[#ebe2f5] dark:bg-[#362a4b]", ink: "text-[#65418f] dark:text-[#cfb6ec]" },
  { tint: "bg-[#dcf0d4] dark:bg-[#243d1b]", ink: "text-[#38632a] dark:text-[#aeda9d]" },
  { tint: "bg-[#faeac3] dark:bg-[#43330f]", ink: "text-[#785309] dark:text-[#edcb7c]" },
  { tint: "bg-[#e0e6ea] dark:bg-[#2b363c]", ink: "text-[#455660] dark:text-[#b7c7d0]" },
];

export function personColor(name: string | null | undefined) {
  return colors[hashString(name ?? "") % colors.length];
}
