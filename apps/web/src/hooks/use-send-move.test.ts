import { chipFaucetAbi, chipTokenAbi } from "@busted/contracts";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetBlocks, newestBlock } from "@/lib/block-clock";
import { SPONSOR_RETRY_MS, SPONSOR_TRIES, useSendMove } from "./use-send-move";

vi.mock("@/config/env", () => ({
  publicEnv: { privyAppId: "test-app", sepoliaRpcUrl: "http://127.0.0.1:8545" },
}));

const ACCOUNT = "0x00000000000000000000000000000000000a11ce";
const SEPOLIA = 11155111;
const order: string[] = [];
let walletChainId: number | undefined = SEPOLIA;
let embedded = false;

const sendSponsored = vi.fn(async () => {
  order.push("sponsored");
  return { hash: "0xaa" };
});
const sendTransactionAsync = vi.fn(async (_request: { account?: string }) => {
  order.push("send");
  if (walletChainId !== SEPOLIA) throw new Error("The wallet is on another network.");
  return "0xbb";
});
const switchChain = vi.fn(async ({ chainId }: { chainId: number }) => {
  order.push("switch");
  walletChainId = chainId;
});

vi.mock("@privy-io/react-auth", () => ({
  usePrivy: () => ({ user: { wallet: { address: ACCOUNT } } }),
  useWallets: () => ({
    wallets: embedded ? [{ walletClientType: "privy", address: ACCOUNT }] : [],
  }),
  useSendTransaction: () => ({ sendTransaction: sendSponsored }),
}));
const simulateContract = vi.fn(
  async (_request: { abi: readonly { type: string; name?: string }[] }) => order.push("simulate")
);

const receiptWaits: { hash: string; pollingInterval?: number }[] = [];

vi.mock("wagmi", () => ({
  usePublicClient: () => ({
    simulateContract: (request: { abi: readonly { type: string; name?: string }[] }) =>
      simulateContract(request),
    waitForTransactionReceipt: async (request: { hash: string; pollingInterval?: number }) => {
      receiptWaits.push(request);
      return { status: "success", blockNumber: 4242n };
    },
  }),
  useSendTransaction: () => ({ sendTransactionAsync }),
  useConnection: () => ({ chainId: walletChainId }),
  useSwitchChain: () => ({ mutateAsync: switchChain }),
}));

const CLAIM = {
  address: "0x0000000000000000000000000000000000000fa5",
  abi: chipFaucetAbi,
  functionName: "claim",
  args: [""],
} as const;

beforeEach(() => {
  order.length = 0;
  walletChainId = SEPOLIA;
  embedded = false;
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("when the sponsor's node is behind", () => {
  const unclear = () =>
    new Error("Execution reverted for an unknown reason. Details: execution reverted");

  it("checks the move again and resends it once the network catches up", async () => {
    vi.useFakeTimers();
    embedded = true;
    sendSponsored.mockRejectedValueOnce(unclear());
    const { result } = renderHook(() => useSendMove());
    const sent = result.current(CLAIM, vi.fn());
    await vi.advanceTimersByTimeAsync(SPONSOR_RETRY_MS);
    await expect(sent).resolves.toMatchObject({ blockNumber: 4242n });
    expect(order).toEqual(["simulate", "simulate", "sponsored"]);
    vi.useRealTimers();
  });

  it("stops with the game's real reason when the check now fails", async () => {
    vi.useFakeTimers();
    embedded = true;
    sendSponsored.mockRejectedValueOnce(unclear());
    simulateContract
      .mockImplementationOnce(async () => order.push("simulate"))
      .mockRejectedValueOnce(new Error("NotEveryoneReady"));
    const { result } = renderHook(() => useSendMove());
    const sent = result.current(CLAIM, vi.fn());
    const outcome = expect(sent).rejects.toThrow("NotEveryoneReady");
    await vi.advanceTimersByTimeAsync(SPONSOR_RETRY_MS);
    await outcome;
    vi.useRealTimers();
  });

  it("gives up after a few tries and passes the refusal on", async () => {
    vi.useFakeTimers();
    embedded = true;
    sendSponsored.mockRejectedValue(unclear());
    const { result } = renderHook(() => useSendMove());
    const sent = result.current(CLAIM, vi.fn());
    const outcome = expect(sent).rejects.toThrow("unknown reason");
    await vi.advanceTimersByTimeAsync(SPONSOR_RETRY_MS * SPONSOR_TRIES);
    await outcome;
    expect(sendSponsored).toHaveBeenCalledTimes(SPONSOR_TRIES);
    sendSponsored.mockReset();
    sendSponsored.mockImplementation(async () => {
      order.push("sponsored");
      return { hash: "0xaa" };
    });
    vi.useRealTimers();
  });
});

describe("useSendMove", () => {
  it("moves a player's own wallet to the game's network before sending", async () => {
    walletChainId = 1;
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, vi.fn());
    expect(order).toEqual(["simulate", "switch", "send"]);
    expect(switchChain).toHaveBeenCalledWith({ chainId: SEPOLIA });
  });

  it("does not ask to switch when the wallet is already on the game's network", async () => {
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, vi.fn());
    expect(switchChain).not.toHaveBeenCalled();
    expect(order).toEqual(["simulate", "send"]);
  });

  it("sends only from the wallet the player signed in with", async () => {
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, vi.fn());
    expect(sendTransactionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ account: ACCOUNT })
    );
  });

  it("pays for moves from a wallet Busted made, without switching anything", async () => {
    embedded = true;
    walletChainId = undefined;
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, vi.fn());
    expect(switchChain).not.toHaveBeenCalled();
    expect(order).toEqual(["simulate", "sponsored"]);
  });

  it("can name a table's refusal even when the move goes through the chip token", async () => {
    const { result } = renderHook(() => useSendMove());
    await result.current(
      {
        address: "0x0000000000000000000000000000000000000c41",
        abi: chipTokenAbi,
        functionName: "confidentialTransferAndCall",
        args: [
          "0x0000000000000000000000000000000000000ca5",
          `0x${"ab".repeat(32)}`,
          "0x1234",
          "0x",
        ],
      },
      vi.fn()
    );
    const known = (simulateContract.mock.calls[0]?.[0].abi ?? [])
      .filter((item) => item.type === "error")
      .map((item) => item.name);
    expect(known).toEqual(
      expect.arrayContaining(["AlreadyAtTable", "WrongStatus", "InvalidBuyIn", "ClaimTooSoon"])
    );
  });

  it("checks for the move landing every second, so the player isn't kept waiting", async () => {
    receiptWaits.length = 0;
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, () => undefined);
    expect(receiptWaits.at(-1)?.pollingInterval).toBe(1_000);
  });

  it("moves the block clock to the block its move landed in", async () => {
    forgetBlocks();
    const { result } = renderHook(() => useSendMove());
    await result.current(CLAIM, vi.fn());
    expect(newestBlock()).toBe(4242n);
  });
});
