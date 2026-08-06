"use client";

import { Button } from "@heroui/react";
import { WarningIcon } from "@phosphor-icons/react";

/**
 * Without this a render that throws lands the operator on Next's default page, which says nothing
 * about the fleet and offers no way back. The message is shown verbatim: a console that hides why it
 * broke is the thing this whole app exists to stop doing.
 */
export default function ConsoleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-[440px] rounded-lg border border-border bg-surface p-5">
        <div className="flex items-center gap-2.5">
          <WarningIcon className="flex-none text-danger" size={18} />
          <h1 className="font-bold text-[13.5px] text-foreground">
            The console stopped here
          </h1>
        </div>

        <p className="mt-2.5 text-[11.5px] text-muted leading-[1.55]">
          Nothing was changed on any bot or host — this is the console failing
          to draw, not an action failing partway.
        </p>

        <p className="mt-2.5 break-words rounded-md border border-border bg-background px-2.5 py-2 font-mono text-[10.5px] text-foreground">
          {error.message || "No message was attached to the error."}
        </p>

        {error.digest && (
          <p className="mt-1.5 font-mono text-[10px] text-muted">
            digest {error.digest}
          </p>
        )}

        <div className="mt-3.5 flex justify-end">
          <Button onPress={reset} size="sm" variant="primary">
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
