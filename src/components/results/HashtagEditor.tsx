"use client";

import { Plus, X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { addHashtag } from "@/lib/direction-edit";
import { LIMITS } from "@/lib/limits";

/** Removable chips with an Add input at the end. */
export function HashtagEditor({
  tags,
  onChange,
  disabled,
  invalid,
  describedBy,
  max = LIMITS.hashtagsPerDirectionMax,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  max?: number;
}) {
  const [text, setText] = useState("");
  const full = tags.length >= max;

  function add() {
    if (!text.trim() || full) return;
    onChange(addHashtag(tags, text));
    setText("");
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-2" aria-label="Hashtags">
        {tags.map((tag) => (
          <li key={tag} className="flex items-center rounded-md border border-border-strong bg-surface-2">
            <span className="px-3 py-1.5 text-sm">{tag}</span>
            <button
              type="button"
              onClick={() => onChange(tags.filter((t) => t !== tag))}
              disabled={disabled}
              aria-label={`Remove ${tag}`}
              className="flex size-11 sm:size-9 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={full ? `Limit of ${max} reached` : "Add a hashtag"}
          aria-label="New hashtag"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          disabled={disabled || full}
          autoComplete="off"
        />
        <Button type="button" variant="secondary" onClick={add} disabled={disabled || full || !text.trim()}>
          <Plus aria-hidden />
          Add
        </Button>
      </div>
    </div>
  );
}
