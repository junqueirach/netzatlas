import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';
import { metered } from './scripts/lib/metered.ts';
import { site } from './src/site.config.ts';

const LANGS = ['de', 'fr', 'it', 'en'] as const;
const LOCALE = { de: 'de-CH', fr: 'fr-CH', it: 'it-CH', en: 'en' };
const root = import.meta.dirname;
const { version } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string };
// "/" for a domain of its own, "/repository/" for GitHub Pages.
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
const url = (process.env.SITE_URL ?? site.url).replace(/\/$/, '');

/** What a shared link shows on LinkedIn, WhatsApp and others. */
function card(lang: (typeof LANGS)[number], text: Record<string, string>): string {
  const own = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `<meta ${k.startsWith('twitter') ? 'name' : 'property'}="${k}" content="${v.replaceAll('"', '&quot;')}">`).join('\n    ');
  return own({
    'og:type': 'website', 'og:site_name': site.name, 'og:title': `${site.name}: ${text['site.tagline']}`, 'og:description': text['site.description']!, 'og:locale': { de: 'de_CH', fr: 'fr_CH', it: 'it_CH', en: 'en_GB' }[lang],
    ...(url && {
      'og:url': `${url}${base}${lang}/`, 'twitter:card': 'summary',
    }),
  });
}

/** Gives each language page its title, description and hreflang links. */
function pages(): Plugin[] {
  const langOf = (path: string) => LANGS.find(l => path.startsWith(`/${l}/`));
  return [{
    name: 'language-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const lang = langOf(ctx.path);
        const text = JSON.parse(readFileSync(resolve(root, `src/i18n/${lang ?? 'de'}.json`), 'utf8'));
        // The root only sends visitors on, but its address is the one people share.
        if (!lang) return html.replaceAll('%NAME%', site.name).replace('<!--card-->', card('de', text));
        return html
          .replaceAll('%TITLE%', `${site.name}: ${text['site.tagline']}`)
          .replaceAll('%DESCRIPTION%', text['site.description'])
          .replace('<!--card-->', card(lang, text));
      },
    },
  }, {
    // After bundling: Vite would otherwise take these addresses for files.
    name: 'language-links',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const link = (code: string, l: string) => `<link rel="alternate" hreflang="${code}" href="${url}${base}${l}/">`;
        return html.replace('<!--links-->', [...LANGS.map(l => link(LOCALE[l], l)), link('x-default', 'de')].join('\n    '));
      },
    },
  }];
}

/** Lets browsers install the site as an app, one per language, named from the site config. */
function installable(): Plugin {
  const file = (l: string) => {
    const text = JSON.parse(readFileSync(resolve(root, `src/i18n/${l}.json`), 'utf8'));
    return JSON.stringify({
      name: site.name, short_name: site.name, description: text['site.description'], lang: LOCALE[l as keyof typeof LOCALE],
      start_url: `${base}${l}/`, scope: base, display: 'standalone', background_color: '#f7f5ee', theme_color: '#f7f5ee',
      icons: [{ src: `${base}icon.svg`, sizes: 'any', type: 'image/svg+xml' }],
    });
  };
  return {
    name: 'installable',
    transformIndexHtml: { order: 'post', handler: (html, ctx) => {
      const l = LANGS.find(x => ctx.path.startsWith(`/${x}/`));
      return l ? html.replace('</head>', `  <link rel="manifest" href="${base}${l}.webmanifest">\n  </head>`) : html;
    } },
    generateBundle() { for (const l of LANGS) this.emitFile({ type: 'asset', fileName: `${l}.webmanifest`, source: file(l) }); },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const l = LANGS.find(x => req.url === `${base}${x}.webmanifest`);
        if (!l) return next();
        res.setHeader('content-type', 'application/manifest+json'); res.end(file(l));
      });
    },
  };
}

/** "/pt" goes to "/pt/", as GitHub Pages does by itself. For the local servers only. */
function slash(): Plugin {
  const add = (server: { middlewares: { use(fn: (req: { url?: string }, res: import('node:http').ServerResponse, next: () => void) => void): unknown } }) => {
    server.middlewares.use((req, res, next) => {
      const [path = '', query] = (req.url ?? '').split('?');
      if (!LANGS.some(l => path === `${base}${l}` || path === `/${l}`)) return next();
      res.writeHead(302, { location: `${base}${path.split('/').pop()}/${query ? `?${query}` : ''}` }).end();
    });
  };
  return { name: 'language-slash', configureServer: add, configurePreviewServer: add };
}

/** A file of an earlier run must not slip into a build without Swissgrid's consent. */
const consent = (): Plugin => ({ name: 'consent', apply: 'build', closeBundle() { if (!metered) rmSync(resolve(root, 'dist/data/measured.json'), { force: true }); } });

export default defineConfig({
  server: { port: 5174, strictPort: true }, preview: { port: 5174, strictPort: true }, // Atlas SIN uses 5173
  base,
  appType: 'mpa',
  plugins: [slash(), pages(), installable(), svelte(), consent()],
  define: { __VERSION__: JSON.stringify(version), __METERED__: JSON.stringify(metered) },
  build: {
    target: 'es2022',
    rollupOptions: { input: { root: resolve(root, 'index.html'), ...Object.fromEntries(LANGS.map(l => [l, resolve(root, l, 'index.html')])) } },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
