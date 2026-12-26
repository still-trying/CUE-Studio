"use client";

import { Bookmark, BookmarkCheck, Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api-client";
import { copyText } from "@/lib/clipboard";

/** Reads "Copied" for 2 seconds after a successful copy. */
export function CopyButton({
  getText,
  label = "Copy",
  what,
  variant = "ghost",
  size = "sm",
  disabled,
}: {
  getText: () => string;
  label?: string;
  /** Names the thing copied, for the accessible label. */
  what: string;
  variant?: "ghost" | "secondary" | "default";
  size?: "sm" | "default";
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useToast();
  useEffect(() => () => clearTimeout(timer.current), []);

  async function onClick() {
    const ok = await copyText(getText());
    if (!ok) return toast("Could not copy. Select the text and copy it by hand.");
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button type="button" variant={variant} size={size} onClick={onClick} disabled={disabled} aria-label={`${copied ? "Copied" : label} ${what}`}>
      {copied ? <Check aria-hidden className="text-success" /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}

type SaveState = "idle" | "saving" | "saved" | "error";

/** Shows "Saved" only after the server confirmed. A change to the content resets it. */
export function SaveButton({
  contentKey,
  onSave,
  what,
  variant = "ghost",
  size = "sm",
  disabled,
}: {
  /** Changes whenever the saved content would differ, which resets the button. */
  contentKey: string;
  onSave: () => Promise<unknown>;
  what: string;
  variant?: "ghost" | "secondary";
  size?: "sm" | "default";
  disabled?: boolean;
}) {
  const [state, setState] = useState<{ key: string; value: SaveState }>({ key: contentKey, value: "idle" });
  const current: SaveState = state.key === contentKey ? state.value : "idle";
  const toast = useToast();

  async function onClick() {
    setState({ key: contentKey, value: "saving" });
    try {
      await onSave();
      setState({ key: contentKey, value: "saved" });
    } catch (err) {
      setState({ key: contentKey, value: "error" });
      toast(`Not saved. ${messageFor(err)}`);
    }
  }

  const saved = current === "saved";
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={onClick}
      disabled={disabled || current === "saving" || saved}
      aria-label={`${saved ? "Saved" : "Save"} ${what}`}
    >
      {saved ? <BookmarkCheck aria-hidden className="text-success" /> : <Bookmark aria-hidden />}
      <span aria-live="polite">{saved ? "Saved" : current === "saving" ? "Saving…" : current === "error" ? "Retry save" : "Save"}</span>
    </Button>
  );
}
