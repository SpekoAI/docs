import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getMDXComponents } from '@/components/mdx';
import { baseOptions } from '@/lib/layout.shared';
import { source } from '@/lib/source';

const home = source.getPage([])!;

export const metadata: Metadata = {
  title: 'Developer documentation',
  description: home.data.description,
};

function HomeIntro({ children }: { children: ReactNode }) {
  return (
    <header className="min-w-0">
      <h1 className="text-balance text-5xl font-semibold tracking-tight text-fd-foreground sm:text-6xl lg:text-7xl">
        {home.data.title}
      </h1>
      <p className="mt-5 max-w-lg text-pretty text-base leading-relaxed text-fd-muted-foreground sm:text-lg">
        {home.data.description}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">{children}</div>
    </header>
  );
}

function RequestExample({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="make-a-request" className="dark mt-8 min-w-0 rounded-2xl border border-fd-border bg-fd-background p-5 text-fd-foreground shadow-sm sm:p-6 md:mt-0">
      {children}
    </section>
  );
}

function GuideDirectory({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="what-are-you-building" className="col-span-full mt-12 border-t pt-8 md:mt-14 [&>h2]:mb-5 [&>h2]:text-2xl [&>h2]:font-semibold [&>h2]:tracking-tight">
      {children}
    </section>
  );
}

export default async function HomePage() {
  const { body: Overview } = await home.data.load();

  return (
    <HomeLayout {...baseOptions()}>
      <article id="nd-page" tabIndex={-1} className="docs-home">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-x-12 px-6 py-10 sm:px-8 md:grid-cols-2 md:py-16 lg:gap-x-16 lg:py-20">
          <Overview components={{
            ...getMDXComponents({ a: createRelativeLink(source, home) }),
            HomeIntro,
            RequestExample,
            GuideDirectory,
          }} />
        </div>
      </article>
    </HomeLayout>
  );
}
