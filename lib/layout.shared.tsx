import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { docsRepository } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      url: '/',
      title: (
        <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
          <img src="/icon.svg" width="28" height="28" alt="" />
          <span className="text-lg font-semibold tracking-tight">Speko</span>
          <span className="border-s ps-2.5 text-sm font-medium text-fd-muted-foreground">Docs</span>
        </span>
      ),
    },
    links: [
      { text: 'Router', url: '/router', active: 'nested-url' },
      { text: 'Voice agents', url: '/agents', active: 'nested-url' },
      { text: 'API reference', url: '/api-reference' },
      { type: 'button', text: 'Dashboard', url: 'https://platform.speko.com', external: true },
    ],
    githubUrl: docsRepository,
  };
}
