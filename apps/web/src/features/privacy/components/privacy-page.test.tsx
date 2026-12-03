import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { privacyCopy } from "../copy";
import { PrivacyPage } from "./privacy-page";

describe("PrivacyPage", () => {
  it("covers every part of what Busted knows about a player, in order", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("heading", { level: 1, name: privacyCopy.title })).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)
    ).toEqual([
      privacyCopy.signInTitle,
      privacyCopy.publicTitle,
      privacyCopy.deviceTitle,
      privacyCopy.cookieTitle,
      privacyCopy.servicesTitle,
      privacyCopy.neverTitle,
      privacyCopy.contactTitle,
    ]);
  });

  it("says plainly that hidden dice stay hidden", () => {
    render(<PrivacyPage />);
    expect(screen.getByText(privacyCopy.dice)).toBeInTheDocument();
  });

  it("gives a way to get in touch by email", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", { name: privacyCopy.contactEmail })).toHaveAttribute(
      "href",
      `mailto:${privacyCopy.contactEmail}`
    );
  });

  it("leads back to playing and to the rules", () => {
    render(<PrivacyPage />);
    expect(screen.getByRole("link", { name: privacyCopy.play })).toHaveAttribute("href", "/play");
    expect(screen.getByRole("link", { name: privacyCopy.howToPlay })).toHaveAttribute(
      "href",
      "/how-to-play"
    );
  });
});
