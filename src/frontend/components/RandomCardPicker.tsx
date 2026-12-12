import { useEffect, useRef, useState } from "react";
import { SPIN_DURATION_MS, spinPlan, virtualPosition } from "./randomCardSpin";

interface RandomCardPickerProps {
  deckLen: number; // how many cards share the row being animated over (the DECK length)
  label: string; // button text (already translated by the caller)
  disabled?: boolean;
  onPick: (cardIndex: number) => void;
}

// "Guess a random card": press and an accent frame hops quickly across the real cards in the
// footer, slows down over ~3.6s, then stops on one — that card is voted through the normal select
// path. CardHand itself stays untouched (its buttons keep their accessible names for e2e tests);
// this component adds a button plus a fixed-positioned frame overlay whose position is measured
// live from `.card-hand`'s DOM via getBoundingClientRect, so wrapping/resizing just works and
// nothing about the deck's markup changes. The spin math lives in randomCardSpin.ts (unit-tested).
export function RandomCardPicker({ deckLen, label, disabled = false, onPick }: RandomCardPickerProps) {
  const [running, setRunning] = useState(false);
  // Which card the accent frame currently sits over; -1 hides it (idle state).
  const [frameIndex, setFrameIndex] = useState(-1);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // Keep the frame glued to card `index` of `.card-hand` in viewport coordinates. Called from
  // every rAF tick via the effect below — getBoundingClientRect reads are cheap here (a dozen
  // fixed-size buttons, no layout thrash beyond one forced reflow).
  function moveFrame(index: number) {
    const overlay = overlayRef.current;
    if (!overlay || index < 0) return;
    const card = document.querySelectorAll<HTMLElement>(".room-footer .playing-card")[index];
    if (!card) return;
    const rect = card.getBoundingClientRect();
    // A little breathing room around the card so the frame reads as a highlight.
    overlay.style.transform = `translate(${rect.left - 4}px, ${rect.top - 4}px)`;
    overlay.style.width = `${rect.width + 8}px`;
    overlay.style.height = `${rect.height + 8}px`;
  }

  useEffect(() => {
    if (frameIndex < 0) return;
    moveFrame(frameIndex);
  }, [frameIndex]);

  function startSpin() {
    if (running || deckLen === 0) return;
    setRunning(true);
    setFrameIndex(-1); // don't flash the previous spin's resting spot before t=0 moves it
    // Plan the whole spin up front: a uniformly random target card plus enough hops that the
    // eased track flies past it at speed first, then decelerates onto it.
    const plan = spinPlan(deckLen);

    function step(now: number) {
      if (now >= start + SPIN_DURATION_MS) {
        setFrameIndex(plan.targetIndex);
        setRunning(false);
        onPick(plan.targetIndex); // vote the landed card through the normal select path
        return;
      }
      const pos = Math.floor(virtualPosition((now - start) / SPIN_DURATION_MS, plan.totalHops));
      setFrameIndex(pos % deckLen);
      rafRef.current = requestAnimationFrame(step);
    }

    // The first rAF callback establishes t=0 so elapsed time starts at a real timestamp.
    let start = 0;
    const loop = (now: number) => {
      if (!start) start = now;
      step(now === start ? now + 1 : now);
    };
    rafRef.current = requestAnimationFrame(loop);
  }

  return (
    <>
      <button type="button" className="button-secondary random-card-button" disabled={disabled || running} onClick={startSpin}>
        {label}
      </button>
      {/* The frame overlay is a sibling of the deck, fixed-positioned and purely decorative — it never interferes with .card-hand's own buttons or their accessible names. */}
      <div ref={overlayRef} className={`random-card-frame${frameIndex >= 0 ? "" : " random-card-frame-hidden"}`} aria-hidden="true" />
    </>
  );
}
