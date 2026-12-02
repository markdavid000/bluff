---
date: 2026-12-01
branch: chore/post-merge-cleanup
base: dev
scenario-impact: none
---

# Calm motion stops menus sliding, and small fixes from the PR audit

With calm motion on, or the device set to reduce motion, the settings and music menus now only fade, wherever they open. Before, they still slid a few pixels. The rest closes gaps found while checking every merged pull request against its description.

## Changes

- **Menus under calm motion** (the shared `DropdownMenuContent`): the single `calm:slide-in-from-top-0` never took effect, because the `data-[side=…]` slide rules beat it in the CSS. It is replaced by one calm rule per side, `calm:data-[side=bottom|top|left|right]:slide-in-from-…-0`, which carry the same weight and come later, so they win.
- **Smoke test:** `apps/web/scripts/smoke.sh` now checks the `Permissions-Policy` header too, so all six headers in `src/config/security-headers.ts` are covered (#63 checked five).
- **Dependabot:** removed the ignore rule for `hardhat-deploy`, which left the repository in #22.
- **Docs:**
  - `README.md` and `docs/architecture.md` list `apps/bot` and `packages/game`; the architecture now says four packages, not two.
  - The web app plan moves avatar uploads (PR 9) to "After submission", as the maintainer decided on 2026-12-01, and names Fly.io instead of Railway for the computer player.

## Removed

- The `calm:slide-in-from-top-0` class on `DropdownMenuContent`.
- The `hardhat-deploy` entry in `.github/dependabot.yml`.
- PR 9 from the web app plan's build order, its target date and its Pinata setup step.

## Verification

- **Vitest:** red first: the new `ScreenControls` test failed because the menu lacked the per-side calm classes, and passes with them.
- **Compiled CSS** from the dev server: each `calm:data-[side=…]` rule now has the same weight as the matching slide rule and comes after it.
