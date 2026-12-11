import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { docsRepository } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: 'Speko Docs', url: '/' },
    links: [{ text: 'Dashboard', url: 'https://platform.speko.com', external: true }],
    githubUrl: docsRepository,
  };
}
