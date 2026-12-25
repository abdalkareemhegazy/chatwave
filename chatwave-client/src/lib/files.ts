import { File, FileArchive, FileAudio, FileCode, FileSpreadsheet, FileText, Presentation, type LucideIcon } from "lucide-react";
import { formatLocale } from "../i18n";

const UNITS = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

/** "2.4 MB", in the app's language. */
export function formatBytes(bytes: number): string {
  const step = Math.min(UNITS.length - 1, bytes > 0 ? Math.floor(Math.log(bytes) / Math.log(1024)) : 0);
  return new Intl.NumberFormat(formatLocale(), {
    style: "unit",
    unit: UNITS[step],
    unitDisplay: "short",
    maximumFractionDigits: step >= 2 ? 1 : 0,
  }).format(bytes / 1024 ** step);
}

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 && name.length - dot <= 6 ? name.slice(dot + 1).toLowerCase() : "";
}

const TYPES: { icon: LucideIcon; tone: string; extensions: string[] }[] = [
  { icon: FileText, tone: "bg-[#e5484d]", extensions: ["pdf"] },
  { icon: FileText, tone: "bg-[#3b6cf6]", extensions: ["doc", "docx", "odt", "rtf", "txt", "md", "pages"] },
  { icon: FileSpreadsheet, tone: "bg-[#12855a]", extensions: ["xls", "xlsx", "csv", "ods", "numbers"] },
  { icon: Presentation, tone: "bg-[#d9620f]", extensions: ["ppt", "pptx", "odp", "key"] },
  { icon: FileArchive, tone: "bg-[#8a6100]", extensions: ["zip", "rar", "7z", "gz", "tar"] },
  { icon: FileAudio, tone: "bg-[#b0189b]", extensions: ["mp3", "wav", "m4a", "ogg", "flac", "aac"] },
  { icon: FileCode, tone: "bg-[#0b7285]", extensions: ["js", "ts", "tsx", "json", "html", "css", "php", "py", "sql", "xml"] },
];

/** The icon and color for a kind of file. */
export function fileLook(name: string): { icon: LucideIcon; tone: string } {
  const extension = fileExtension(name);
  return TYPES.find((type) => type.extensions.includes(extension)) ?? { icon: File, tone: "bg-[#5b6172]" };
}
