// llms-full.txt do site: o resumo do llms.txt mais o texto de todos os artigos publicados.
// Sai do banco na hora, então artigo novo entra sozinho. O domínio serve em /llms-full.txt.
const { SITE, fetchPublishedPosts, isCanibalizado } = require('../lib/blog');
const { resolverMarcadores } = require('../lib/marcadores');
const { linksDeServico } = require('../lib/links-servicos');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  try {
    const [resumo, posts] = await Promise.all([
      fetch(`${SITE}/llms.txt`, { signal: AbortSignal.timeout(8000) }).then((r) => {
        if (!r.ok) throw new Error(`llms.txt ${r.status}`);
        return r.text();
      }),
      fetchPublishedPosts(),
    ]);
    const titulos = Object.fromEntries(posts.filter((p) => !isCanibalizado(p.slug)).map((p) => [p.slug, p.title]));
    const artigos = posts
      .filter((p) => !isCanibalizado(p.slug))
      .map((p) => [
        `# ${p.title}`,
        `Endereço: ${SITE}/blog/${p.slug}`,
        p.published_at ? `Publicado em: ${p.published_at.slice(0, 10)}` : '',
        linksDeServico(resolverMarcadores(p.content || '', titulos, p.slug, SITE), SITE).replace(/<[^>]+>/g, ' ').trim(),
      ].filter(Boolean).join('\n\n'));
    res.statusCode = 200;
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.end([resumo.trim(), ...artigos].join('\n\n---\n\n') + '\n');
  } catch (e) {
    console.error(JSON.stringify({ event: 'llms_full_falhou', erro: e.message }));
    res.statusCode = 503;
    res.setHeader('Cache-Control', 'no-store');
    res.end('Indisponível no momento.');
  }
};
