"use client";

import { Flame, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { Countdown } from "./countdown";
import { CheckoutLink } from "./tracking";

/**
 * The page's buy button: a bar fixed to the bottom of the screen with the offer timer,
 * the price and a pulsing button. Slides up shortly after the page loads and stays.
 */
export function StickyCta({ price, compareAt, percentOff, label, checkoutHref, endsAt, timerLabel }: {
  price: string;
  compareAt?: string | null;
  percentOff?: number | null;
  label: string;
  checkoutHref: string | null;
  endsAt?: string | null;
  timerLabel: string;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 300);
    return () => clearTimeout(timer);
  }, []);

  const button = (
    <>
      <Zap className="size-4 fill-current" aria-hidden="true" />
      {label}
    </>
  );
  const buttonClass = "lp-cta lp-cta-pulse h-12 shrink-0 px-5 text-sm sm:px-7 sm:text-base";

  return (
    <div className={`lp-sticky fixed inset-x-0 bottom-0 z-40 ${shown ? "lp-sticky-in" : ""}`}>
      <div className="mx-auto max-w-3xl px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4">
        <div className="lp-sticky-card overflow-hidden rounded-2xl">
          <p className="lp-sticky-timer flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-semibold sm:text-sm">
            <Flame className="lp-flame size-4" aria-hidden="true" />
            {timerLabel}
            <Countdown endsAt={endsAt} variant="tiles" />
          </p>
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
            <div className="flex min-w-0 flex-col">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums sm:text-2xl">{price}</span>
                {compareAt && <span className="text-sm text-muted-foreground line-through tabular-nums">{compareAt}</span>}
              </div>
              {percentOff ? <span className="lp-save-badge w-fit rounded-full px-2 py-0.5 text-[11px] font-bold uppercase">{percentOff}% OFF today</span> : null}
            </div>
            {checkoutHref
              ? <CheckoutLink href={checkoutHref} className={buttonClass}>{button}</CheckoutLink>
              : <a href="#offers" className={buttonClass}>{button}</a>}
          </div>
        </div>
      </div>
    </div>
  );
}
