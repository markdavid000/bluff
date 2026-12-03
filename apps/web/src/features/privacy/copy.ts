export const privacyCopy = {
  title: "Privacy",
  intro:
    "Busted is a free game played with practice chips that have no money value. This page explains, in plain words, what Busted knows about you and where it goes.",
  signInTitle: "Signing in",
  signIn: [
    "You sign in with Google, with your email, or with your own wallet. Privy, the sign-in service we use, handles this for us.",
    "If you use Google or email, Privy receives your email address and keeps a game wallet for you. Busted itself only receives a sign-in id. We never see your Google password.",
    "We use your email only to sign you in. We never send you emails and never share it.",
  ],
  publicTitle: "What everyone can see",
  public: [
    "Busted keeps its game record on a public test network that anyone can read. It includes your wallet address, your nickname and face, the tables you sit at, your bids, and how each game ended.",
    "That record can't be deleted, so pick a nickname you're happy for anyone to see.",
  ],
  dice: "Your dice are the exception. They stay hidden from everyone, us included, until a bluff is called and the round's dice are shown. Your chip balance is hidden too: only you can see it.",
  deviceTitle: "What stays on your device",
  device: [
    "Your browser keeps your settings (sounds, music, night mode, the board and calm motion), the games you are in, and any cash out you haven't finished, so they are still there when you come back.",
    "This stays on your device. Clear this site's data in your browser to remove it.",
  ],
  cookieTitle: "Cookies",
  cookie: [
    "Busted sets one cookie, which keeps you signed in to the game pages. It holds your sign-in id, not your email, and it is removed when you sign out.",
    "Privy may keep its own sign-in details in your browser too.",
    "There are no advertising or tracking cookies.",
  ],
  servicesTitle: "Services we rely on",
  services: [
    "Privy, for signing in and game wallets.",
    "Google, if you choose to sign in with Google.",
    "Vercel, which hosts this website.",
    "Alchemy, which lets the game read and write the public game record.",
    "Zama, whose network keeps your dice hidden and shows them when a bluff is called.",
    "Fly.io, which runs the computer player.",
  ],
  servicesNote:
    "Like any website, these services may keep basic technical logs, such as your IP address. Each has its own privacy policy.",
  neverTitle: "What we never do",
  never: ["Show you ads.", "Track you with analytics.", "Sell or share your data."],
  contactTitle: "Questions",
  contact: "Write to us and we'll get back to you:",
  contactEmail: "davidojukwu59@gmail.com",
  updated: "Last updated 2 December 2026.",
  play: "Play now",
  howToPlay: "How to play",
} as const;
