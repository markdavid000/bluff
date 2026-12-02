---
date: 2026-12-02
branch: fix/privy-timeout-may-land
base: dev
scenario-impact: none
---

# A slow network no longer strands you at a table without the computer

When Sepolia is slow, the wallet service stops waiting for its own reply after 20 seconds and reports "The request timed out", even though the move has already been sent and usually lands. The app treated that as a hard failure. With **Play the computer**, the table was created and you were seated, but the computer was never asked to join, and the screen said "Something went wrong".

## Changes

- `mayStillLand` in `apps/web/src/lib/errors.ts` now also recognises the wallet service's `request_timeout` error, as well as the `AbortError` it already handled.
- When you take a seat, the app then checks the chain for the seat as it already does for `AbortError`. Once the table shows up, it carries on: the computer is called and you arrive at the table.
- For every other move, the toast says the move may still go through, instead of calling it failed.

## Removed

- Nothing.

## Verification

- **Vitest:** red first: `errors.test.ts` and `use-take-seat.test.ts` each gained a test with the wallet service's timeout error, and both failed before the change.
- **Found live** on 2026-12-02 at `localhost:3002`: Play the computer created table 139698397759665 and seated the player. The console showed the wallet service's `request_timeout`, and no seat request reached the computer service.
