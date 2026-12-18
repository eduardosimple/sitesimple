// Helpers compartilhados pelo blog server-rendered (Vercel serverless functions).
const { marked } = require('marked');

const SUPABASE_URL = process.env.BLOG_SUPABASE_URL || 'https://eojieekveynyilhxnsyn.supabase.co';
const SUPABASE_ANON_KEY = process.env.BLOG_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVvamllZWt2ZXlueWlsaHhuc3luIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MTg0NDYsImV4cCI6MjA4OTQ5NDQ0Nn0.blVsJ2HZZKEEJ5mFHqq7iEumxc5vzhM5_FIICJPLRYA';

const SITE = 'https://mktsimple.com.br';
const BRAND = 'Simple MKT Digital';

marked.setOptions({ mangle: false, headerIds: true, headerPrefix: '' });

async function sbGet(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

// Pares canibalizados: o agente de SEO reescreveu o mesmo tema meses depois,
// e o blog ficou com dois artigos disputando a mesma busca. A chave é a versão
// que sai de cena (a mais antiga, sem seção de Perguntas Frequentes); o valor é
// a que fica. A URL antiga continua respondendo, mas aponta canonical para a
// nova, some da listagem e some do sitemap.
const CANONICAL_OF = {
  'whatsapp-business-para-vendas-como-estruturar-o-atendimento-e-vender-mais-em-202':
    'whatsapp-business-para-vendas-como-estruturar-o-atendimento-e-fechar-mais-negoci',
  'crm-para-pequenas-empresas-como-parar-de-perder-leads-e-vender-mais-em-2026':
    'crm-para-pequenas-empresas-quando-vale-a-pena-investir-em-2026',
  'quanto-investir-em-marketing-digital-em-2026-o-guia-definitivo-para-donos-de-peq':
    'quanto-devo-investir-em-marketing-digital-por-mes',
  'tiktok-ads-para-pmes-vale-a-pena-anunciar-no-tiktok-em-2026':
    'tiktok-ads-vale-a-pena-para-empresa-pequena-em-2026',
  'ia-no-marketing-digital-o-que-muda-para-o-dono-de-empresa-em-2026':
    'inteligencia-artificial-no-marketing-digital-o-que-muda-para-o-seu-negocio-em-20',
  'google-meu-negocio-como-aparecer-no-mapa-do-google-e-atrair-clientes-em-2026':
    'google-meu-negocio-como-aparecer-no-google-maps-e-atrair-clientes-locais-em-2026',
  'relatorio-de-trafego-pago-como-ler-os-numeros-e-saber-se-sua-campanha-esta-funci':
    'relatorio-de-trafego-pago-como-ler-o-que-cobrar-e-quando-se-preocupar',
  'funil-de-vendas-no-digital-como-levar-seu-cliente-da-atracao-ao-fechamento':
    'funil-de-vendas-no-digital-como-transformar-cliques-em-clientes-e-parar-de-despe',
  'trafego-pago-para-pequenas-empresas-como-transformar-cliques-em-clientes-em-2026':
    'trafego-pago-para-pequenas-empresas-vale-a-pena-investir-em-2026',
  'remarketing-como-recuperar-leads-perdidos-e-converter-quem-ja-demonstrou-interes':
    'remarketing-o-que-e-e-como-usar-para-vender-mais-para-quem-ja-conhece-voce',
};

const canonicalSlug = (slug) => CANONICAL_OF[slug] || slug;
const isCanibalizado = (slug) => Boolean(CANONICAL_OF[slug]);

const fetchPostBySlug = (slug) =>
  sbGet(`blog_posts?slug=eq.${encodeURIComponent(slug)}&published=eq.true&limit=1`).then((r) => r[0] || null);

const fetchPublishedPosts = () =>
  sbGet('blog_posts?published=eq.true&order=published_at.desc&select=title,slug,excerpt,published_at,content');

// Só o que o "Leia também" precisa: sem o conteúdo, para a página não carregar o blog inteiro.
const fetchPostIndex = () =>
  sbGet('blog_posts?published=eq.true&order=published_at.desc&select=title,slug,excerpt')
    .then((r) => r.filter((p) => !isCanibalizado(p.slug)));

// Página local mais importante do blog: todo artigo aponta para ela.
const GUIA_LOCAL = 'marketing-digital-em-chapeco-guia-completo-para-empresas-que-querem-crescer-em-2';

const VAZIAS = new Set(('a o e de da do das dos em no na nos nas um uma para por com sem que como se seu sua seus suas ' +
  'ao aos mais ou quando quanto qual quais vale pena empresa empresas pequena pequenas negocio guia completo marketing ' +
  'digital voce precisa saber usar fazer donos dono esta sao ser ter nao').split(' '));

function termos(p) {
  const t = `${p.title} ${p.excerpt || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return new Set((t.match(/[a-z0-9]+/g) || []).filter((w) => w.length > 2 && !VAZIAS.has(w) && !/^20\d\d$/.test(w)));
}

// Artigos para o "Leia também": o guia local, o vizinho na ordem de publicação (em círculo, garante
// que todo artigo recebe pelo menos um link) e os mais parecidos por assunto.
function relatedPosts(slug, posts, n = 5) {
  const atual = canonicalSlug(slug);
  const i = posts.findIndex((p) => p.slug === atual);
  if (i < 0 || posts.length < 2) return [];
  const base = termos(posts[i]);
  const parecidos = posts
    .filter((p) => p.slug !== atual)
    .map((p) => {
      const t = termos(p);
      const comuns = [...t].filter((w) => base.has(w)).length;
      return { p, nota: comuns / Math.sqrt((t.size || 1) * (base.size || 1)) };
    })
    .sort((a, b) => b.nota - a.nota)
    .map((x) => x.p);
  const fixos = [posts.find((p) => p.slug === GUIA_LOCAL), posts[(i + 1) % posts.length]];
  const escolhidos = [];
  for (const p of [...parecidos.slice(0, n - 2), ...fixos, ...parecidos]) {
    if (p && p.slug !== atual && !escolhidos.includes(p)) escolhidos.push(p);
  }
  return escolhidos.slice(0, n);
}

// Google e Bing cortam perto de 60 caracteres: a marca só entra se couber.
const pageTitle = (t) => (`${t} — ${BRAND}`.length <= 60 ? `${t} — ${BRAND}` : t);

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  } catch { return ''; }
}

function readTime(content) {
  const words = (content || '').split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 200))} min de leitura`;
}

// Primeira imagem do markdown vira capa / og:image.
function firstImage(content = '') {
  const m = content.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
  return m ? m[1] : null;
}

// Remove markdown básico de um trecho (para texto de schema/FAQ).
function stripMd(s = '') {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Extrai perguntas/respostas da seção "Perguntas Frequentes" (H3 terminando em "?").
function extractFaq(content = '') {
  const lines = content.split('\n');
  let inFaq = false;
  const items = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h2 = line.match(/^##\s+(.*)$/);
    if (h2) {
      inFaq = /perguntas\s+frequentes|faq/i.test(h2[1]);
      if (cur) { items.push(cur); cur = null; }
      continue;
    }
    if (!inFaq) continue;
    const h3 = line.match(/^###\s+(.*)$/);
    if (h3) {
      if (cur) items.push(cur);
      cur = { q: stripMd(h3[1]), a: '' };
    } else if (cur && line.trim()) {
      cur.a += (cur.a ? ' ' : '') + stripMd(line);
    }
  }
  if (cur) items.push(cur);
  return items.filter((i) => i.q && i.a).slice(0, 8);
}

const STYLES = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#0d0d0d;--bg2:#161616;--border:#262626;--text:#e5e5e5;--muted:#737373;--accent:#22c55e;--accent-dim:#16a34a}
body{font-family:'Inter',system-ui,sans-serif;background:var(--bg);color:var(--text);min-height:100vh;line-height:1.6}
a{color:inherit;text-decoration:none}
nav{border-bottom:1px solid var(--border);padding:0 1.5rem;display:flex;align-items:center;justify-content:space-between;height:64px;position:sticky;top:0;background:rgba(13,13,13,.95);backdrop-filter:blur(8px);z-index:10}
.logo{font-weight:700;font-size:1.1rem;letter-spacing:-.02em}.logo span{color:var(--accent)}
.nav-links{display:flex;gap:2rem;font-size:.9rem;color:var(--muted)}.nav-links a:hover{color:var(--text)}
.breadcrumb{max-width:760px;margin:0 auto;padding:1.25rem 1.5rem 0;font-size:.82rem;color:var(--muted);display:flex;gap:.4rem;align-items:center}
.breadcrumb a:hover{color:var(--text)}.breadcrumb .sep{color:var(--border)}
.hero{max-width:760px;margin:0 auto;padding:4rem 1.5rem 2rem}
.badge{display:inline-block;font-size:.75rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);border:1px solid var(--accent-dim);border-radius:999px;padding:.25rem .75rem;margin-bottom:1.25rem}
.hero h1{font-size:clamp(2rem,5vw,3rem);font-weight:700;letter-spacing:-.03em;line-height:1.15;margin-bottom:1rem}
.hero p{font-size:1.1rem;color:var(--muted);max-width:540px}
.posts-section{max-width:760px;margin:0 auto;padding:0 1.5rem 5rem}
.post-card{display:grid;grid-template-columns:1fr auto;gap:1rem;align-items:start;padding:1.75rem 0;border-bottom:1px solid var(--border)}
.post-card:first-child{border-top:1px solid var(--border)}
.post-card:hover .post-title{color:var(--accent)}
.post-meta{display:flex;align-items:center;gap:.5rem;font-size:.78rem;color:var(--muted);margin-bottom:.5rem}
.post-meta .dot{width:3px;height:3px;border-radius:50%;background:var(--border)}
.post-title{font-size:1.15rem;font-weight:600;letter-spacing:-.02em;margin-bottom:.4rem}
.post-excerpt{font-size:.9rem;color:var(--muted)}
.post-arrow{font-size:1.2rem;color:var(--border);padding-top:.25rem}
.article-wrap{max-width:720px;margin:0 auto;padding:2.5rem 1.5rem 5rem}
.article-meta{display:flex;align-items:center;gap:.5rem;font-size:.82rem;color:var(--muted);margin-bottom:1rem}
.article-meta .dot{width:3px;height:3px;border-radius:50%;background:var(--border)}
.article-title{font-size:clamp(1.75rem,4vw,2.5rem);font-weight:700;letter-spacing:-.03em;line-height:1.2;margin-bottom:1rem}
.article-excerpt{font-size:1.1rem;color:var(--muted);line-height:1.7}
.article-divider{border:none;border-top:1px solid var(--border);margin:2rem 0}
.prose{font-size:1.05rem;line-height:1.8}
.prose h1,.prose h2,.prose h3,.prose h4{font-weight:700;letter-spacing:-.02em;margin:2.5rem 0 .75rem;line-height:1.3}
.prose h2{font-size:1.5rem}.prose h3{font-size:1.2rem}.prose h4{font-size:1rem;color:var(--muted)}
.prose p{margin-bottom:1.25rem}
.prose a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}.prose a:hover{color:var(--accent-dim)}
.prose strong{color:#fff;font-weight:600}
.prose ul,.prose ol{padding-left:1.5rem;margin-bottom:1.25rem}.prose li{margin-bottom:.4rem}
.prose blockquote{border-left:3px solid var(--accent);padding:.75rem 1.25rem;background:var(--bg2);border-radius:0 6px 6px 0;margin:1.5rem 0;font-style:italic}
.prose img{max-width:100%;border-radius:8px;border:1px solid var(--border);margin:1.5rem 0}
.prose hr{border:none;border-top:1px solid var(--border);margin:2.5rem 0}
.prose table{width:100%;border-collapse:collapse;margin-bottom:1.25rem;font-size:.92rem}
.prose th{background:var(--bg2);padding:.6rem .9rem;text-align:left;font-weight:600;border-bottom:2px solid var(--border)}
.prose td{padding:.6rem .9rem;border-bottom:1px solid var(--border);color:var(--muted)}
.author-box{margin-top:3rem;padding:1.5rem;background:var(--bg2);border:1px solid var(--border);border-radius:12px;display:flex;gap:1rem;align-items:flex-start}
.author-box .avatar{width:44px;height:44px;border-radius:50%;background:var(--accent);color:#000;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:1.1rem}
.author-box .who{font-size:.95rem}.author-box .who strong{color:#fff}
.author-box .who p{color:var(--muted);font-size:.85rem;margin:.25rem 0 0;line-height:1.6}
.author-box .who a{color:var(--accent)}
.related{margin-top:3rem}.related h2{font-size:1.2rem;font-weight:700;letter-spacing:-.02em;margin-bottom:.75rem}
.related ul{list-style:none}.related li{border-top:1px solid var(--border)}.related li:last-child{border-bottom:1px solid var(--border)}
.related a{display:block;padding:.85rem 0;font-weight:500}.related a:hover{color:var(--accent)}
.cta-box{margin-top:2rem;padding:2rem;background:var(--bg2);border:1px solid var(--border);border-radius:12px;text-align:center}
.cta-box h3{font-size:1.2rem;font-weight:700;margin-bottom:.5rem}
.cta-box p{color:var(--muted);font-size:.9rem;margin-bottom:1.25rem}
.cta-btn{display:inline-block;background:var(--accent);color:#000;font-weight:700;font-size:.9rem;padding:.7rem 1.5rem;border-radius:6px}
footer{border-top:1px solid var(--border);padding:2rem 1.5rem;text-align:center;font-size:.85rem;color:var(--muted)}
footer a{color:var(--accent)}
@media(max-width:600px){.nav-links{display:none}.post-card{grid-template-columns:1fr}.post-arrow{display:none}}
`;

const NAV = `
<nav>
  <a href="/" class="logo">SIMPLE<span>.</span></a>
  <div class="nav-links">
    <a href="/">Início</a>
    <a href="/blog" style="color:var(--text)">Blog</a>
    <a href="/formulario">Contato</a>
  </div>
</nav>`;

const FOOTER = `<footer><p>© 2026 ${BRAND} · <a href="mailto:eduardo@mktsimple.com.br">eduardo@mktsimple.com.br</a></p></footer>`;

// Monta a página completa com todo o SEO já no HTML do servidor.
function renderPage({ title, description, canonicalPath, ogType = 'website', ogImage, jsonLd, body, indexable = true }) {
  const canonical = `${SITE}${canonicalPath}`;
  const robots = indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow';
  const og = [
    ['og:type', ogType],
    ['og:title', title],
    ['og:description', description || ''],
    ['og:url', canonical],
    ['og:locale', 'pt_BR'],
    ['og:site_name', BRAND],
  ];
  if (ogImage) og.push(['og:image', ogImage]);
  const ogTags = og.map(([p, c]) => `<meta property="${p}" content="${esc(c)}" />`).join('\n  ');
  const ldArr = Array.isArray(jsonLd) ? jsonLd : (jsonLd ? [jsonLd] : []);
  const ld = ldArr.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n  ');
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description || '')}" />
  <meta name="robots" content="${robots}" />
  <link rel="canonical" href="${canonical}" />
  ${ogTags}
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>${STYLES}</style>
  <script async src="https://t.mktsimple.com.br/s.js" data-site="800b3a7af73a4a6e8d5fe1396f601c2b"></script>
  ${ld}
</head>
<body>
${NAV}
${body}
${FOOTER}
</body>
</html>`;
}

module.exports = {
  SITE, BRAND, marked, fetchPostBySlug, fetchPublishedPosts,
  esc, fmtDate, readTime, firstImage, extractFaq, renderPage,
  canonicalSlug, isCanibalizado, fetchPostIndex, relatedPosts, pageTitle,
};
