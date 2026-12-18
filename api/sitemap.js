// Sitemap dinâmico do blog: lista todos os posts publicados com lastmod.
const { SITE, fetchPublishedPosts, isCanibalizado } = require('../lib/blog');

module.exports = async (req, res) => {
  try {
    // Fora do sitemap: quem tem canonical apontando para outro artigo.
    const posts = (await fetchPublishedPosts()).filter((p) => !isCanibalizado(p.slug));
    // A lista do blog muda quando sai artigo: usa a data do artigo mais recente.
    const datas = posts.map((p) => (p.published_at || '').slice(0, 10)).filter(Boolean).sort();
    const listaMod = datas.length ? `<lastmod>${datas[datas.length - 1]}</lastmod>` : '';
    const urls = [
      `  <url><loc>${SITE}/blog</loc>${listaMod}<changefreq>daily</changefreq><priority>0.8</priority></url>`,
      ...posts.map((p) => {
        const lastmod = (p.published_at || '').slice(0, 10);
        return `  <url><loc>${SITE}/blog/${p.slug}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.7</priority></url>`;
      }),
    ].join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=86400');
    res.end(xml);
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.end('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
};
