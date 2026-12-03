import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ONE_CHIP } from "@/lib/chips";
import { type Notice, onNotice } from "@/lib/notify";
import { tableCopy } from "../copy";
import { NO_GAME } from "@busted/game/testing";
import type { GameEnding } from "../lib/game-end";
import type { HistoryRound } from "../lib/round-history";
import type { Table } from "@busted/game";
import type { PlacedBid, RoundResult } from "./use-table-events";
import { useGame } from "./use-game";

vi.mock("@/config/env", () => ({
  publicEnv: { privyAppId: "test-app", sepoliaRpcUrl: "http://127.0.0.1:8545" },
}));

const ME = "0x0000000000000000000000000000000000001a2b";
const FOX = "0x0000000000000000000000000000000000003c4d";
const NOW = 1_700_000_000_000;

let tableRead: Record<string, unknown> = {};
let dice: Record<string, unknown> = { status: "ready", faces: [5, 1, 3, 3] };
let end: Record<string, unknown> = { status: "loading" };
let settle: (result: RoundResult) => void = () => undefined;
let gameEnded: (ending: GameEnding) => void = () => undefined;
let placed: (bid: PlacedBid) => void = () => undefined;
const sendMove = vi.fn();
const replace = vi.fn();
const router = { replace };

vi.mock("@privy-io/react-auth", () => ({
  usePrivy: () => ({ user: { wallet: { address: ME } } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const invalidateBalanceQueries = vi.fn();
vi.mock("@zama-fhe/sdk/query", () => ({
  invalidateBalanceQueries: (...args: unknown[]) => invalidateBalanceQueries(...args),
}));
let block = 100n;
vi.mock("@/hooks/use-block-clock", () => ({ useFollowChain: vi.fn(), useBlockClock: () => block }));
vi.mock("@/hooks/use-player-profiles", () => ({
  usePlayerProfiles: () => ({
    status: "ready",
    profileOf: (address: string) => ({
      name: address === FOX ? "Sly Fox #3C4D" : "Me #1A2B",
      avatarSrc: "/a.svg",
    }),
  }),
}));
vi.mock("@/hooks/use-send-move", () => ({ useSendMove: () => sendMove }));
const tableAsked: unknown[] = [];
vi.mock("./use-table", () => ({
  useTable: (_id: bigint, options: unknown) => {
    tableAsked.push(options);
    return tableRead;
  },
  isNotTableRead: () => true,
}));
vi.mock("./use-table-events", () => ({
  useTableEvents: ({
    onRoundSettled,
    onBidPlaced,
    onGameEnded,
  }: {
    onRoundSettled: (result: RoundResult) => void;
    onBidPlaced: (bid: PlacedBid) => void;
    onGameEnded: (ending: GameEnding) => void;
  }) => {
    settle = onRoundSettled;
    gameEnded = onGameEnded;
    placed = onBidPlaced;
  },
}));
vi.mock("./use-table-keeper", () => ({ useTableKeeper: vi.fn() }));
const forgetMyTable = vi.fn();
vi.mock("@/hooks/use-my-table-id", () => ({ useForgetMyTable: () => forgetMyTable }));
vi.mock("./use-own-dice", () => ({ useOwnDice: () => dice }));
vi.mock("./use-game-end", () => ({ useGameEnd: () => end }));
let historyRounds: HistoryRound[] = [];
const historyAsked: { table: Table | null; enabled: boolean }[] = [];
vi.mock("./use-round-history", () => ({
  useGameHistory: (table: Table | null, enabled: boolean) => {
    historyAsked.push({ table, enabled });
    return { status: "ready", rounds: historyRounds };
  },
}));
let caughtUp: RoundResult | null = null;
const catchUpAsked: Record<string, unknown>[] = [];
vi.mock("./use-round-result-catch-up", () => ({
  useRoundResultCatchUp: (request: Record<string, unknown>) => {
    catchUpAsked.push(request);
    return caughtUp;
  },
}));

function game(overrides: Partial<Table> = {}): Table {
  return {
    id: 12n,
    host: ME,
    status: "playing",
    isPrivate: false,
    seatCount: 2,
    buyIn: 0n,
    deadline: NOW + 75_000,
    ...NO_GAME,
    diceInPlay: 8,
    startedAt: NOW - 60_000,
    round: 1,
    seats: [
      { player: ME, ready: false, isHost: true, isActive: true, dice: 4, missedTurns: 0 },
      { player: FOX, ready: true, isHost: false, isActive: true, dice: 4, missedTurns: 0 },
    ],
    ...overrides,
  };
}

function show(table: Table, readAt: bigint | null = 100n) {
  tableRead = { status: "ready", table, readAt };
}

function render() {
  const queryClient = new QueryClient();
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return renderHook(() => useGame(12n), { wrapper: Wrapper });
}

function viewOf(result: { current: ReturnType<typeof useGame> }) {
  const view = result.current.view;
  if (!view) throw new Error("Expected the game.");
  return view;
}

beforeEach(() => {
  block = 100n;
  historyRounds = [];
  historyAsked.length = 0;
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(NOW);
  show(game());
  dice = { status: "ready", faces: [5, 1, 3, 3] };
  end = { status: "loading" };
  sendMove.mockResolvedValue({ blockNumber: 101n });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("useGame", () => {
  it("starts from the table already on screen, so the switch from the waiting room never loads", () => {
    render();
    expect(tableAsked.at(-1)).toEqual({ onScreen: true });
  });

  it("has no game to show until the table is read", () => {
    tableRead = { status: "loading" };
    expect(render().result.current.view).toBeNull();
  });

  it("asks the starter for the first bid, starting from their strongest face", () => {
    const view = viewOf(render().result);
    expect(view.myTurn).toBe(true);
    expect(view.line).toBe(tableCopy.youStart);
    expect(view.choice.choice).toEqual({ quantity: 3, face: 3 });
  });

  it("names who is thinking on someone else's turn, and offers no bids", () => {
    show(game({ turn: 1 }));
    const view = viewOf(render().result);
    expect(view.myTurn).toBe(false);
    expect(view.line).toBe(tableCopy.theirTurn("Sly Fox #3C4D"));
    expect(view.seats[1]?.isTurn).toBe(true);
  });

  it("shows the bid at once while it lands, and hands the turn on", async () => {
    let land: (receipt: { blockNumber: bigint }) => void = () => undefined;
    sendMove.mockImplementation(
      () =>
        new Promise((resolve) => {
          land = resolve;
        })
    );
    const { result } = render();
    act(() => viewOf(result).placeBid({ quantity: 3, face: 4 }));
    expect(viewOf(result).bid).toEqual({ quantity: 3, face: 4 });
    expect(viewOf(result).bidderName).toBe("Me #1A2B");
    expect(viewOf(result).bidder).toBe(ME);
    expect(viewOf(result).myTurn).toBe(false);
    expect(viewOf(result).seats[0]?.isTurn).toBe(false);
    expect(viewOf(result).line).toBe(tableCopy.placingBid);
    expect(sendMove).toHaveBeenCalledWith(
      expect.objectContaining({ functionName: "placeBid", args: [12n, 3, 4] }),
      expect.any(Function)
    );
    await act(async () => land({ blockNumber: 101n }));
    expect(viewOf(result).bid).toEqual({ quantity: 3, face: 4 });
  });

  it("never brings an old bid back once the table has caught up", async () => {
    const { result, rerender } = render();
    await act(async () => viewOf(result).placeBid({ quantity: 3, face: 4 }));
    show(game({ turn: 1, bid: { quantity: 3, face: 4, bidder: 0 } }), 101n);
    rerender();
    expect(viewOf(result).bid).toEqual({ quantity: 3, face: 4, bidder: 0 });
    show(game({ round: 2, turn: 0 }), 102n);
    rerender();
    show(game({ round: 2, turn: 0 }), null);
    rerender();
    expect(viewOf(result).bid).toBeNull();
    expect(viewOf(result).myTurn).toBe(true);
  });

  it("keeps the cups up from the call until the reveal card closes", () => {
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }));
    const { result, rerender } = render();
    expect(viewOf(result).boardRevealed).toBe(true);
    show(game({ round: 2 }));
    rerender();
    expect(viewOf(result).boardRevealed).toBe(true);
    expect(viewOf(result).boardRound).toBe(1);
    act(() => settle({ round: 1, face: 4, quantity: 3, count: 3, loser: ME, faces: [4, 4, 1, 6] }));
    expect(viewOf(result).boardRevealed).toBe(true);
    act(() => viewOf(result).dismissReveal());
    expect(viewOf(result).boardRevealed).toBe(false);
    expect(viewOf(result).boardRound).toBe(2);
  });

  it("holds the next turn's controls, tag and tips until the reveal card closes", () => {
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }));
    const { result, rerender } = render();
    show(game({ round: 2, turn: 0 }));
    rerender();
    expect(viewOf(result).myTurn).toBe(false);
    expect(viewOf(result).seats[0]?.isTurn).toBe(false);
    act(() => settle({ round: 1, face: 4, quantity: 3, count: 3, loser: ME, faces: [4, 4, 1, 6] }));
    expect(viewOf(result).myTurn).toBe(false);
    act(() => viewOf(result).dismissReveal());
    expect(viewOf(result).myTurn).toBe(true);
    expect(viewOf(result).seats[0]?.isTurn).toBe(true);
  });

  it("shows the reveal from the chain itself when the live update never comes", () => {
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }));
    const { result, rerender } = render();
    expect(catchUpAsked.at(-1)).toMatchObject({ round: 1, fromBlock: 100n, wanted: true });
    show(game({ round: 2 }));
    rerender();
    caughtUp = { round: 1, face: 4, quantity: 3, count: 2, loser: FOX, faces: [4, 4, 1, 6] };
    rerender();
    expect(viewOf(result).reveal).toMatchObject({ outcome: "caught", loserName: "Sly Fox #3C4D" });
    caughtUp = null;
  });

  it("still looks the reveal up on the chain when the table was read before the first block", () => {
    block = 0n;
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }), null);
    const { rerender } = render();
    block = 120n;
    rerender();
    expect(catchUpAsked.at(-1)).toMatchObject({ round: 1, fromBlock: 120n, wanted: true });
  });

  it("stops waiting for a reveal that never arrives", () => {
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }));
    const { result, rerender } = render();
    show(game({ round: 2 }));
    rerender();
    expect(viewOf(result).boardRevealed).toBe(true);
    act(() => {
      vi.advanceTimersByTime(7_000);
    });
    expect(viewOf(result).boardRevealed).toBe(false);
    expect(viewOf(result).boardRound).toBe(2);
  });

  it("puts the bid back when it fails", async () => {
    vi.useRealTimers();
    sendMove.mockRejectedValue(new Error("refused"));
    const { result } = render();
    act(() => viewOf(result).placeBid({ quantity: 3, face: 4 }));
    await waitFor(() => expect(viewOf(result).placing).toBe(false));
    expect(viewOf(result).bid).toBeNull();
    expect(viewOf(result).myTurn).toBe(true);
  });

  it("calls the bluff on the player who made the last bid", async () => {
    vi.useRealTimers();
    show(game({ bid: { quantity: 3, face: 4, bidder: 1 } }));
    const { result } = render();
    expect(viewOf(result).bidderName).toBe("Sly Fox #3C4D");
    act(() => viewOf(result).callBluff());
    await waitFor(() =>
      expect(sendMove).toHaveBeenCalledWith(
        expect.objectContaining({ functionName: "callBluff", args: [12n] }),
        expect.any(Function)
      )
    );
  });

  it("shows 60 seconds for a turn while the contract allows 75, and warns at ten", () => {
    expect(viewOf(render().result).turnLeft).toBe(60_000);
    expect(viewOf(render().result).turnFraction).toBe(1);
    show(game({ deadline: NOW + 45_000 }));
    expect(viewOf(render().result).turnFraction).toBe(0.5);
    show(game({ deadline: NOW + 24_000 }));
    const view = viewOf(render().result);
    expect(view.turnLeft).toBe(9_000);
    expect(view.turnLow).toBe(true);
  });

  it("counts down the 15-minute game clock from the first roll", () => {
    expect(viewOf(render().result).clockLeft).toBe(14 * 60 * 1000);
  });

  it("lights up the player's dice that count for the chosen bid", () => {
    expect(viewOf(render().result).matching).toEqual([false, true, true, true]);
  });

  it("coaches the player with a tip only on their own turn", async () => {
    vi.useRealTimers();
    const shown: Notice[] = [];
    const stop = onNotice((event) => {
      if (event.type === "show") shown.push(event.notice);
    });
    render();
    await waitFor(() =>
      expect(shown.map((notice) => notice.title)).toContain(tableCopy.coachTip.safe("3 × three"))
    );
    stop();
  });

  it("gives no tip on someone else's turn", async () => {
    vi.useRealTimers();
    show(game({ turn: 1 }));
    const shown: Notice[] = [];
    const stop = onNotice((event) => {
      if (event.type === "show") shown.push(event.notice);
    });
    render();
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(shown.map((notice) => notice.icon)).not.toContain("target");
    stop();
  });

  it("shows each player's last bid this round, and clears them for the next round", () => {
    const { result, rerender } = render();
    act(() => placed({ round: 1, player: FOX, quantity: 3, face: 4 }));
    expect(viewOf(result).seats[1]?.lastBid).toEqual({ quantity: 3, face: 4 });
    show(game({ round: 2 }));
    rerender();
    expect(viewOf(result).seats[1]?.lastBid).toBeNull();
  });

  it("shows bids made before this page was open, from the rounds read from the chain", () => {
    historyRounds = [
      {
        round: 1,
        bids: [{ player: FOX.toUpperCase().replace("0X", "0x"), quantity: 2, face: 6 }],
        end: null,
      },
    ];
    const { result } = render();
    expect(viewOf(result).seats[1]?.lastBid).toEqual({ quantity: 2, face: 6 });
    expect(viewOf(result).seats[0]?.lastBid).toBeNull();
    expect(viewOf(result).history).toEqual({ status: "ready", rounds: historyRounds });
    expect(historyAsked.at(-1)?.enabled).toBe(true);
  });

  it("ignores earlier rounds' bids, and lets a live bid replace the chain's", () => {
    historyRounds = [
      { round: 1, bids: [{ player: FOX, quantity: 2, face: 6 }], end: null },
      { round: 2, bids: [{ player: FOX, quantity: 2, face: 3 }], end: null },
    ];
    show(game({ round: 2 }));
    const { result } = render();
    expect(viewOf(result).seats[1]?.lastBid).toEqual({ quantity: 2, face: 3 });
    act(() => placed({ round: 2, player: FOX, quantity: 4, face: 3 }));
    expect(viewOf(result).seats[1]?.lastBid).toEqual({ quantity: 4, face: 3 });
  });

  it("opens the reveal card after a call, then closes it after 6 seconds", () => {
    const { result } = render();
    act(() =>
      settle({ round: 1, face: 4, quantity: 3, count: 2, loser: FOX, faces: [4, 4, 2, 6] })
    );
    expect(viewOf(result).reveal).toMatchObject({
      outcome: "caught",
      count: 2,
      loserName: "Sly Fox #3C4D",
      loserIsMe: false,
    });
    act(() => {
      vi.advanceTimersByTime(7_000);
    });
    expect(viewOf(result).reveal).toBeNull();
  });

  it("shows the last reveal before the results, with no flash between them", () => {
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    const { result, rerender } = render();
    show(game({ status: "finished" }));
    rerender();
    act(() =>
      settle({ round: 1, face: 4, quantity: 3, count: 3, loser: FOX, faces: [4, 4, 1, 6] })
    );
    expect(viewOf(result).reveal).toMatchObject({ outcome: "holds" });
    expect(viewOf(result).showResults).toBe(false);
    act(() => viewOf(result).dismissReveal());
    expect(viewOf(result).showResults).toBe(true);
  });

  it("waits a moment for the last reveal, then shows the results anyway", () => {
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    const { result, rerender } = render();
    show(game({ status: "finished" }));
    rerender();
    expect(viewOf(result).showResults).toBe(false);
    act(() => {
      vi.advanceTimersByTime(4_000);
    });
    expect(viewOf(result).showResults).toBe(true);
  });

  it("forgets the player's seat once the game is over, so the lobby opens without it", () => {
    const { rerender } = render();
    expect(forgetMyTable).not.toHaveBeenCalled();
    show(game({ status: "finished" }));
    rerender();
    expect(forgetMyTable).toHaveBeenCalledWith(12n);
  });

  it("keeps the game on screen until the winner is known, so the results open complete", () => {
    show(game({ status: "finished" }));
    const { result, rerender } = render();
    expect(viewOf(result).showResults).toBe(false);
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    rerender();
    expect(viewOf(result).showResults).toBe(true);
  });

  it("opens the results at once for a game that was already over", () => {
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    show(game({ status: "finished" }));
    expect(viewOf(render().result).showResults).toBe(true);
  });

  it("refreshes the player's chips the moment a paid game pays out", () => {
    show(game({ buyIn: 10n * ONE_CHIP }));
    render();
    act(() => gameEnded({ reason: "last-standing", winners: [ME] }));
    expect(invalidateBalanceQueries).toHaveBeenCalledOnce();
  });

  it("leaves the chips alone when a free game ends", () => {
    render();
    act(() => gameEnded({ reason: "last-standing", winners: [ME] }));
    expect(invalidateBalanceQueries).not.toHaveBeenCalled();
  });

  it("says You for the player among the winners", () => {
    show(game({ status: "finished" }));
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    const view = viewOf(render().result);
    expect(view.iWon).toBe(true);
    expect(view.winnerNames).toEqual([tableCopy.you]);
  });

  it("tells the bidder who called their bluff while the dice are revealed", () => {
    const shown: Notice[] = [];
    const stop = onNotice((event) => {
      if (event.type === "show") shown.push(event.notice);
    });
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 0 }, caller: 1 }));
    render();
    stop();
    expect(shown.map((notice) => notice.title)).toContain(
      tableCopy.calledYourBluff("Sly Fox #3C4D")
    );
  });

  it("reminds the caller whose bluff they called while the dice are revealed", () => {
    const shown: Notice[] = [];
    const stop = onNotice((event) => {
      if (event.type === "show") shown.push(event.notice);
    });
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 }, caller: 0 }));
    render();
    stop();
    expect(shown.map((notice) => notice.title)).toContain(
      tableCopy.youCalledBluff("Sly Fox #3C4D")
    );
  });

  it("closes the reveal card when the player presses Continue", () => {
    const { result } = render();
    act(() => settle({ round: 1, face: 4, quantity: 3, count: 3, loser: ME, faces: [4, 4, 1, 6] }));
    expect(viewOf(result).reveal).toMatchObject({ outcome: "holds", loserIsMe: true });
    act(() => viewOf(result).dismissReveal());
    expect(viewOf(result).reveal).toBeNull();
  });

  it("lays each player's revealed dice on their side, marking the ones that count", () => {
    show(game({ status: "revealing", bid: { quantity: 3, face: 4, bidder: 1 } }));
    const { result, rerender } = render();
    show(game({ round: 2 }));
    rerender();
    act(() =>
      settle({
        round: 1,
        face: 4,
        quantity: 3,
        count: 3,
        loser: ME,
        faces: [4, 1, 2, 6, 4, 3, 3, 5],
      })
    );
    expect(viewOf(result).revealedDice).toEqual([
      { faces: [4, 1, 2, 6], counting: [true, true, false, false] },
      { faces: [4, 3, 3, 5], counting: [true, false, false, false] },
    ]);
    expect(viewOf(result).reveal?.rows).toEqual([
      {
        seat: 0,
        name: "Me #1A2B",
        isMe: true,
        faces: [4, 1, 2, 6],
        counting: [true, true, false, false],
        matches: 2,
        role: null,
      },
      {
        seat: 1,
        name: "Sly Fox #3C4D",
        isMe: false,
        faces: [4, 3, 3, 5],
        counting: [true, false, false, false],
        matches: 1,
        role: "bidder",
      },
    ]);
  });

  it("tells a player who is out that they can watch, and reads no dice for them", () => {
    show(
      game({
        turn: 1,
        seats: [
          { player: ME, ready: false, isHost: true, isActive: false, dice: 0, missedTurns: 0 },
          { player: FOX, ready: true, isHost: false, isActive: true, dice: 4, missedTurns: 0 },
        ],
      })
    );
    const view = viewOf(render().result);
    expect(view.stillIn).toBe(false);
    expect(view.line).toBe(tableCopy.outWatching);
  });

  it("names the winners and the player's share of the pot at the end", () => {
    show(game({ status: "finished", buyIn: 10n * ONE_CHIP }));
    end = { status: "ready", reason: "last-standing", winners: [ME] };
    const view = viewOf(render().result);
    expect(view.pot).toBe(20n * ONE_CHIP);
    expect(view.myShare).toBe(20n * ONE_CHIP);
    expect(view.winnerNames).toEqual([tableCopy.you]);
  });

  it("doesn't hand the turn back while a called bluff is still reaching the table", async () => {
    vi.useRealTimers();
    show(game({ bid: { quantity: 3, face: 4, bidder: 1 } }));
    const { result, rerender } = render();
    expect(viewOf(result).myTurn).toBe(true);
    act(() => viewOf(result).callBluff());
    await waitFor(() => expect(sendMove).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    rerender();
    expect(viewOf(result).myTurn).toBe(false);
    show(game({ round: 2, bid: null }));
    rerender();
    expect(viewOf(result).myTurn).toBe(true);
  });

  it("shows the results once the game ends after the player leaves, with the winner known", async () => {
    vi.useRealTimers();
    const { result, rerender } = render();
    act(() => viewOf(result).leave());
    await waitFor(() => expect(viewOf(result).left).toBe(true));
    expect(viewOf(result).showResults).toBe(false);
    const out = game().seats.map((seat) =>
      seat.player === ME ? { ...seat, isActive: false, dice: 0 } : seat
    );
    show(game({ status: "finished", seats: out }));
    rerender();
    expect(viewOf(result).showResults).toBe(false);
    end = { status: "ready", reason: "others-left", winners: [FOX] };
    rerender();
    expect(viewOf(result).showResults).toBe(true);
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows the results once the table knows the player left, when the others play on", async () => {
    vi.useRealTimers();
    const { result, rerender } = render();
    act(() => viewOf(result).leave());
    await waitFor(() => expect(viewOf(result).left).toBe(true));
    expect(viewOf(result).showResults).toBe(false);
    show(
      game({
        seats: game().seats.map((seat) =>
          seat.player === ME ? { ...seat, isActive: false, dice: 0 } : seat
        ),
      })
    );
    rerender();
    expect(viewOf(result).showResults).toBe(true);
  });
});
