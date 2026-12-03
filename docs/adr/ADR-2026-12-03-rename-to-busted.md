# ADR-2026-12-03: Rename the product from Bluff to Busted

- **Status:** Approved
- **Approved by:** the maintainer, 2026-12-03
- **Companion:** [ADR-2026-12-03-rename-to-busted-for-dummies.md](ADR-2026-12-03-rename-to-busted-for-dummies.md)

## Context

On 2026-12-03 the maintainer found another project with a similar game under the same name, "Bluff". To stand apart before the demo video and the X post (deadline 2026-12-14), the product is renamed **Busted**, a word that says "caught lying" without explanation.

Checked on 2026-12-03:

- `busted-game.vercel.app` and `busted-game-staging.vercel.app` are free.
- No Zama or FHE project uses the name.

The repository mentions "bluff" about 2,870 times in 315 files, but those mentions mean three different things:

1. **The product, "Bluff".** For example the site name, titles, share images, the README, the `@busted/*` package scope, the `bluff-session` cookie, the `bluff.*` and `bluff:*` storage keys, the Claude skill folder, the GitHub repository and the hosted services.
2. **The game move, "bluff".** For example "Call bluff", "Bluff caught!" and "call someone's bluff". Calling a bluff is how a player gets busted, so these words are correct in a game called Busted.
3. **The deployed contracts and everything bound to them on Sepolia.** This includes:
   - the contract names `Bluff`, `BluffCashier` and `BluffInvites`, and their files;
   - the ERC-7201 namespaces `bluff.storage.*`, which fix where the live data sits;
   - the function and event names, such as `callBluff` and `BluffCalled`; history is read from past events by name;
   - the deployment manifest keys, the `.openzeppelin` manifests, and Typechain names such as `Bluff__factory`;
   - code identifiers that name those contracts, such as `bluffAbi`, `bluffCashierAbi` and `contracts.bluff`.

## Options considered

### Option A: rename only the product, keeping game words and contract identifiers

Category 1 changes. Categories 2 and 3 stay. The live contracts, their data and their history are untouched, and no upgrade transaction is needed.

### Option B: also rename the contracts

Changing contract names, files, namespaces or events means upgrading all four proxies. `Bluff` has about 310 bytes of headroom. A wrong namespace loses every table, nickname and chip record, and renamed events break reading past games. This was rejected by the maintainer.

### Option C: rename the contract files only

The bytecode wouldn't change, since `bytecodeHash: "none"` keeps paths out of it. But a file like `Busted.sol` holding `contract Bluff` breaks the "one contract per file, named after the contract" rule, and still differs from the source verified on Etherscan. This was rejected.

## Decision

**Option A.** Every product mention becomes **Busted** ("busted" in identifiers and kebab-case), everywhere outside the contract-bound identifiers in category 3:

- **The web app:**
  - player-facing copy, metadata, page titles, the share image, icons and manifest text, the computer players' text, and `CREDITS.md`;
  - the `busted-session` cookie;
  - storage keys `busted.*` and `busted:*`; old keys are not migrated, so saved settings reset once and players sign in again;
  - DOM ids and log messages.
- **Packages:** `@busted/web`, `@busted/bot`, `@busted/contracts`, `@busted/game`, and the root package name. Every import, `--filter`, the Dockerfile, CI and scripts are updated to match.
- **Documentation:** every Markdown file (README, docs, ADRs, plans, release notes, CONTRIBUTING, AGENTS, SECURITY) and the Claude skill (`.claude/skills/busted-engineering-standards`). Where a doc names a contract, it keeps `Bluff`. The README and `docs/contracts.md` say once that the contracts keep their original internal name.
- **Game words stay, with one exception:** "Call bluff", "called your bluff" and similar stay. The moment a bluff is caught now says **"Busted!"** instead of "Bluff caught!"; the maintainer asked for it on approval.
- **Hosted services**, after the code merges:

  | Service      | Change                                                                                                                                                                                                                                                             |
  | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | GitHub       | Repository `markdavid000/bluff` → `markdavid000/busted`; GitHub redirects old links                                                                                                                                                                                |
  | Vercel       | Project renamed `busted`. Production `https://busted-game.vercel.app`, staging `https://busted-game-staging.vercel.app` (the `staging` branch). The `bluffdice` addresses redirect to the new ones.                                                                |
  | Fly.io       | New app `busted-computer`, since Fly apps can't be renamed. The maintainer sets `BOT_MNEMONIC` and `SEPOLIA_RPC_URL`. The old `bluff-computer` is stopped **before** the new one starts, because both use the same wallets; it's destroyed once the new one works. |
  | Privy        | App name "Busted"; the new origins are added                                                                                                                                                                                                                       |
  | Google OAuth | App name "Busted"; home page, privacy link and authorised domain set to the new address                                                                                                                                                                            |
  | Alchemy      | The maintainer renames the apps and adds the new domains to the browser key                                                                                                                                                                                        |

  The old addresses stay on every allowed list until the redirects are confirmed, then they're removed.

- **Out of scope:** the maintainer's local folder name, and the computer players' nicknames, which don't mention Bluff.

## Diagram

```
"bluff" mention
   ├─ the product ───────────► Busted / busted   (copy, packages, cookie, keys, docs, services)
   ├─ the game move ─────────► unchanged         ("Call bluff", "Bluff caught!")
   └─ a deployed contract ───► unchanged         (Bluff.sol, BluffCashier, callBluff, bluff.storage.*, bluffAbi)
```

## Consequences

- **Better:** the game has its own name before the video and submission, with no visible "Bluff" left in the product.
- **Costs:**
  - Every player signs in again once, and saved settings reset.
  - Judges reading the code see `Bluff` contract names, which the README explains.
  - One more round of service settings.
- **Removed:**
  - every product mention of "Bluff";
  - the `@busted/*` package names;
  - the `bluffdice` domains, once the redirects are confirmed;
  - the `bluff-computer` Fly app.
- **Packages:** none added or removed.

## Verification

- `pnpm preflight` passes. CI's upgrade-safety check confirms the contract storage layout is unchanged.
- A repository search for `bluff` (ignoring case) returns only:
  - game-move words;
  - contract-bound identifiers;
  - deployment records;
  - this ADR pair, the release note, and historical mentions of the old name and the rename;
  - the domain redirects.

  The PR lists the remaining categories.

- **On the new production address:**
  1. sign in with Google, email and a wallet;
  2. claim chips;
  3. play a full game against the new computer service;
  4. open `/privacy`, `/how-to-play` and `/fairness`;
  5. check the share card;
  6. check that the old addresses redirect.
