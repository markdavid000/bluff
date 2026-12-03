import type { ReactNode } from "react";
import { PatternFrame } from "@/components/shared/pattern-band";
import { RaisedCard } from "@/components/shared/raised-card";
import { TileLink } from "@/components/shared/tile-link";
import { privacyCopy } from "../copy";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <RaisedCard className="p-5">
      <section aria-label={title} className="flex flex-col gap-3">
        <h2 className="font-game text-2xl">{title}</h2>
        {children}
      </section>
    </RaisedCard>
  );
}

function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function PrivacyPage() {
  return (
    <div className="flex max-h-full min-h-0 w-full max-w-3xl flex-col">
      <PatternFrame
        className="flex min-h-0 w-full flex-col"
        bodyClassName="flex min-h-0 flex-col gap-5 overflow-y-auto"
      >
        <div className="flex flex-col gap-2">
          <h1 className="font-game text-4xl">{privacyCopy.title}</h1>
          <p className="text-lg">{privacyCopy.intro}</p>
        </div>
        <Section title={privacyCopy.signInTitle}>
          <Points items={privacyCopy.signIn} />
        </Section>
        <Section title={privacyCopy.publicTitle}>
          <Points items={privacyCopy.public} />
          <p>{privacyCopy.dice}</p>
        </Section>
        <Section title={privacyCopy.deviceTitle}>
          <Points items={privacyCopy.device} />
        </Section>
        <Section title={privacyCopy.cookieTitle}>
          <Points items={privacyCopy.cookie} />
        </Section>
        <Section title={privacyCopy.servicesTitle}>
          <Points items={privacyCopy.services} />
          <p className="text-muted-foreground">{privacyCopy.servicesNote}</p>
        </Section>
        <Section title={privacyCopy.neverTitle}>
          <Points items={privacyCopy.never} />
        </Section>
        <Section title={privacyCopy.contactTitle}>
          <p>
            {privacyCopy.contact}{" "}
            <a
              href={`mailto:${privacyCopy.contactEmail}`}
              className="font-bold underline underline-offset-4"
            >
              {privacyCopy.contactEmail}
            </a>
          </p>
          <p className="text-muted-foreground">{privacyCopy.updated}</p>
        </Section>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <TileLink href="/play" tone="red" icon="play">
            {privacyCopy.play}
          </TileLink>
          <TileLink href="/how-to-play" tone="yellow" icon="chat-bubble">
            {privacyCopy.howToPlay}
          </TileLink>
        </div>
      </PatternFrame>
    </div>
  );
}
