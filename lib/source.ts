import { llms, loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { lucideIconsPlugin } from 'fumadocs-core/source/plugins/lucide-icons';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema.extend({ sidebarTitle: pageSchema.shape.title }),
    postprocess: {
      includeProcessedMarkdown: {
        filterElement(node) {
          if (node.type === 'mdxJsxFlowElement' && ['Guide', 'div', 'section'].includes(node.name ?? '')) {
            return 'children-only';
          }
          return true;
        },
      },
    },
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader({
  baseUrl: '/',
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
  pageTree: {
    transformers: [{
      file(node, path) {
        const file = path && this.storage.read(path);
        if (file && file.format === 'page' && file.data.sidebarTitle) {
          return { ...node, name: file.data.sidebarTitle };
        }
        return node;
      },
    }],
  },
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`,
  // link to the files under `/llms.mdx`
  renderUrl: (item) => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});
