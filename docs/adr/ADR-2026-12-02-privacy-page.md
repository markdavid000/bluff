# ADR-2026-12-02: A privacy page so Google sign-in can go public

- **Status:** Approved
- **Approved by:** the maintainer, 2026-12-02
- **Companion:** [ADR-2026-12-02-privacy-page-for-dummies.md](ADR-2026-12-02-privacy-page-for-dummies.md)

## Context

Google sign-in uses the maintainer's own OAuth client (Google Cloud project `bluff-514401`) through Privy. Its consent screen is in **Testing**, so only listed test users can sign in with Google. Judges and players must be able to, so it has to be published.

On 2026-12-02 the Branding page was completed except one field: the app name is "Bluff", the home page is `https://bluffdice.vercel.app`, and the authorised domains are `privy.io` and `bluffdice.vercel.app`. **Publish app** stays disabled because the **privacy policy link** is empty. Google requires a public privacy policy, on an authorised domain, before an External app can be published.

Busted has no privacy page. What the app actually handles, from the code:

- **Privy:** sign-in by Google, email or an own wallet. Privy holds the email address and the embedded wallet keys.
- **The `busted-session` cookie** (`app/api/session/route.ts`): a signed token holding the Privy user id, used only to guard the game pages.
- **Browser storage** on the player's device: settings and theme (`lib/settings-store.ts`, `lib/theme.ts`), remembered games and computer tables (`features/table/lib`), and unfinished cash outs (`features/chips/lib/pending-cash-outs.ts`).
- **Sepolia, which is public:** wallet addresses, nicknames, avatars, table seats, bids and game results. Dice stay encrypted; only their owner can read them until a reveal.
- **Services that see requests:**
  - Vercel hosts the site;
  - Alchemy (the RPC) and the Zama relayer read and decrypt;
  - Fly.io hosts the computer service, whose logs hold only public table numbers and computer addresses.
- **None:** analytics, ads, tracking cookies or data sales.

## Options considered

### Option A: a `/privacy` page in the app

One short page in the existing `(learn)` route group, next to How to play and Why it's fair, in plain language. It sits on the authorised domain, so Google accepts it.

### Option B: a policy hosted elsewhere

For example, a Markdown file in the GitHub repository, with `github.com` added as an authorised domain. It's faster, but it shows an unrelated domain on Google's consent screen and isn't part of the product's look.

### Option C: stay in Testing

Add judges one by one as test users (100 at most). Judges aren't known in advance, so Google sign-in would fail for most of them.

## Decision

**Option A.** We add `/privacy`, a static page in the `(learn)` group:

- **Route:** `app/(learn)/privacy/page.tsx`, with `pageMetadata({ title: "Privacy", path: "/privacy" })`.
- **Feature:** a new `features/privacy` with `components/privacy-page.tsx`, `copy.ts` and `index.ts`. It's static text, so there are no hooks.
- **Sections, in plain language** (wording in `copy.ts`, checked by `pnpm copy:check`):
  1. what Busted is (a game on a test network, with practice chips of no money value);
  2. signing in (Privy; Google or email; what Busted receives);
  3. what's public on the chain, including that hidden dice stay hidden;
  4. what's kept on your device, and how to clear it;
  5. the one sign-in cookie;
  6. the services involved (Privy, Google, Vercel, Alchemy, Zama, Fly.io);
  7. what we don't do (no ads, analytics or selling data);
  8. how to get in touch (the project's support email, the same one on Google's consent screen).
- **Links:** `/privacy` is added to `sitemap.ts`, to the open routes in `scripts/smoke.sh`, and as a small text link on the sign-in screen and the landing footer.
- **After it ships to `main`:** the maintainer sets the Google consent screen's privacy policy link to `https://bluffdice.vercel.app/privacy` and publishes the app. Only basic scopes are used (email, profile, openid), so no Google review is needed. No logo is uploaded, since a logo would require verification.

## Diagram

```
Google consent screen ── privacy policy link ──► https://bluffdice.vercel.app/privacy
                                                     │
apps/web: app/(learn)/privacy/page.tsx ──► features/privacy/components/privacy-page.tsx
                                                     └── features/privacy/copy.ts
links: sign-in screen · landing footer · sitemap.ts · smoke.sh
```

## Consequences

- **Gains:**
  - Google sign-in can be published for everyone.
  - Players can see in plain words what's public and what isn't, which matches the game's confidentiality story.
- **Costs:**
  - One more page to keep true. Any later change to what the app stores, or to the services it uses, must update `features/privacy/copy.ts` in the same pull request.
  - It's a plain-language summary, not reviewed legal text.
- **Removed or migrated:** nothing.
- **Packages:** none.

## Verification

- **Vitest:** the page renders every section heading from `copy.ts`. The sign-in screen and the landing footer link to `/privacy`. `sitemap.ts` lists it.
- **`smoke.sh`:** `/privacy` returns 200 on the production build.
- **`pnpm preflight`:** passes.
- **Manual:**
  1. Open `/privacy` on staging, in light and dark mode and at phone width.
  2. After the move to `main`, the maintainer sets the link and publishes.
  3. A Google account that isn't a test user signs in on production.
