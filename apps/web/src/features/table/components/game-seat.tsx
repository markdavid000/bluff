"use client";

import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ActionButton } from "@/components/shared/action-button";
import { Appear } from "@/components/shared/appear";
import { Avatar } from "@/components/shared/avatar";
import { DieFace } from "@/components/shared/die";
import { useCalmMotion } from "@/hooks/use-calm-motion";
import { useSoundOn } from "@/hooks/use-sound-on";
import type { Bid, Face } from "@busted/game";
import { tableCopy } from "../copy";
import type { OwnDice } from "../hooks/use-own-dice";
import { ComputerTag } from "./computer-tag";
import { HiddenDie } from "./hidden-die";
import { TurnRing } from "./turn-ring";

function word(face: number) {
  return tableCopy.faceWords[face - 1] ?? String(face);
}

export function GameSeat({
  name,
  avatarSrc,
  isMe,
  isComputer,
  dice,
  isActive,
  isTurn,
  turnFraction,
  lastBid,
  ownDice,
  matching,
  holdDice,
  compact = false,
  tight = false,
  bidOnLeft = false,
}: {
  name: string;
  avatarSrc: string | undefined;
  isMe: boolean;
  isComputer: boolean;
  dice: number;
  isActive: boolean;
  isTurn: boolean;
  turnFraction: number;
  lastBid: Bid | null;
  ownDice: OwnDice | null;
  matching: readonly boolean[] | null;
  holdDice: boolean;
  compact?: boolean;
  tight?: boolean;
  bidOnLeft?: boolean;
}) {
  const [diceShown, setDiceShown] = useState(dice);
  const [lost, setLost] = useState(0);
  if (!holdDice && diceShown !== dice) {
    if (dice < diceShown) setLost((count) => count + 1);
    setDiceShown(dice);
  }
  const liveFaces = ownDice?.status === "ready" ? ownDice.faces : null;
  const [heldFaces, setHeldFaces] = useState(liveFaces);
  if (!holdDice && heldFaces?.join() !== liveFaces?.join()) setHeldFaces(liveFaces);
  const ownShown: OwnDice | null =
    holdDice && heldFaces !== null ? { status: "ready", faces: heldFaces } : ownDice;
  const shown = isMe ? tableCopy.you : name;
  const state = !isActive ? tableCopy.out : tableCopy.diceLeft(diceShown);
  const bidAppear = (className?: string) => (
    <Appear
      show={lastBid !== null}
      swapKey={lastBid ? `${lastBid.quantity}-${lastBid.face}` : ""}
      inline
      className={className}
    >
      {lastBid ? (
        <span data-seat-bid>
          <BidPill bid={lastBid} owner={shown} compact={compact} />
        </span>
      ) : null}
    </Appear>
  );
  return (
    <figure
      aria-label={[
        shown,
        isComputer ? tableCopy.computer : null,
        state,
        isTurn ? tableCopy.thinking : null,
      ]
        .filter(Boolean)
        .join(", ")}
      className={cn(
        "flex flex-col gap-1",
        compact ? "items-start" : "items-center",
        !isActive && "opacity-50 grayscale"
      )}
    >
      <span data-seat-top className={cn("relative", compact && "flex items-center gap-0.5")}>
        <span className="relative">
          <Appear
            show={isMe && isTurn}
            inline
            pop
            className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2"
          >
            <span className="block rounded-full border-2 border-seat-yellow-edge bg-seat-yellow px-3 py-1 font-game text-sm leading-none whitespace-nowrap text-seat-yellow-foreground shadow-[0_3px_0_0_var(--color-seat-yellow-edge)]">
              {tableCopy.yourTurnTag}
            </span>
          </Appear>
          <TurnRing active={isTurn} fraction={turnFraction}>
            {avatarSrc ? (
              <Avatar
                src={avatarSrc}
                size={compact ? 32 : tight ? 44 : 52}
                className={cn(isMe && "ring-2 ring-seat-yellow")}
              />
            ) : (
              <span
                aria-hidden
                className={cn(
                  "block animate-pulse rounded-full bg-muted calm:animate-none",
                  compact ? "size-8" : tight ? "size-11" : "size-13"
                )}
              />
            )}
          </TurnRing>
          {compact && isComputer ? (
            <span className="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2">
              <ComputerTag small />
            </span>
          ) : null}
          {compact
            ? null
            : bidAppear(
                cn(
                  "absolute top-1/2 z-10 -translate-y-1/2",
                  bidOnLeft ? "right-full mr-1.5" : "left-full ml-1.5"
                )
              )}
        </span>
        {compact ? <span className="flex w-11">{bidAppear()}</span> : null}
      </span>
      <figcaption
        className={cn(
          "truncate font-game leading-tight",
          compact ? "max-w-20 text-xs" : "max-w-28 text-sm"
        )}
      >
        {shown || (
          <span
            data-name-loading
            className="inline-block h-[1em] w-16 animate-pulse rounded bg-muted align-middle calm:animate-none"
          />
        )}
      </figcaption>
      {isComputer && !compact ? <ComputerTag /> : null}
      <span className={cn(compact && "flex h-7 items-center")}>
        <span className="relative">
          {isActive ? (
            <SeatDice
              dice={diceShown}
              ownDice={ownShown}
              matching={matching}
              compact={compact}
              tight={tight}
            />
          ) : null}
          <AnimatePresence>
            {lost > 0 ? <LostDie key={lost} onDone={() => setLost(0)} /> : null}
          </AnimatePresence>
        </span>
      </span>
    </figure>
  );
}

function BidPill({ bid, owner, compact }: { bid: Bid; owner: string; compact: boolean }) {
  return (
    <span
      aria-label={tableCopy.lastBidOf(owner, tableCopy.bid(bid.quantity, word(bid.face)))}
      className={cn(
        "flex items-center rounded-full border-2 border-seat-yellow-edge bg-seat-yellow font-game leading-none whitespace-nowrap text-seat-yellow-foreground shadow-[0_3px_0_0_var(--color-seat-yellow-edge)]",
        compact ? "gap-0.5 py-0.5 pr-0.5 pl-1 text-[0.7rem]" : "gap-1.5 py-1 pr-1.5 pl-2.5 text-lg"
      )}
    >
      {tableCopy.timesMark(bid.quantity)}
      <DieFace face={bid.face} className={compact ? "size-4" : "size-7"} />
    </span>
  );
}

function LostDie({ onDone }: { onDone: () => void }) {
  const calm = useCalmMotion();
  useSoundOn("thud", 1);
  return (
    <motion.span
      aria-hidden
      data-lost-die
      initial={{ opacity: 1, scale: 1.4, x: 0, y: 0, rotate: 0 }}
      animate={
        calm
          ? { opacity: [1, 1, 0], scale: [1.4, 1.2, 0.6] }
          : { x: [0, 60, 150], y: [0, -40, 70], rotate: [0, 200, 520], opacity: [1, 1, 0] }
      }
      transition={calm ? { duration: 1.1 } : { duration: 1.2, ease: "easeIn" }}
      onAnimationComplete={onDone}
      className="pointer-events-none absolute top-1/2 left-1/2 z-20 -mt-4 -ml-4"
    >
      <HiddenDie className="size-8 text-sm" />
    </motion.span>
  );
}

function SeatDice({
  dice,
  ownDice,
  matching,
  compact,
  tight,
}: {
  dice: number;
  ownDice: OwnDice | null;
  matching: readonly boolean[] | null;
  compact: boolean;
  tight: boolean;
}) {
  if (ownDice === null && compact) {
    return (
      <span
        role="img"
        aria-label={tableCopy.hiddenDice(dice)}
        className="flex items-center gap-1 font-game text-sm leading-none"
      >
        <HiddenDie className="size-5 text-[0.55rem]" />
        {dice}
      </span>
    );
  }
  if (ownDice === null) {
    return (
      <span role="img" aria-label={tableCopy.hiddenDice(dice)} className="flex gap-1">
        {Array.from({ length: dice }, (_, index) => (
          <HiddenDie key={index} className="size-6 text-xs" />
        ))}
      </span>
    );
  }
  if (ownDice.status === "ready") {
    return (
      <span className="flex gap-1.5">
        {ownDice.faces.map((face: Face, index) => (
          <span
            key={index}
            role="img"
            aria-label={tableCopy.faceWords[face - 1]}
            className={cn(
              "rounded-[24%] transition-transform",
              matching?.[index] && "-translate-y-1 ring-3 ring-seat-green"
            )}
          >
            <DieFace face={face} className={tight ? "size-8" : "size-9"} />
          </span>
        ))}
      </span>
    );
  }
  if (ownDice.status === "locked") {
    return (
      <ActionButton
        tone="yellow"
        size="small"
        icon="lock"
        title={tableCopy.diceLocked}
        working={ownDice.unlocking}
        workingLabel={tableCopy.unlockingDice}
        onClick={ownDice.unlock}
      >
        {tableCopy.showMyDice}
      </ActionButton>
    );
  }
  if (ownDice.status === "failed") {
    return (
      <ActionButton
        tone="quiet"
        size="small"
        icon="target"
        title={tableCopy.diceProblem}
        onClick={ownDice.retry}
      >
        {tableCopy.tryAgain}
      </ActionButton>
    );
  }
  return (
    <span role="status" className="flex gap-1.5">
      <span className="sr-only">{tableCopy.rolling}</span>
      {Array.from({ length: dice }, (_, index) => (
        <span
          key={index}
          aria-hidden
          className="size-9 animate-pulse rounded-lg bg-muted calm:animate-none"
        />
      ))}
    </span>
  );
}
