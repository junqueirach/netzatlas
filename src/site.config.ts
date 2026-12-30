// The only place that knows the site's name, address and author. The version is in package.json.
export const site = {
  name: 'Netzatlas',
  /** Absolute address without trailing slash, e.g. "https://example.org". Can be set with SITE_URL at build time. */
  url: '',
  /** Swissgrid's figures by canton. Only with its written consent; without them the canton tab shows the model. */
  metered: false as boolean,
  author: { name: 'Luiz Junqueira', email: 'junqueira.ch@gmail.com', linkedin: 'https://www.linkedin.com/in/luizjunqueira/' },
} as const;
