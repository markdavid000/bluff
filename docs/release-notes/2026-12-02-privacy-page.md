---
date: 2026-12-02
branch: feat/privacy-page
base: dev
scenario-impact: needs_automation
---

# A Privacy page, so Google sign-in can open to everyone

Busted now has a plain-language Privacy page at `/privacy`. It explains:

- how signing in works;
- what everyone can see in the public game record, and that dice and chip balances stay hidden;
- what stays on your device, and the single sign-in cookie;
- the services Busted relies on, what we never do, and how to get in touch.

Google won't publish the sign-in screen without a privacy policy link, so this unblocks Google sign-in for players and judges ([ADR](../adr/ADR-2026-12-02-privacy-page.md)).

## Changes

- **The page:**
  - A new `features/privacy` feature: `PrivacyPage`, with every word in `copy.ts`.
  - A new route, `app/(learn)/privacy/page.tsx`, with its own share tags.
- **Links:**
  - A quiet "Privacy" link under the How to play and Why it's fair tiles, on the landing page and in the lobby.
  - A "How we use your data" link on the sign-in panel.
- **Sitemap and smoke test:** both now include `/privacy`.
- **Docs:**
  - `docs/architecture.md` lists the `privacy` feature.
  - `docs/deploy-checklist.md` says what Google's Branding page needs before publishing.

## Removed

- Nothing.

## Verification

- **Vitest:** red first:
  - the page's section order, the hidden-dice line and the email link;
  - the Privacy link in `LearnLinks`;
  - the sign-in panel link;
  - the sitemap entry;
  - `/privacy` staying open in the route guard.
- **After this reaches `main`:** set Google's privacy policy link to `https://bluffdice.vercel.app/privacy`, publish, and sign in with a Google account that isn't a test user. That check is manual, hence `needs_automation`.
