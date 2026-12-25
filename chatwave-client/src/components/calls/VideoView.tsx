import { useEffect, useRef } from "react";
import { cn } from "../../lib/utils";

/** Moving pictures from a call. Silent: the sound is played separately. */
export function VideoView({ stream, mirrored = false, contain = false, className }: { stream: MediaStream | null; mirrored?: boolean; contain?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted className={cn("bg-neutral-950", contain ? "object-contain" : "object-cover", mirrored && "-scale-x-100", className)} />;
}
