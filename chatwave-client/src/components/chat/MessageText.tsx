import { Fragment, type ReactNode } from "react";

// http(s) links, without trailing punctuation that usually ends the sentence.
const LINK = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

/** The people named with @, marked. */
function withMentions(text: string, names: string[]): ReactNode {
  if (names.length === 0) return text;
  // Longest first, so "@Maya Okafor" isn't taken for "@Maya".
  const escaped = [...names].sort((a, b) => b.length - a.length).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp(`(@(?:${escaped.join("|")})(?![\\p{L}\\p{N}]))`, "u")).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="font-bold">
        <bdi>{part}</bdi>
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** Message text with links made clickable. React escapes everything else. */
export function MessageText({ text, mentions = [] }: { text: string; mentions?: string[] }) {
  const parts = text.split(LINK);

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all underline decoration-current/40 underline-offset-2 hover:decoration-current"
      >
        {part}
      </a>
    ) : (
      <Fragment key={index}>{withMentions(part, mentions)}</Fragment>
    ),
  );
}
