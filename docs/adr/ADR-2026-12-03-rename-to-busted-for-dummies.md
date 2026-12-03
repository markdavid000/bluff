# Renaming the game from Bluff to Busted

- **Status:** Approved
- **Technical version:** [ADR-2026-12-03-rename-to-busted.md](ADR-2026-12-03-rename-to-busted.md)

## What is the problem?

Another team built a similar game and also called it "Bluff". We want our game to have its own name before we record the demo video and submit it.

## What are we doing about it?

The game becomes **Busted**: what you shout when you catch someone lying. Everywhere people see the name changes:

- the website and its address (`busted-game.vercel.app`);
- the share picture;
- the GitHub page;
- the sign-in screens;
- every document.

The old address forwards to the new one.

Two things keep the word "bluff" on purpose:

- **The game move.** You still "call a bluff", and that's exactly how someone gets busted. When a bluff is caught, the game now shouts **"Busted!"**.
- **The game's contracts on the blockchain.** Changing their internal names would mean rebuilding the live game and risking everyone's tables, names and chips. The README explains this in one line.

## What changes for people?

Players see the new name everywhere. Everyone signs in once more, and their saved settings (sounds, night mode) go back to the defaults. The computer opponent moves to a new home under the new name; the owner re-enters its secret phrase there.

## What could go wrong?

A leftover "Bluff" somewhere. A final search of the whole project catches it, and the release is tested on the new address before the old one is retired. If the old and new computer services ran at the same time they would clash, so the old one is switched off first.
