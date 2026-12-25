import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsDark } from "../../hooks/useIsDark";

/** The emoji data is large, so it's only loaded when the panel first opens. */
async function load(language: string) {
  const [{ Picker }, { default: data }, { default: words }] = await Promise.all([
    import("emoji-mart"),
    import("@emoji-mart/data"),
    language === "ar" ? import("@emoji-mart/data/i18n/ar.json") : import("@emoji-mart/data/i18n/en.json"),
  ]);
  return { Picker, data, words };
}

/** Every emoji, by group and with search. */
export function EmojiPanel({ onPick }: { onPick: (emoji: string) => void }) {
  const { t, i18n } = useTranslation();
  const dark = useIsDark();
  const boxRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    let stopped = false;
    const box = boxRef.current;
    void load(i18n.resolvedLanguage ?? "en").then(({ Picker, data, words }) => {
      if (stopped || !box) return;
      const picker = new Picker({
        data,
        i18n: words,
        set: "native",
        theme: dark ? "dark" : "light",
        previewPosition: "none",
        skinTonePosition: "search",
        maxFrequentRows: 2,
        autoFocus: true,
        dynamicWidth: true,
        onEmojiSelect: (emoji: { native?: string }) => emoji.native && pick.current(emoji.native),
      }) as unknown as HTMLElement;
      box.replaceChildren(picker);
      setReady(true);
    });
    return () => {
      stopped = true;
      box?.replaceChildren();
    };
  }, [dark, i18n.resolvedLanguage]);

  return (
    <div className="relative h-[22rem] w-full">
      {!ready && <Loader2 className="absolute inset-0 m-auto size-6 animate-spin text-fg-subtle" aria-label={t("chat.media.loading")} />}
      {/* The picker keeps its own styles inside; these are the settings it offers. */}
      <div
        ref={boxRef}
        className="h-full [&_em-emoji-picker]:h-full [&_em-emoji-picker]:w-full [&_em-emoji-picker]:[--border-radius:18px] [&_em-emoji-picker]:[--font-family:inherit] [&_em-emoji-picker]:[--rgb-accent:106,68,245] [&_em-emoji-picker]:[--rgb-background:transparent] [&_em-emoji-picker]:[--shadow:none]"
      />
    </div>
  );
}
