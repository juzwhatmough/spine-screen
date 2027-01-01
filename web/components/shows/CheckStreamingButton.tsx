"use client";

import { useState } from "react";
import { refreshShowStreaming } from "@/lib/actions/showStreaming";

const CHUNK = 10;

// Bulk "re-check where these stream in Australia" for shows with no
// confirmed service (unconfirmed or not currently streaming). Works through
// the ids in small batches and reports what it found in plain words.
export function CheckStreamingButton({ ids }: { ids: string[] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    let updated = 0;
    let none = 0;
    let errors = 0;
    try {
      for (let i = 0; i < ids.length; i += CHUNK) {
        const results = await refreshShowStreaming(ids.slice(i, i + CHUNK));
        for (const r of results) {
          if (r.status === "updated") updated++;
          else if (r.status === "error") errors++;
          else none++;
        }
      }
      if (errors > 0 && updated === 0 && none === 0) {
        setMessage("Couldn't reach the streaming lookup. Try again later.");
      } else {
        setMessage(
          `${updated} updated` +
            (none ? ` · ${none} not streaming in Australia` : "") +
            (errors ? ` · ${errors} couldn't be checked` : "")
        );
      }
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mq-check-row">
      <button type="button" className="mq-check-btn" onClick={run} disabled={busy}>
        {busy ? "Checking…" : `↻ Check streaming for ${ids.length}`}
      </button>
      <span className="mq-check-msg" role="status" aria-live="polite">
        {message}
      </span>
    </div>
  );
}
