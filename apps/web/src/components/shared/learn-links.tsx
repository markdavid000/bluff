import { cn } from "cn";
import Link from "next/link";
import { sharedCopy } from "./copy";
import { TileLink } from "./tile-link";

export function LearnLinks({ className }: { className?: string }) {
  return (
    <nav
      aria-label={sharedCopy.learnMore}
      className={cn("flex flex-wrap items-center justify-center gap-3", className)}
    >
      <TileLink href="/how-to-play" tone="yellow" icon="chat-bubble">
        {sharedCopy.howToPlay}
      </TileLink>
      <TileLink href="/fairness" tone="blue" icon="lock">
        {sharedCopy.whyFair}
      </TileLink>
      <Link
        href="/privacy"
        className="basis-full rounded-md px-2 py-1 text-center text-sm font-bold text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        {sharedCopy.privacy}
      </Link>
    </nav>
  );
}
