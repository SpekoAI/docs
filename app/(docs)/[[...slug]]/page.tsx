import { source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  PageBreadcrumb,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/notebook/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { docsRepository } from '@/lib/shared';

export default async function Page(props: PageProps<'/[[...slug]]'>) {
  const { slug = [] } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();

  const { body: MDX, toc } = await page.data.load();
  const isHome = slug.length === 0;
  const markdownUrl = `/llms.mdx${isHome ? '/index' : page.url}.md`;

  return (
    <DocsPage
      className={isHome ? 'docs-overview' : 'docs-guide'}
      toc={toc}
      full={page.data.full}
      tableOfContent={{ style: 'clerk' }}
      tableOfContentPopover={{ enabled: !isHome && toc.length > 0 }}
      breadcrumb={{ enabled: false }}
      footer={{ enabled: !isHome }}
    >
      <div className="page-tools">
        {!isHome && <PageBreadcrumb includeRoot includeSeparator includePage={false} />}
        <div className="page-actions">
          <MarkdownCopyButton markdownUrl={markdownUrl} />
          <ViewOptionsPopover
            markdownUrl={markdownUrl}
            githubUrl={`${docsRepository}/blob/main/content/docs/${encodeURI(page.path)}`}
          >
            <span className="sr-only">More page options</span>
          </ViewOptionsPopover>
        </div>
      </div>
      <DocsTitle>{page.data.title}</DocsTitle>
      {!isHome && <DocsDescription className="guide-description">{page.data.description}</DocsDescription>}
      <DocsBody className={isHome ? 'overview-body' : undefined}>
        <MDX
          components={getMDXComponents({
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: PageProps<'/[[...slug]]'>): Promise<Metadata> {
  const { slug = [] } = await props.params;
  const page = source.getPage(slug);
  if (!page) notFound();

  return {
    title: page.data.title,
    description: page.data.description,
  };
}
