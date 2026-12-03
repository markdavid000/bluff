---
date: 2026-12-03
branch: chore/rename-to-busted
base: dev
scenario-impact: updated
---

# Bluff is now Busted

The game has a new name, **Busted**, so it stands apart from another project called Bluff ([ADR](../adr/ADR-2026-12-03-rename-to-busted.md)). Players see the new name everywhere. When a bluff is caught, the result now says **"Busted!"**.

## Changes

- **The web app:**
  - the site name, page titles, descriptions, share tags and the share image;
  - every screen's wording, including the privacy page and the fairness page;
  - "Bluff caught!" becomes "Busted!" in the round result and the rounds panel (copy key `bluffCaught` → `busted`).
- **Packages:** `@bluff/web`, `@bluff/bot`, `@bluff/contracts` and `@bluff/game` become `@busted/*`. The root package, the Dockerfile, CI and the scripts follow.
- **Sign-in:** the session cookie becomes `busted-session` (and the token issuer `busted`), so everyone signs in once more after this ships.
- **Browser storage:** keys become `busted.settings`, `busted.kept-fragment`, `busted:games:*`, `busted:cash-outs:*` and `busted:computer-sat:*`. Old keys are not migrated:
  - saved settings reset to their defaults;
  - the remembered-games list rebuilds from the chain;
  - an unfinished cash out is still found from the chain's `UnwrapRequested` events.
- **Docs:**
  - every document says Busted, and the README and `docs/contracts.md` explain that the contracts keep their internal name;
  - the Claude skill moves to `.claude/skills/busted-engineering-standards`;
  - live addresses point at `busted-game.vercel.app`, `busted-game-staging.vercel.app`, `busted-computer.fly.dev` and `github.com/markdavid000/busted`.

**Unchanged on purpose:**

- **The game move:** "Call bluff" and "called your bluff". The landing demo now shouts "Busted!" too.
- **Everything tied to the deployed contracts:** `Bluff.sol`, `BluffCashier`, `BluffInvites`, `bluff.storage.*`, `callBluff`, `BluffCalled`, `bluffAbi`, `contracts.bluff`, and the deployment keys.
- **Literal infrastructure names in dated records,** such as `bluff-computer` and `bluffdice.vercel.app`.

## Removed

- Every product mention of "Bluff".
- The `@bluff/*` package names.
- The `bluff-session` cookie and the `bluff.*` and `bluff:*` storage keys.

## Verification

- **Every test** updated to the new strings, with none weakened. The web, bot and game suites pass.
- **A whole-repository review** of every remaining "bluff" (about 2,480 hits) found none naming the product: about 2,250 are contract-bound, about 150 are the game move, and about 10 are historical infrastructure names.
- **To do after merge:** move the services (GitHub, Vercel, Fly.io, Privy, Google and Alchemy) to the new names, then check sign-in, a full game against the computer, and the share card on `https://busted-game.vercel.app`.
