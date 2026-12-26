"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="flex max-w-[640px] flex-col gap-4">
      <h1 className="text-[32px] leading-10 font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground">Your work is saved. Try again.</p>
      <Button className="w-fit" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}
