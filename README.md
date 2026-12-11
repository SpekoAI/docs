# Speko Docs

Public guides for building and operating voice agents on Speko. The site uses Fumadocs UI, Fumadocs MDX and Next.js static export.

## Local development

Use Node.js 26 and pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:3000>. Edit the MDX pages under `content/docs` and order the sidebar in `content/docs/meta.json`. Keep examples tied to the customer dashboard, published SDKs and public API. Use the [Fumadocs reference](https://www.fumadocs.dev/llms.txt) for layout, navigation and MDX conventions.

## Build

```sh
pnpm check
pnpm build
pnpm start
```

The `out/` directory contains the complete site, including the search index and Markdown downloads. Serve it from the root of a static host. The build requires no Speko account or credentials.
