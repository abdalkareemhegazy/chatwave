import { useLayoutEffect, useRef, type ComponentProps } from "react";

/** A picture held in memory (photos in chats are private, so they have no address of their own). */
export function BlobImage({ blob, alt, ...props }: { blob: Blob; alt: string } & Omit<ComponentProps<"img">, "src" | "alt" | "ref">) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={ref} alt={alt} draggable={false} {...props} />;
}
