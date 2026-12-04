import type { Metadata } from "next";
import { pageMetadata } from "@/lib/page-metadata";
import { PrivacyPage } from "@/features/privacy";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description:
    "What Busted knows about you: signing in, what everyone can see, what stays on your device, and what we never do.",
  path: "/privacy",
});

export default function PrivacyRoute() {
  return <PrivacyPage />;
}
