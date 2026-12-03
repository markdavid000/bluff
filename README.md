# Busted

**A dice game of nerve where nobody can see your dice: not the other players, not the website, not even us.**

Busted is Liar's Dice played on Ethereum's Sepolia test network. Every player rolls dice in secret, players take turns guessing how many dice on the whole table show a number, and anyone who thinks a guess is a lie calls the bluff. Bluffing only works if your dice are truly hidden. On a normal public blockchain, anyone can read everything, so a fair Liar's Dice would be impossible.

Busted makes it possible with the [Zama Protocol](https://docs.zama.org/protocol): **fully homomorphic encryption (FHE)** on Ethereum. The dice, the chips, the bets, the pot and private-table invite codes are all **encrypted onchain**. The smart contracts work on them without ever decrypting them, and only the right player can read each value.

|                     |                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Play it**         | **https://busted-game.vercel.app**                                                                              |
| **Network**         | Ethereum Sepolia (chain id 11155111)                                                                            |
| **Confidentiality** | Zama FHEVM: encrypted types (`euint8`, `euint64`, `ebool`), access control lists, public decryption with proofs |
| **Chips**           | Zama's confidential USDT (`cUSDTMock`, an ERC-7984 confidential token)                                          |
| **Sign in**         | Google, email (no wallet needed, no gas fees), or your own wallet such as MetaMask                              |
| **Play alone**      | An always-on computer opponent that obeys the same confidentiality rules                                        |

> This project is not audited, endorsed or operated by Zama. It runs on a test network with practice chips that have no money value.

---

## Contents

1. [What is confidential, why, and how](#1-what-is-confidential-why-and-how)
2. [What is deliberately public](#2-what-is-deliberately-public)
3. [How a game flows, step by step](#3-how-a-game-flows-step-by-step)
4. [How the pieces fit together](#4-how-the-pieces-fit-together)
5. [Every tool and service we use](#5-every-tool-and-service-we-use)
6. [Deployed contracts](#6-deployed-contracts)
7. [Run it locally (port 3002)](#7-run-it-locally-port-3002)
8. [Tests and quality checks](#8-tests-and-quality-checks)
9. [Repository layout](#9-repository-layout)
10. [Known limits and trade-offs](#10-known-limits-and-trade-offs)
11. [Further reading](#11-further-reading)

---

## 1. What is confidential, why, and how

Everything below is stored onchain as a Zama **encrypted handle**. The contracts compute on these handles with FHE operations (`FHE.add`, `FHE.eq`, `FHE.select` and so on) without seeing the values. Who may decrypt a value is set by Zama's **access control list**: `FHE.allowThis` lets the contract itself use it, `FHE.allow(value, player)` lets one player read it, and `FHE.makePubliclyDecryptable` opens it to everyone when the rules say so.

**The owner who deployed the contracts is on no access list, and cannot read any of these values.** [`confidentiality.test.ts`](packages/contracts/test/unit/confidentiality.test.ts) and [`invites.test.ts`](packages/contracts/test/unit/invites.test.ts) prove it against the owner, other players and outsiders.

### At a glance

| Hidden value                                                     | Encrypted type   | Who can read it                                 | When it becomes public                        |
| ---------------------------------------------------------------- | ---------------- | ----------------------------------------------- | --------------------------------------------- |
| [Your dice](#11-your-dice)                                       | `euint8` per die | The `Bluff` contract and you                    | When someone calls a bluff, with a proof      |
| [Your chip balance](#12-your-chip-balance-confidential-usdt)     | `euint64`        | You                                             | Never. Only you hold access to it             |
| [Your buy-in payment](#13-your-buy-in-payment)                   | `euint64`        | The cashier contract and you                    | Never                                         |
| [Whether you paid in full](#13-your-buy-in-payment)              | `ebool`          | The cashier contract and you                    | During the payment check of a paid table only |
| [The pot](#14-the-pot)                                           | `euint64`        | The cashier contract only                       | Never                                         |
| [Your payout or refund](#15-payouts-and-refunds)                 | `euint64`        | You                                             | Never                                         |
| [A private table's invite code](#16-private-table-invite-codes)  | `euint64`        | The invites contract, the host, invited players | Never                                         |
| [An attempt to join with a code](#16-private-table-invite-codes) | `ebool`          | Everyone, but only as "right" or "wrong"        | Immediately, as true or false only            |

### 1.1 Your dice

**Why it must be confidential.** Liar's Dice is a game of hidden information. Your dice are the only thing you know that others don't, and every bid, bluff and call depends on that. If anyone could read your dice, they would know when you're lying and the game would be over. On an ordinary blockchain every value in contract storage is public. A determined player could read every die straight from the chain, even if the website hid them.

**Why the randomness must also be onchain and encrypted.** If a server rolled the dice, that server, and whoever runs it, would know every hand and could choose them. Busted has no game server: the contract rolls the dice itself, inside FHE, so the value is encrypted from the moment it exists.

**How it works:**

1. **Rolling.** When a round starts, the `Bluff` contract rolls each die as
   ```solidity
   euint8 die = FHE.asEuint8(FHE.rem(FHE.randEuint16(), BidRules.FACES));
   ```
   That is a random encrypted number from Zama's FHEVM, reduced to 0–5 (shown as faces 1–6). No player, server or owner chooses it or sees it.
2. **Access.** Each die is stored with exactly two readers:
   ```solidity
   seat.currentDice.push(FHE.allow(FHE.allowThis(die), seat.player));
   ```
   the contract itself, so it can reveal it later, and the player who owns it.
3. **Seeing your own dice.** In the browser, the [Zama SDK](https://docs.zama.org/protocol) (`@zama-fhe/react-sdk`) asks you once to sign a **decryption permit**: an EIP-712 signature covering the chip token, `Bluff` and `BluffInvites`. With it, the browser requests your dice from Zama's relayer and key management network, which re-encrypts them for you alone. Nobody else's permit can open them. See [`use-permit.ts`](apps/web/src/hooks/use-permit.ts) and [`use-own-dice.ts`](apps/web/src/features/table/hooks/use-own-dice.ts).
4. **Calling a bluff.** `callBluff` marks every die in play as publicly decryptable (`FHE.makePubliclyDecryptable`). Anyone can then fetch the clear values from Zama's decryption network, together with a signed proof.
5. **Settling with a proof.** `settleReveal(id, clearValues, proof)` only accepts the values with Zama's signature (`FHE.checkSignatures`). Nobody can pass off made-up dice as the result. The contract counts the bid face plus the wild ones, and takes a die from whoever was wrong.

The computer opponent follows the same path: it decrypts only its own dice through the same relayer ([`apps/bot/src/own-dice.ts`](apps/bot/src/own-dice.ts)). When it was tested asking for another player's die, the relayer refused.

### 1.2 Your chip balance (confidential USDT)

**Why it must be confidential.** In a betting game your stack is strategy. If everyone can see you have only 10 chips left, they know you can't afford a big table, and they know how desperate you are. On a public chain every token balance and every transfer amount is visible to anyone with a block explorer.

**How it works.** Chips are Zama's **confidential USDT**, `cUSDTMock` on Sepolia ([`0x4E7B…4491`](https://sepolia.etherscan.io/address/0x4E7B06D78965594eB5EF5414c357ca21E1554491)). It's an **ERC-7984 confidential token** (OpenZeppelin's confidential contracts on Zama's FHEVM), with 6 decimals. Balances and transfer amounts are `euint64` values that only their owner can decrypt. It wraps a public-mint test token, `USDTMock` ([`0xa7dA…e9b0`](https://sepolia.etherscan.io/address/0xa7dA08FafDC9097Cc0E7D4f113A61e31d7e8e9b0)), one to one.

- **Getting chips.** `ChipFaucet.claim` gives 100 practice chips every 24 hours: it mints the public mock USDT and **wraps** it into confidential cUSDT straight to your address. From then on, your balance is encrypted.
- **Seeing your balance.** The header shows it after your browser decrypts it with your permit ([`use-chip-balance.ts`](apps/web/src/hooks/use-chip-balance.ts)).
- **Cashing out.** Cashing out unwraps cUSDT back into public mock USDT ([`use-cash-out.ts`](apps/web/src/features/chips/hooks/use-cash-out.ts)). Unwrapping into a public token necessarily makes that one amount public, so the unwrap can be finalised. This is how confidential tokens leave confidentiality.

### 1.3 Your buy-in payment

**Why it must be confidential.** A paid table has a buy-in. If payments were public, everyone could see who paid and how much, and from that work out each player's remaining balance.

**How it works:**

1. **Encrypted in your browser.** Your browser encrypts the buy-in amount with the Zama SDK (`useEncrypt`) before it leaves your device ([`use-take-seat.ts`](apps/web/src/hooks/use-take-seat.ts)).
2. **Pay and join in one move.** The encrypted amount travels with `confidentialTransferAndCall` on the chip token, which calls `BluffCashier.onConfidentialTransferReceived`.
3. **Checking the amount without reading it.** The cashier compares the encrypted amount with the buy-in, and keeps either the amount or zero, all without decrypting:
   ```solidity
   paidInFull = FHE.allow(FHE.allowThis(FHE.eq(amount, buyIn)), player);
   euint64 paid = FHE.select(paidInFull, amount, FHE.asEuint64(0));
   ```
4. **Who can read it.** Both `paid` and `paidInFull` are readable only by the cashier contract and you. The cashier tells the token whether you paid in full, so a wrong amount is refunded automatically.
5. **The payment check.** When the host starts a paid table, each seat's **paid-in-full flag** (`ebool`, not the amount) is made publicly decryptable, so anyone can confirm every seat is paid. `Bluff.confirmSeats` accepts that answer only with Zama's proof (`FHE.checkSignatures`). Unpaid seats are removed and the table reopens.

### 1.4 The pot

**Why it must be confidential.** The pot is the sum of everyone's payments. A public pot, together with knowing who sat down, would leak information about the payments.

**How it works.** The cashier adds each payment to the table's pot with `FHE.add`, and subtracts refunds with `FHE.sub`. The pot is stored with `FHE.allowThis` only: **no player and no owner can read it**, only the cashier contract can compute with it.

### 1.5 Payouts and refunds

**Why it must be confidential.** Winnings and refunds are chip transfers. Public amounts would reveal stacks, just as public balances would.

**How it works.** At the end of a game the cashier splits the encrypted pot among the winners with FHE division and remainder (`FHE.div`, `FHE.rem`), adding the remainder to the first winner's share. It sends each share as a confidential transfer that only its recipient can read. A refund (leaving before a game, or a cancelled table) sends back exactly what that player paid, still encrypted.

### 1.6 Private-table invite codes

**Why it must be confidential.** A private table is for friends only. A plain password stored onchain, or sent in a transaction, can be read by anyone from the chain's public data. A stranger could then copy it and walk in.

**How it works:**

1. **Making the code.** When a private table is created, `BluffInvites.newCode` makes its code inside FHE with `FHE.randEuint64()`, and gives read access only to the contract and the host. The host's browser decrypts it to build the invite link.
2. **Guessing it.** A friend's browser encrypts the code from the link and sends it to `tryCode`. The contract compares the two encrypted values with `FHE.eq` and publishes **only the true-or-false answer**, never the code or the guess.
3. **Confirming.** `confirmCode` accepts that answer only with Zama's proof. If it's true, the player is invited and gets read access to the code, so they can invite others in turn.
4. **No guessing marathons.** Each player gets at most 3 tries per table.

---

## 2. What is deliberately public

Confidentiality is used where secrecy is the point of the game. Everything else stays public, so anyone can check that the game was played fairly:

- **Your wallet address, nickname and face.** They're how players recognise each other at the table.
- **Tables, seats, ready marks, the host and the buy-in amount.** Players need them to choose a table.
- **Every bid and every call.** In Liar's Dice the bids are spoken out loud; hiding them would make the game unplayable.
- **The dice after a bluff is called.** They're revealed with Zama's signed proof, so everyone can see the result was computed from the dice that were actually rolled.
- **Round results, who lost a die, and who won.** These come with events, so anyone can follow or watch a game.

The table ids are random, but they aren't secret. The invite code is what keeps a private table private.

---

## 3. How a game flows, step by step

1. **Sign in.** Use Google or email (through Privy), or your own wallet. Google and email players get a wallet made for them, and their moves are **sponsored**: they pay no gas.
2. **Get chips.** The first visit asks for a nickname and a face, and claims 100 practice chips (encrypted from the start).
3. **Find a game.**
   - **Quick play** seats you at the next table with a free seat.
   - **Play the computer** creates a table and seats a computer opponent.
   - **Create a table** lets you make your own, free or paid, public or private.
4. **Get ready.** Each player marks themselves ready, and the host starts the game. A paid table first runs the payment check (section 1.3).
5. **The roll.** The contract rolls everyone's dice in secret. Each browser shows only its own player's dice.
6. **Bidding.** On your turn, you raise the bid or call the last one a bluff. You have 60 seconds per turn, and each game has a 15-minute clock.
7. **The reveal.** A call makes every die public with a proof. The contract settles the round, the loser drops a die, and new dice are rolled.
8. **The end.** The last player with dice wins the pot, paid out confidentially. If the 15-minute game clock runs out, the round in play is the last one: the player with the most dice wins, and tied players share the pot.

**Keeping a table moving.** Anyone may send the "keep it moving" calls: settling a reveal, confirming seats, or claiming a timeout from an idle player. Every open browser at the table sends them automatically, and so does the computer service. A game never depends on one person staying online.

The full rules for players are in [`docs/how-to-play.md`](docs/how-to-play.md), and in the game at [`/how-to-play`](https://busted-game.vercel.app/how-to-play). The [`/fairness`](https://busted-game.vercel.app/fairness) page explains the confidentiality in plain language, with links to verify it.

---

## 4. How the pieces fit together

```
 Player's browser (Next.js app)                           Ethereum Sepolia
┌─────────────────────────────────────────────┐        ┌────────────────────────────────┐
│ Sign-in: Privy (Google / email / wallet)    │        │ Bluff         game rules, dice │
│ Reads:   wagmi + viem + TanStack Query  ────┼──────► │ BluffCashier  buy-ins, pot,    │
│ Writes:  sponsored moves (Privy, EIP-7702) ─┼──────► │               payouts          │
│ Zama SDK in the browser:                    │        │ BluffInvites  invite codes     │
│   • encrypt buy-ins and invite guesses      │        │ ChipFaucet    chips, nicknames │
│   • decrypt own dice and balance (permit)   │        │ cUSDTMock     confidential     │
│   • fetch public reveals with proofs        │        │               chips (ERC-7984) │
└───────────────┬─────────────────────────────┘        └──────────────┬─────────────────┘
                │                                                     │ encrypted handles
                │  user decryption, public decryption                 ▼
                │                                       ┌──────────────────────────────┐
                └──────────────────────────────────────►│ Zama relayer + key management│
                                                        │ (threshold decryption, proofs)│
                                                        └──────────────────────────────┘
 Computer opponent (Node, on Fly.io)
 ┌───────────────────────────────────────────────────┐
 │ POST /seat ─ seats one of its 20 computer wallets │
 │ watches the table, decrypts only its own dice,    │
 │ bids with real odds, settles reveals on time      │
 └───────────────────────────────────────────────────┘
```

- **No game server.** Every rule is enforced by the contracts. The website only shows the chain and sends moves.
- **Live updates.** The browser listens for contract events and updates the screen at once. A slow background poll is a safety net.
- **Shared rules.** Bid rules, odds and table logic live in one package ([`packages/game`](packages/game)), used by both the website and the computer, so the two can't disagree.

More detail: [`docs/architecture.md`](docs/architecture.md).

---

## 5. Every tool and service we use

### Confidentiality (Zama)

| Tool                                                                                                          | Version | Used for                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@fhevm/solidity`](https://docs.zama.org/protocol)                                                           | 0.11.1  | Encrypted types and FHE operations in the contracts: `euint8`, `euint64`, `ebool`, `randEuint16`, `randEuint64`, `eq`, `select`, `add`, `sub`, `div`, `rem`, access control, `makePubliclyDecryptable`, `checkSignatures` |
| [`@openzeppelin/confidential-contracts`](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts) | 0.5.3   | The ERC-7984 confidential token interface for the chips                                                                                                                                                                   |
| Zama `cUSDTMock` on Sepolia                                                                                   | —       | The confidential USDT used as chips                                                                                                                                                                                       |
| [`@zama-fhe/sdk`](https://docs.zama.org/protocol) and `@zama-fhe/react-sdk`                                   | 3.7.2   | In the browser and the computer service: encrypting inputs, decryption permits, user and public decryption                                                                                                                |
| `@zama-fhe/relayer-sdk`                                                                                       | 0.4.1   | Live Sepolia tests of the contracts                                                                                                                                                                                       |
| `@fhevm/hardhat-plugin` and `@fhevm/mock-utils`                                                               | 0.4.2   | Running every contract test against Zama's FHEVM mock, including its per-transaction cost limits                                                                                                                          |
| Zama relayer and key management service                                                                       | —       | Decrypting for the right person only, and signing public reveals                                                                                                                                                          |

### Smart contracts

| Tool                                             | Version | Used for                                                |
| ------------------------------------------------ | ------- | ------------------------------------------------------- |
| Solidity                                         | 0.8.27  | The four contracts, with storage in ERC-7201 namespaces |
| [Hardhat](https://hardhat.org)                   | 2.29.1  | Compiling, testing, deploying and upgrading             |
| OpenZeppelin Contracts and Contracts Upgradeable | 5.7.0   | UUPS proxies, `Ownable2Step`, pausing                   |
| OpenZeppelin Hardhat Upgrades                    | 3.9.1   | Safe upgrades with storage-layout checks                |
| Etherscan                                        | —       | Every proxy and implementation is source-verified       |
| Slither, solhint                                 | —       | Static analysis and Solidity lint in CI                 |

### Web app

| Tool                                                                  | Version                   | Used for                                                                                                                              |
| --------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [Next.js](https://nextjs.org) (App Router, Turbopack)                 | 16.4                      | The website, with route protection on the server                                                                                      |
| React, with the React Compiler                                        | 19.3                      | The interface                                                                                                                         |
| TypeScript (strict)                                                   | 5.9                       | Every package                                                                                                                         |
| [Privy](https://privy.io) (`@privy-io/react-auth`, `@privy-io/wagmi`) | 3.52 / 4.0                | Sign-in with Google, email or an own wallet; embedded wallets; **sponsored moves** (EIP-7702), so Google and email players pay no gas |
| Google OAuth                                                          | —                         | "Sign in with Google", through our own Google Cloud OAuth client connected to Privy                                                   |
| wagmi and viem                                                        | 3.7 / 2.57                | Reading the contracts, sending moves, watching events                                                                                 |
| TanStack Query                                                        | 5.107                     | One shared cache for everything read from the chain                                                                                   |
| three.js, React Three Fiber, drei, cannon-es                          | 0.187 / 9.8 / 10.7 / 0.20 | The 3D board, with dice shaken in a cup and rolled with physics                                                                       |
| Motion                                                                | 14.12                     | Animations, with a "calm motion" setting                                                                                              |
| Tailwind CSS, shadcn/ui, Radix                                        | 4 / — / 1.8               | Styling and accessible components                                                                                                     |
| Sonner                                                                | 2.0                       | Toast messages                                                                                                                        |
| jose                                                                  | 6.2                       | Verifying Privy's sign-in tokens and signing the session cookie                                                                       |

### Computer opponent

| Tool                                        | Used for                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| Node.js 24 service ([`apps/bot`](apps/bot)) | `POST /seat` and `GET /health`; 20 computer wallets from one secret phrase     |
| `@zama-fhe/sdk`, viem                       | Decrypting only its own dice, sending moves                                    |
| [Fly.io](https://fly.io)                    | One always-on machine (`busted-computer.fly.dev`), so it never sleeps mid-game |

### Hosting and infrastructure

| Service                            | Used for                                                                                                                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Vercel](https://vercel.com)       | Hosting the website: `main` is production (https://busted-game.vercel.app); `staging` is a protected test site (https://busted-game-staging.vercel.app); every pull request gets a preview |
| [Alchemy](https://www.alchemy.com) | Sepolia RPC for the website and the computer                                                                                                                                               |
| Zama relayer                       | Encrypted inputs and decryption on Sepolia                                                                                                                                                 |
| GitHub Actions                     | CI on every pull request: format, comments, plain-language copy, lint, typecheck, tests, contract coverage, Slither, upgrade safety, production build, smoke test, gitleaks secret scan    |
| Dependabot                         | Weekly dependency updates                                                                                                                                                                  |

### Developer tooling

pnpm workspaces · Vitest and Testing Library · Prettier (Solidity included) · ESLint with architecture boundaries · knip (unused code) · Lefthook and commitlint (Git hooks) · gitleaks.

---

## 6. Deployed contracts

All four are UUPS proxies on Sepolia, with source verified on Etherscan. Addresses also live in [`packages/contracts/deployments/sepolia.json`](packages/contracts/deployments/sepolia.json), which the website reads. The contracts keep their original internal name, `Bluff`, from before the product was renamed Busted on 2026-12-03, because renaming deployed contracts would mean upgrading them and moving their stored data.

| Contract           | What it holds                                                 | Proxy                                                                                                                                | Version |
| ------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `Bluff`            | Tables, seats, encrypted dice, bids, calls, reveals, timeouts | [`0x46B6D765E3F12cB72F6d50f86ea57C436D4AE23e`](https://sepolia.etherscan.io/address/0x46B6D765E3F12cB72F6d50f86ea57C436D4AE23e#code) | 1.5.0   |
| `BluffCashier`     | Encrypted buy-ins, pots, refunds and payouts                  | [`0x4837497FEf56758e1bE765062a1504303bDC5EEe`](https://sepolia.etherscan.io/address/0x4837497FEf56758e1bE765062a1504303bDC5EEe#code) | 1.1.0   |
| `BluffInvites`     | Encrypted invite codes for private tables                     | [`0x5bACDa7BACa6f67754122F49b59B404471C3F140`](https://sepolia.etherscan.io/address/0x5bACDa7BACa6f67754122F49b59B404471C3F140#code) | 1.0.0   |
| `ChipFaucet`       | Daily practice chips, nicknames, faces                        | [`0xfdB752Cc6cCaDc15fD858E8d8011B1dd75f2A2DC`](https://sepolia.etherscan.io/address/0xfdB752Cc6cCaDc15fD858E8d8011B1dd75f2A2DC#code) | 1.2.0   |
| `cUSDTMock` (Zama) | Confidential USDT, the chips                                  | [`0x4E7B06D78965594eB5EF5414c357ca21E1554491`](https://sepolia.etherscan.io/address/0x4E7B06D78965594eB5EF5414c357ca21E1554491)      | —       |
| `USDTMock` (Zama)  | The public test USDT it wraps                                 | [`0xa7dA08FafDC9097Cc0E7D4f113A61e31d7e8e9b0`](https://sepolia.etherscan.io/address/0xa7dA08FafDC9097Cc0E7D4f113A61e31d7e8e9b0)      | —       |

Every function, event, error and encrypted value is listed in [`docs/contracts.md`](docs/contracts.md).

---

## 7. Run it locally (port 3002)

You can play the live game at **https://busted-game.vercel.app** without installing anything. To run it on your own machine:

### 7.1 What you need

| Tool              | Version                                  | How to get it                                                                                                                                                             |
| ----------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js           | 24 (see [`.nvmrc`](.nvmrc))              | [nodejs.org](https://nodejs.org) or `nvm install 24`. pnpm runs every script on Node 24 through `devEngines`, whatever Node your shell has.                               |
| pnpm              | pinned in [`package.json`](package.json) | `corepack enable` (ships with Node). Don't use npm or yarn.                                                                                                               |
| Git               | 2.40 or newer                            |                                                                                                                                                                           |
| A Sepolia RPC URL | —                                        | A free key from [Alchemy](https://www.alchemy.com) or [Infura](https://www.infura.io). The public `https://ethereum-sepolia-rpc.publicnode.com` works too, but is slower. |

### 7.2 Install and build the contract types

```bash
git clone https://github.com/markdavid000/busted.git
cd busted
pnpm install     # installs every package and the Git hooks
pnpm compile     # compiles the contracts and generates the ABIs the website imports
```

`pnpm compile` must run before the website starts: the website imports the generated contract ABIs.

### 7.3 Configure the website

```bash
cp apps/web/.env.example apps/web/.env.local
```

Fill in `apps/web/.env.local`:

| Variable                      | Value                                                                                                            | Secret?                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_PRIVY_APP_ID`    | `cmwbbcuel00aj0hk11kbgxv94` (Busted's Privy app, which allows `http://localhost:3002`), or your own Privy app id | No, it's public                                                                               |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | Your Sepolia RPC URL (see 7.1)                                                                                   | No: it's sent to the browser. Limit the key to your domains in your RPC provider's dashboard. |
| `NEXT_PUBLIC_BOT_URL`         | `https://busted-computer.fly.dev` (the hosted computer opponent, which allows `http://localhost:3002`)           | No                                                                                            |
| `SESSION_SECRET`              | 32 or more random characters, e.g. the output of `openssl rand -base64 48`                                       | **Yes.** Never commit it.                                                                     |

The website refuses to start if any of the four is missing, and names the one it needs.

### 7.4 Start it on port 3002

```bash
pnpm dev --port 3002
```

Open **http://localhost:3002**.

**Why port 3002 exactly.** Sign-in and the computer opponent only accept requests from addresses on their allowed lists:

- Privy's allowed origins;
- the computer service's `ALLOWED_ORIGINS`;
- the RPC key's allowed domains.

For local development, the address on every one of those lists is `http://localhost:3002`. On another port, sign-in buttons do nothing and "Play the computer" can't reach the computer.

### 7.5 Play

1. **Sign in.** Email is quickest. Google sign-in also works.
2. **Pick a nickname and a face.** You receive 100 practice chips.
3. **Play the computer**, or open a second browser profile with another account and use **Quick play** to play yourself.

Email and Google players pay no gas. If you sign in with your own wallet, it needs a little Sepolia ETH, from any Sepolia faucet.

### 7.6 Optional: run the computer opponent yourself

The hosted computer service is enough. To run your own copy:

```bash
cp apps/bot/.env.example apps/bot/.env.local
```

| Variable          | Value                                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOT_MNEMONIC`    | A **new** secret phrase that you create, funded with a little Sepolia ETH on its first account (the bank). **Never** reuse Busted's production phrase: two copies would play the same wallets. |
| `SEPOLIA_RPC_URL` | A Sepolia RPC URL **without** a domain restriction, since the service is a server, not a browser                                                                                               |
| `ALLOWED_ORIGINS` | `http://localhost:3002`                                                                                                                                                                        |
| `PORT`            | `8787`                                                                                                                                                                                         |
| `BOT_MAX_PLAYERS` | Leave empty for 20                                                                                                                                                                             |

```bash
pnpm compile
pnpm --filter @busted/bot build
cd apps/bot && node --env-file=.env.local dist/main.js
```

Then set `NEXT_PUBLIC_BOT_URL=http://localhost:8787` in `apps/web/.env.local`, and restart `pnpm dev --port 3002`.

Computer opponents from your own phrase have different addresses from the list in [`apps/web/src/config/computer-players.ts`](apps/web/src/config/computer-players.ts). They play normally, but without the "Computer" badge.

### 7.7 Optional: a production build

```bash
pnpm build
pnpm --filter @busted/web start --port 3002
```

### 7.8 Optional: deploy your own contracts

Not needed to play: the website uses the contracts already on Sepolia. To deploy your own copies:

```bash
cd packages/contracts
npx hardhat vars set MNEMONIC          # a deployer phrase with Sepolia ETH
npx hardhat vars set SEPOLIA_RPC_URL
npx hardhat vars set ETHERSCAN_API_KEY # optional, for source verification
pnpm deploy:sepolia
```

Deploying overwrites `packages/contracts/deployments/sepolia.json`, so the website then uses your contracts.

---

## 8. Tests and quality checks

```bash
pnpm test        # the web app (Vitest), the computer (Vitest), the rules (Vitest), the contracts (Hardhat + FHEVM mock)
pnpm preflight   # every gate below, plus the production build and a smoke test
```

The contract tests need no keys and no network: they run against Zama's FHEVM mock. Highlights:

| Test file                                                                                                                                                | Proves                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`confidentiality.test.ts`](packages/contracts/test/unit/confidentiality.test.ts)                                                                        | Each die is readable only by its owner until a bluff is called, and only then by everyone; the contract owner can never read dice; a payment is readable only by its payer, and the paid-in-full flags only during the check |
| [`invites.test.ts`](packages/contracts/test/unit/invites.test.ts)                                                                                        | Invite codes stay secret; only right-or-wrong answers are public; at most 3 tries                                                                                                                                            |
| [`reveal.test.ts`](packages/contracts/test/unit/reveal.test.ts)                                                                                          | Dice become public only after a call; a forged reveal is rejected; ones count as wild                                                                                                                                        |
| [`payouts.test.ts`](packages/contracts/test/unit/payouts.test.ts), [`seat-verification.test.ts`](packages/contracts/test/unit/seat-verification.test.ts) | Encrypted pots split correctly, and the payment check removes unpaid seats                                                                                                                                                   |
| [`limits.test.ts`](packages/contracts/test/unit/limits.test.ts)                                                                                          | Every action stays within Zama's per-transaction FHE cost limits, and `Bluff` stays under the contract size limit                                                                                                            |
| [`invariants.test.ts`](packages/contracts/test/unit/invariants.test.ts)                                                                                  | Seeded random games never break the rules or lose chips                                                                                                                                                                      |

Live end-to-end games on Sepolia: `pnpm --filter @busted/contracts test:sepolia`. It needs a funded deployer phrase.

**Every pull request is checked in CI:**

- formatting, the no-comments rule, and a plain-language check on everything players read;
- lint with architecture boundaries, and typecheck;
- every test, with contract coverage of at least 95% of lines and 90% of branches;
- Slither static analysis;
- an upgrade-safety check of the storage layout against the deployed contracts;
- the production build and a smoke test of every public page and security header;
- a gitleaks secret scan.

---

## 9. Repository layout

| Path                                       | Package             | What it is                                                               |
| ------------------------------------------ | ------------------- | ------------------------------------------------------------------------ |
| [`apps/web`](apps/web)                     | `@busted/web`       | The game players use (Next.js)                                           |
| [`apps/bot`](apps/bot)                     | `@busted/bot`       | The computer opponent service (Node, on Fly.io)                          |
| [`packages/contracts`](packages/contracts) | `@busted/contracts` | The Solidity contracts, tests, deploy and upgrade tasks                  |
| [`packages/game`](packages/game)           | `@busted/game`      | Game rules shared by the website and the computer                        |
| [`docs`](docs)                             | —                   | Architecture, contract reference, decisions (ADRs), plans, release notes |

```
apps/web/src/
├── app/            routes: the landing page, (learn) how-to-play / fairness / privacy,
│                   (auth) sign-in, (game) lobby, tables, history
├── features/       one folder per player area: account, chips, lobby, table, fairness, rules, privacy
├── components/     shared UI and the design system
├── hooks/          shared hooks: moves, permits, chip balance, taking a seat
└── lib/, config/   pure helpers, chain and contract settings

packages/contracts/contracts/
├── Bluff.sol         the game: encrypted dice, bids, reveals, timeouts, endings
├── BluffCashier.sol  encrypted buy-ins, pots, refunds, payouts
├── BluffInvites.sol  encrypted invite codes
├── ChipFaucet.sol    practice chips, nicknames, faces
└── libraries/        pure rule logic: bids, tables, nicknames
```

---

## 10. Known limits and trade-offs

- **A test network, practice chips.** Busted runs on Sepolia with mock USDT. Nothing has money value.
- **The payment check reveals one bit per paid seat.** When a paid table starts, anyone can see whether each seat paid in full (not the amount), so unpaid seats can be removed fairly.
- **Cashing out makes that one amount public.** Unwrapping into the public token finalises the amount in the clear; balances and play stay confidential.
- **Upgradeable contracts.** The owner can upgrade the contracts, and an upgrade could change any rule. The owner can't read any encrypted value with the contracts as deployed. Before any real value is involved, ownership would move to a multisig or timelock.
- **Google's sign-in screen mentions privy.io.** Privy completes the Google sign-in for us, and Google names the site it returns to. Showing Busted's own name there would need Google's brand verification, which isn't possible with a shared sign-in domain.

More trade-offs and the reasons behind them: [`docs/contracts.md`](docs/contracts.md#accepted-trade-offs).

---

## 11. Further reading

| Document                                                         | For                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [`docs/how-to-play.md`](docs/how-to-play.md)                     | The rules, for players                                                                  |
| [`docs/contracts.md`](docs/contracts.md)                         | Contract reference: functions, events, errors, encrypted values, owner powers, upgrades |
| [`docs/architecture.md`](docs/architecture.md)                   | Packages, layers, data flow and deployment                                              |
| [`docs/adr/`](docs/adr/)                                         | Architectural decisions, each with a plain-English version                              |
| [`docs/engineering-standards.md`](docs/engineering-standards.md) | The coding bar, including the FHE rules every contract change follows                   |
| [`docs/deploy-checklist.md`](docs/deploy-checklist.md)           | Everything set outside the code before a release                                        |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                             | Branches, commits, pull requests, scripts                                               |
| [`SECURITY.md`](SECURITY.md)                                     | Reporting vulnerabilities                                                               |
| [`AGENTS.md`](AGENTS.md)                                         | Rules for AI coding agents working in this repository                                   |
