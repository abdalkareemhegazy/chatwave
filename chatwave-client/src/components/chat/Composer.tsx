import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import toast from "react-hot-toast";
import { AudioLines, Check, Loader2, Mic, Pencil, Reply, SendHorizontal, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Activity } from "../../api/realtime";
import { useDictation } from "../../hooks/useDictation";
import { canRecordVoice, useVoiceRecorder, type RecorderProblem } from "../../hooks/useVoiceRecorder";
import { cn, isTouchDevice } from "../../lib/utils";
import { formatDuration } from "../../lib/voice/waveform";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { VoiceRecording } from "../../stores/outboxStore";
import type { useAttachments } from "../../hooks/useAttachments";
import type { PublicUser } from "../../types/user";
import type { Message } from "../../types/message";
import { EmojiButton } from "./EmojiButton";
import { AttachMenu, type AttachChoice } from "./AttachMenu";
import { AttachmentTray } from "./media/AttachmentTray";
import { MentionPicker } from "./MentionPicker";
import { MessageSnippet } from "./MessageSnippet";
import { IconButton } from "../ui/IconButton";

export const MAX_MESSAGE_LENGTH = 5000;

/** The box grows with the text up to this height (about eight lines), then scrolls. */
const MAX_HEIGHT = 216;

/** What to say when recording doesn't work out (see the translations under chat.voice). */
const problemText = {
  denied: "chat.voice.problems.denied",
  "no-microphone": "chat.voice.problems.noMicrophone",
  unsupported: "chat.voice.problems.unsupported",
  "too-short": "chat.voice.problems.tooShort",
  failed: "chat.voice.problems.failed",
  "no-speech": "chat.dictation.noSpeech",
  engine: "chat.dictation.engineFailed",
} as const satisfies Record<RecorderProblem | "no-speech" | "engine", string>;

const roundButton =
  "grid size-11 shrink-0 place-items-center rounded-full outline-none transition-[box-shadow,transform,filter,background-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-90";
const actionButton = cn(roundButton, "bg-action text-white shadow-glow hover:shadow-glow-lg hover:brightness-110");

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** What you're doing, for "typing…" on the other side. */
  onActivity: (activity: Activity) => void;
  /** A finished voice recording, ready to send. */
  onSendVoice: (recording: VoiceRecording) => void;
  /** Photos, videos and files waiting to be sent. */
  attachments: ReturnType<typeof useAttachments>;
  onCreatePoll: () => void;
  /** Send what's typed later. */
  onSchedule: () => void;
  onCancel: () => void;
  /** Arrow Up in an empty box edits your last message. */
  onEditLast: () => void;
  replyTo: Message | null;
  editing: Message | null;
  meId?: number;
  placeholder: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** In a group: the others in it, to name with @. */
  members?: PublicUser[];
}

/**
 * The message box: an island floating over the conversation, lit up while you type. With
 * nothing typed, the send button is a microphone: it records a voice message.
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  onActivity,
  onSendVoice,
  attachments,
  onCreatePoll,
  onSchedule,
  onCancel,
  onEditLast,
  replyTo,
  editing,
  meId,
  placeholder,
  textareaRef,
  members,
}: ComposerProps) {
  const { t } = useTranslation();
  const [caret, setCaret] = useState(0);
  const files = editing ? [] : attachments.attachments;
  const hasFiles = files.length > 0 || (!editing && attachments.preparing > 0);
  const canSend =
    (value.trim().length > 0 || files.length > 0) && value.length <= MAX_MESSAGE_LENGTH && (editing !== null || attachments.preparing === 0);
  const remaining = MAX_MESSAGE_LENGTH - value.length;
  const context = editing ?? replyTo;

  const recorder = useVoiceRecorder({
    onFinish: onSendVoice,
    onProblem: (problem) => toast.error(t(problemText[problem]), { id: "voice-problem" }),
  });
  const recording = recorder.status === "recording";
  const canSendVoice = useAuthStore(selectCan("voice.send"));
  const canDictate = useAuthStore(selectCan("voice.transcribe"));

  // What you say goes after what's already typed.
  const dictation = useDictation({
    onText: (text) => {
      onChange(value.trim() ? `${value.trimEnd()} ${text}` : text);
      requestAnimationFrame(() => {
        const box = textareaRef.current;
        box?.focus();
        box?.setSelectionRange(box.value.length, box.value.length);
      });
    },
    onProblem: (problem) => toast.error(t(problemText[problem]), { id: "voice-problem" }),
  });
  const dictating = dictation.status === "listening" || dictation.status === "finishing";
  // With nothing typed (and nothing being edited), offer the microphone instead of Send.
  const offerVoice = !editing && !hasFiles && value.trim().length === 0 && canRecordVoice();

  /** Changes the text and puts the cursor there at once: the next key may already be on its way. */
  const replaceText = (text: string, cursor: number) => {
    flushSync(() => {
      onChange(text);
      setCaret(cursor);
    });
    textareaRef.current?.setSelectionRange(cursor, cursor);
  };

  /** Puts text where the cursor is (or was). */
  const insert = (text: string) => {
    const box = textareaRef.current;
    const start = box?.selectionStart ?? value.length;
    const end = box?.selectionEnd ?? start;
    replaceText(value.slice(0, start) + text + value.slice(end), start + text.length);
  };

  // "@" and the start of a name, right before the cursor.
  const canMention = useAuthStore(selectCan("messages.mention"));
  const [activeMention, setActiveMention] = useState(0);
  const [closedMention, setClosedMention] = useState<string | null>(null);
  const typed = members ? (/(?:^|\s)@([\p{L}\p{N}]*(?: [\p{L}\p{N}]+)?)$/u.exec(value.slice(0, caret))?.[1] ?? null) : null;
  const matches = typed === null ? [] : (members ?? []).filter((person) => ` ${person.name.toLowerCase()}`.includes(` ${typed.toLowerCase()}`));
  const mentioning = typed !== null && typed !== closedMention && (matches.length > 0 || (!canMention && typed === ""));
  const active = Math.min(activeMention, matches.length - 1);
  const mentionId = useId();
  const mention = (person: PublicUser) => {
    const start = caret - (typed?.length ?? 0);
    setActiveMention(0);
    replaceText(`${value.slice(0, start)}${person.name} ${value.slice(caret)}`, start + person.name.length + 1);
    textareaRef.current?.focus();
  };

  const mediaInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pick = (what: AttachChoice) => (what === "poll" ? onCreatePoll() : what === "schedule" ? onSchedule() : (what === "media" ? mediaInput : fileInput).current?.click());
  const picked = (input: HTMLInputElement, asFile: boolean) => {
    void attachments.add([...(input.files ?? [])], asFile);
    input.value = ""; // so the same file can be chosen again
    textareaRef.current?.focus();
  };

  const record = () => {
    if (canSendVoice) void recorder.start();
    else toast(t("chat.voice.notAllowed"), { id: "voice-problem" });
  };

  // "Recording…" on the other side, repeated while it lasts.
  const recordedSeconds = Math.floor(recorder.elapsedMs / 1000);
  const wasRecording = useRef(false);
  useEffect(() => {
    if (recording) onActivity("recording");
    else if (wasRecording.current) onActivity("idle");
    wasRecording.current = recording;
  }, [recording, recordedSeconds, onActivity]);

  // Grow with the text. scrollHeight leaves out any borders, so add them back; without
  // that the box could be a little short and Windows would show a scrollbar when empty.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const borders = el.offsetHeight - el.clientHeight;
    const needed = el.scrollHeight + borders;
    el.style.height = `${Math.min(needed, MAX_HEIGHT)}px`;
    el.style.overflowY = needed > MAX_HEIGHT ? "auto" : "hidden";
  }, [value, textareaRef, recording, dictating]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return; // e.g. picking a character in an IME
    if (mentioning && canMention) {
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (step !== 0 || event.key === "Enter" || event.key === "Tab" || event.key === "Escape") {
        event.preventDefault();
        if (step !== 0) setActiveMention((active + step + matches.length) % matches.length);
        else if (event.key === "Escape") setClosedMention(typed);
        else mention(matches[active]);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey && !isTouchDevice()) {
      event.preventDefault();
      if (canSend) onSubmit();
    } else if (event.key === "Escape" && context) {
      event.preventDefault();
      onCancel();
    } else if (event.key === "ArrowUp" && value === "" && !editing) {
      event.preventDefault();
      onEditLast();
    }
  };

  return (
    <div className="shrink-0 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-5 md:pb-4 lg:px-7">
      <div
        className={cn(
          "relative rounded-[1.75rem] bg-surface p-1.5 shadow-pop ring-1 ring-line transition-shadow duration-300",
          remaining < 0 ? "ring-2 ring-danger/70" : recording ? "ring-2 ring-danger/45" : dictating ? "ring-2 ring-primary/50" : "focus-within:ring-2 focus-within:ring-primary/50",
        )}
      >
        {mentioning && <MentionPicker id={mentionId} people={matches} active={active} allowed={canMention} onPick={mention} />}
        {context && (
          <div className="mb-1 flex animate-rise items-center gap-3 rounded-[1.375rem] bg-primary-soft py-2 ps-3.5 pe-1.5">
            {editing ? (
              <Pencil className="size-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <Reply className="size-4 shrink-0 text-primary rtl:-scale-x-100" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1 border-s-2 border-primary ps-2.5">
              <p className="text-xs font-bold text-primary">
                {editing
                  ? t("chat.composer.editing")
                  : replyTo?.sender.id === meId
                    ? t("chat.composer.replyingToSelf")
                    : t("chat.composer.replyingTo", { name: replyTo?.sender.name })}
              </p>
              <p className="text-sm text-fg-muted">
                <MessageSnippet message={context} />
              </p>
            </div>
            <IconButton
              icon={X}
              size="sm"
              label={editing ? t("chat.composer.cancelEdit") : t("chat.composer.cancelReply")}
              onClick={onCancel}
            />
          </div>
        )}

        {hasFiles && !recording && !dictating && (
          <AttachmentTray
            attachments={files}
            preparing={attachments.preparing}
            onRemove={attachments.remove}
            onAdd={() => pick(files.every((file) => file.kind === "file") && files.length > 0 ? "files" : "media")}
          />
        )}
        <input ref={mediaInput} type="file" accept="image/*,video/*" multiple hidden data-testid="pick-media" onChange={(event) => picked(event.target, false)} />
        <input ref={fileInput} type="file" multiple hidden data-testid="pick-files" onChange={(event) => picked(event.target, true)} />

        {recording ? (
          // Recording: discard on one side, send on the other, the time and loudness between.
          <div
            role="group"
            aria-label={t("chat.voice.recording")}
            className="flex animate-fade-in items-center gap-2"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                recorder.cancel();
              }
            }}
          >
            <button
              type="button"
              onClick={recorder.cancel}
              aria-label={t("chat.voice.discard")}
              title={t("chat.voice.discard")}
              className={cn(roundButton, "text-danger hover:bg-danger-soft")}
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </button>
            <p className="flex shrink-0 items-center gap-2 text-sm font-bold text-fg tabular-nums" role="timer">
              <span className="size-2.5 animate-pulse rounded-full bg-danger shadow-[0_0_10px_var(--danger)]" aria-hidden="true" />
              <span dir="ltr">{formatDuration(recorder.elapsedMs)}</span>
            </p>
            <LiveMeter levels={recorder.levels} />
            <button
              type="button"
              autoFocus
              onClick={recorder.stop}
              aria-label={t("chat.voice.send")}
              title={t("chat.voice.send")}
              className={actionButton}
            >
              <SendHorizontal className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            </button>
          </div>
        ) : dictating ? (
          <DictationPanel dictation={dictation} />
        ) : (
          <form
            className="flex items-end gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSend) onSubmit();
            }}
          >
            {!editing && <AttachMenu onPick={pick} className={cn(roundButton, "text-fg-muted hover:bg-fg/7 hover:text-primary")} />}
            <textarea
              ref={textareaRef}
              rows={1}
              value={value}
              onChange={(event) => {
                onChange(event.target.value);
                setCaret(event.target.selectionEnd);
                setActiveMention(0);
                setClosedMention(null);
                if (!editing) onActivity(event.target.value.trim() ? "typing" : "idle");
              }}
              onKeyDown={handleKeyDown}
              onSelect={(event) => setCaret(event.currentTarget.selectionEnd)}
              aria-controls={mentioning ? mentionId : undefined}
              aria-activedescendant={mentioning && canMention ? `${mentionId}-${active}` : undefined}
              onPaste={(event) => {
                // Copying from Word or Excel brings a picture of the text along: prefer the text.
                const pasted = [...event.clipboardData.files];
                if (editing || pasted.length === 0 || event.clipboardData.types.includes("text/plain")) return;
                event.preventDefault();
                void attachments.add(pasted);
              }}
              placeholder={hasFiles ? t("chat.media.captionPlaceholder") : placeholder}
              aria-label={t("chat.composer.label")}
              dir="auto"
              className="scrollbar-thin min-h-11 flex-1 resize-none overflow-y-hidden bg-transparent px-2 py-2.5 text-base leading-6 text-fg outline-none placeholder:text-fg-subtle md:text-[0.9375rem]"
            />
            {/* Phones have emoji on their keyboard. */}
            <EmojiButton
              className={cn(roundButton, "hidden text-fg-muted hover:bg-fg/7 hover:text-primary sm:grid")}
              onPick={insert}
              onClose={() => textareaRef.current?.focus()}
            />
            {canDictate && canRecordVoice() && (
              <button
                type="button"
                onClick={() => void dictation.start()}
                disabled={dictation.status !== "idle" || recorder.status !== "idle"}
                aria-label={t("chat.dictation.start")}
                title={t("chat.dictation.start")}
                className={cn(roundButton, "text-fg-muted hover:bg-fg/7 hover:text-primary")}
              >
                {dictation.status === "starting" ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <AudioLines className="size-5" aria-hidden="true" />
                )}
              </button>
            )}
            {offerVoice ? (
              <button
                type="button"
                onClick={record}
                disabled={recorder.status === "starting"}
                aria-label={t("chat.voice.record")}
                title={t("chat.voice.record")}
                className={cn(actionButton, !canSendVoice && "bg-fg/8 bg-none text-fg-subtle shadow-none hover:shadow-none")}
              >
                {recorder.status === "starting" ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="size-5" aria-hidden="true" />
                )}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                aria-label={editing ? t("chat.composer.save") : t("chat.composer.send")}
                title={editing ? t("chat.composer.save") : t("chat.composer.sendShort")}
                className={cn(actionButton, "disabled:bg-fg/8 disabled:bg-none disabled:text-fg-subtle disabled:shadow-none")}
              >
                {editing ? (
                  <Check className="size-5" aria-hidden="true" />
                ) : (
                  <SendHorizontal className="size-5 rtl:-scale-x-100" aria-hidden="true" />
                )}
              </button>
            )}
          </form>
        )}
      </div>

      {remaining < 500 && (
        <p className={cn("mt-1.5 px-4 text-end text-xs font-medium", remaining < 0 ? "text-danger" : "text-fg-subtle")} aria-live="polite">
          {remaining < 0
            ? t("chat.composer.charsOver", { count: -remaining })
            : t("chat.composer.charsLeft", { count: remaining })}
        </p>
      )}
    </div>
  );
}

/** Dictating: the words so far, and buttons to put them in the message or drop them. */
function DictationPanel({ dictation }: { dictation: ReturnType<typeof useDictation> }) {
  const { t } = useTranslation();
  const finishing = dictation.status === "finishing";
  const note =
    dictation.download !== null
      ? t("chat.voice.gettingReady", { percent: Math.round(dictation.download * 100) })
      : finishing
        ? t("chat.dictation.finishing")
        : t("chat.dictation.listening");

  return (
    <div
      role="group"
      aria-label={t("chat.dictation.label")}
      className="animate-fade-in"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          dictation.cancel();
        }
      }}
    >
      <p
        dir="auto"
        aria-live="polite"
        className={cn("scrollbar-thin max-h-40 overflow-y-auto px-3.5 pt-2.5 pb-1.5 text-base leading-6 md:text-[0.9375rem]", dictation.heard ? "text-fg" : "text-fg-subtle")}
      >
        {dictation.heard || note}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={dictation.cancel}
          aria-label={t("chat.dictation.cancel")}
          title={t("chat.dictation.cancel")}
          className={cn(roundButton, "text-fg-muted hover:bg-fg/7 hover:text-fg")}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <p className="shrink-0 text-sm font-bold text-fg tabular-nums" role="timer">
          <span dir="ltr">{formatDuration(dictation.elapsedMs)}</span>
        </p>
        {finishing || dictation.download !== null ? (
          <p className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-fg-muted" role="status">
            <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
            <span className="truncate">{dictation.heard ? note : ""}</span>
          </p>
        ) : (
          <LiveMeter levels={dictation.levels} />
        )}
        <button
          type="button"
          autoFocus
          onClick={() => void dictation.finish()}
          disabled={finishing}
          aria-label={t("chat.dictation.done")}
          title={t("chat.dictation.done")}
          className={cn(actionButton, "disabled:opacity-60")}
        >
          <Check className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** How loud the last few moments were: the newest bar is at the end, older ones slide away. */
function LiveMeter({ levels }: { levels: number[] }) {
  return (
    <div dir="ltr" aria-hidden="true" className="flex h-11 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">
      {levels.map((level, index) => (
        <span
          key={index}
          className="w-[3px] shrink-0 rounded-full bg-primary transition-[height] duration-100"
          style={{ height: `${Math.max(10, Math.round(level * 100))}%`, opacity: 0.35 + 0.65 * ((index + 1) / levels.length) }}
        />
      ))}
    </div>
  );
}
