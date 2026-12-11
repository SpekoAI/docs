import { DocsLayout } from 'fumadocs-ui/layouts/notebook';
import { FullSearchTrigger } from 'fumadocs-ui/layouts/shared/slots/search-trigger';
import { DocsHeader, SidebarFooter } from '@/components/docs-navigation';
import { source } from '@/lib/source';

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <DocsLayout
      tree={source.getPageTree()}
      nav={{ mode: 'top' }}
      slots={{ header: DocsHeader }}
      sidebar={{
        'aria-label': 'Documentation navigation',
        collapsible: false,
        banner: <FullSearchTrigger className="sidebar-search" />,
        footer: SidebarFooter,
      }}
    >
      {children}
    </DocsLayout>
  );
}
