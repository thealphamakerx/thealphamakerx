"use client";

import { useEffect, useState } from "react";

const HALF_DAY = 12 * 60 * 60 * 1000;
const IST_OFFSET = 5.5 * 60 * 60 * 1000;

/** End of the current 12-hour offer window. Windows restart at 12 AM and 12 PM India time. */
export function rollingOfferEnd(now: number) {
  return Math.floor((now + IST_OFFSET) / HALF_DAY) * HALF_DAY + HALF_DAY - IST_OFFSET;
}

/**
 * Time left on the offer. With `endsAt` (a real deadline set in admin) it counts down to it
 * and renders nothing once passed; without it, it counts down a 12-hour window that restarts.
 */
export function Countdown({ endsAt, className, variant = "inline" }: { endsAt?: string | null; className?: string; variant?: "inline" | "tiles" }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the clock after hydration to avoid a server/client mismatch
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (now === null) return <span className={className} aria-hidden="true">{variant === "tiles" ? <Tiles parts={placeholder} /> : null}</span>;
  const end = endsAt ? Date.parse(endsAt) : rollingOfferEnd(now);
  if (Number.isNaN(end) || end <= now) return null;

  const left = Math.floor((end - now) / 1000);
  const parts = [
    { label: "days", short: "D", value: Math.floor(left / 86400) },
    { label: "hrs", short: "H", value: Math.floor((left % 86400) / 3600) },
    { label: "min", short: "M", value: Math.floor((left % 3600) / 60) },
    { label: "sec", short: "S", value: left % 60 },
  ].filter((p, i) => i > 0 || p.value > 0);

  return (
    <span className={className} role="timer" aria-live="off">
      {variant === "tiles" ? <Tiles parts={parts} /> : parts.map((p) => (
        <span key={p.label} className="inline-flex items-baseline gap-0.5 tabular-nums">
          <span className="font-semibold">{String(p.value).padStart(2, "0")}</span>
          <span className="text-[0.75em] opacity-80">{p.label}</span>
        </span>
      ))}
    </span>
  );
}

type Part = { label: string; short: string; value: number };
const placeholder: Part[] = [{ label: "hrs", short: "H", value: 0 }, { label: "min", short: "M", value: 0 }, { label: "sec", short: "S", value: 0 }];

/** HH : MM : SS in little boxes; the seconds box ticks with a small flip. */
function Tiles({ parts }: { parts: Part[] }) {
  return (
    <span className="inline-flex items-center gap-1">
      {parts.map((p, i) => (
        <span key={p.label} className="inline-flex items-center gap-1">
          {i > 0 && <span className="lp-timer-colon font-bold">:</span>}
          <span className="lp-timer-tile">
            {/* key on the value replays the tick animation each second */}
            <span key={p.label === "sec" ? p.value : undefined} className={p.label === "sec" ? "lp-timer-tick" : undefined}>
              {String(p.value).padStart(2, "0")}
            </span>
            <span className="lp-timer-unit">{p.short}</span>
          </span>
        </span>
      ))}
    </span>
  );
}
