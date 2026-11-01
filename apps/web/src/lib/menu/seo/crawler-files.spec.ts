import { describe, expect, it } from 'vitest';
import { buildRobotsTxt, buildSitemapXml, escapeXml } from './crawler-files';

const SITE = 'https://flavorview-menu.vercel.app';

describe('sitemap.xml', () => {
  const xml = buildSitemapXml(SITE, [
    { slug: 'la-casona', updatedAt: '2026-10-31T23:26:39.080Z', coverImageUrl: 'https://cdn.example.com/cover.jpg?w=1&h=2' },
    { slug: 'nandu', updatedAt: '2026-10-30T10:00:00Z', coverImageUrl: null },
    { slug: 'odd', updatedAt: 'not a date', coverImageUrl: 'javascript:alert(1)' },
  ]);

  it('is a sitemap with the image extension', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">')).toBe(true);
    expect(xml.trimEnd().endsWith('</urlset>')).toBe(true);
    expect(xml.match(/<url>/g)).toHaveLength(3);
  });

  it('lists each menu with its last change and its escaped cover', () => {
    expect(xml).toContain(
      [
        '  <url>',
        `    <loc>${SITE}/menu/la-casona</loc>`,
        '    <lastmod>2026-10-31T23:26:39.080Z</lastmod>',
        '    <image:image>',
        '      <image:loc>https://cdn.example.com/cover.jpg?w=1&amp;h=2</image:loc>',
        '    </image:image>',
        '  </url>',
      ].join('\n'),
    );
  });

  it('leaves out a missing cover, an unreadable date and anything that is not a web URL', () => {
    expect(xml).toContain(`<loc>${SITE}/menu/nandu</loc>\n    <lastmod>2026-10-30T10:00:00.000Z</lastmod>\n  </url>`);
    expect(xml).toContain(`<loc>${SITE}/menu/odd</loc>\n  </url>`);
    expect(xml).not.toContain('javascript:');
  });

  it('escapes the XML special characters', () => {
    expect(escapeXml(`a&b<c>"d'`)).toBe('a&amp;b&lt;c&gt;&quot;d&apos;');
  });
});

describe('robots.txt', () => {
  it('opens the menus, closes the resizer, share images and API paths, and names the sitemap', () => {
    const robots = buildRobotsTxt(`${SITE}/`, true);

    expect(robots).toContain('User-agent: *\nAllow: /menu/\nDisallow: /_image\nDisallow: /og/\nDisallow: /api/\nDisallow: /graphql\n');
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).not.toContain('/_astro');
  });

  it('lets the link-preview crawlers read the share images', () => {
    const robots = buildRobotsTxt(SITE, true);
    const previewGroup = robots.slice(robots.indexOf('User-agent: facebookexternalhit'));

    for (const crawler of ['Twitterbot', 'WhatsApp', 'TelegramBot', 'Slackbot', 'LinkedInBot']) {
      expect(previewGroup).toContain(`User-agent: ${crawler}`);
    }
    expect(previewGroup).toContain('Allow: /og/menu/');
  });

  it('closes everything on a preview deployment', () => {
    expect(buildRobotsTxt(SITE, false)).toBe('User-agent: *\nDisallow: /\n');
  });
});
