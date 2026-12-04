# A privacy page, so anyone can sign in with Google

- **Status:** Approved
- **Technical version:** [ADR-2026-12-02-privacy-page.md](ADR-2026-12-02-privacy-page.md)

## What is the problem?

Right now only the owner's own Google account can use "Sign in with Google" on Busted, because Google keeps new apps in a test mode. Google won't open sign-in to everyone until the app links to a privacy policy, and Busted doesn't have one.

## What are we doing about it?

We'll add a short **Privacy** page to the Busted site, written in everyday words. It explains:

- how signing in works;
- what is public on the blockchain (names, seats, bids, results), and that your hidden dice stay hidden;
- what is saved only on your own device, like your settings;
- the single cookie that keeps you signed in;
- which outside services Busted relies on;
- that there are no ads, no tracking and no selling of data;
- how to get in touch.

The page will be linked from the sign-in screen and the bottom of the home page. Once it's live, the owner adds its link in Google's settings and switches sign-in from "testing" to "public".

## What changes for people?

Anyone, including the hackathon judges, can sign in with Google. Players can read, in one place, exactly what Busted knows about them. It costs about one small pull request, plus a minute in Google's settings afterwards.

## What could go wrong?

The page could fall out of date if Busted later starts storing something new. To prevent that, any future change to what Busted stores must update this page in the same change. Also, Google's sign-in screen may still mention "privy.io", because Privy handles the sign-in. This page doesn't change that.
