'use client';

import Link from 'next/link';
import { ArrowUpRight, FileText, Menu } from 'lucide-react';
import { SidebarTrigger } from 'fumadocs-ui/layouts/notebook/slots/sidebar';
import { SearchTrigger } from 'fumadocs-ui/layouts/shared/slots/search-trigger';
import { ThemeSwitch } from 'fumadocs-ui/layouts/shared/slots/theme-switch';

export function DocsHeader() {
  return (
    <header id="nd-subnav" className="docs-header">
      <Link href="/" aria-label="Speko docs home" className="docs-wordmark">
        <img src="/icon.svg" width="29" height="29" alt="" />
        <span>Speko</span>
        <span className="wordmark-divider" aria-hidden>/</span>
        <span className="wordmark-docs">docs</span>
      </Link>
      <nav aria-label="Quick links" className="flex items-center gap-4">
        <Link href="/api-reference" className="header-reference hidden sm:inline">API reference</Link>
        <a className="dashboard-link" href="https://platform.speko.com">
          Dashboard <ArrowUpRight size={14} aria-hidden />
        </a>
      </nav>
      <div className="ms-2 flex items-center md:hidden">
        <SearchTrigger />
        <SidebarTrigger className="mobile-menu" aria-label="Open navigation"><Menu size={19} /></SidebarTrigger>
      </div>
    </header>
  );
}

export function SidebarFooter() {
  return (
    <div className="sidebar-footer">
      <a href="/llms.txt"><FileText size={15} aria-hidden /> Markdown index</a>
      <ThemeSwitch mode="light-dark-system" />
    </div>
  );
}
