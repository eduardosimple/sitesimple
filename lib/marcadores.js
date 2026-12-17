// O gerador deixava "[link interno: tema]" e "[link externo: fonte]" escritos no texto, e o leitor via
// isso na página. Aqui o marcador interno vira link para o artigo do tema; sem artigo certo, ele some.
const REGRAS = [
  [/whatsapp/, 'whatsapp-business-para-vendas-como-estruturar-o-atendimento-e-fechar-mais-negoci'],
  [/remarketing/, 'remarketing-o-que-e-e-como-usar-para-vender-mais-para-quem-ja-conhece-voce'],
  [/\bcrm\b/, 'crm-para-pequenas-empresas-quando-vale-a-pena-investir-em-2026'],
  [/landing page/, 'landing-page-o-que-e-para-que-serve-e-quando-sua-empresa-realmente-precisa-de-um'],
  [/google meu negocio/, 'google-meu-negocio-como-aparecer-no-google-maps-e-atrair-clientes-locais-em-2026'],
  [/google ads (ou|e) meta ads/, 'google-ads-ou-meta-ads-qual-e-o-melhor-para-o-seu-negocio'],
  [/google ads/, 'google-ads-para-negocios-locais-como-estruturar-campanhas-que-geram-clientes-em-'],
  [/\broas\b/, 'roas-o-que-e-como-calcular-e-como-usar-esse-numero-para-decidir-o-futuro-das-sua'],
  [/\b(cpl|cpa)\b|custo por lead/, 'cpl-e-cpa-como-saber-quanto-sua-empresa-pode-pagar-por-cada-lead-em-2026'],
  [/relatorio/, 'relatorio-de-trafego-pago-como-ler-o-que-cobrar-e-quando-se-preocupar'],
  [/criativo/, 'criativo-para-instagram-como-criar-anuncios-que-convertem-de-verdade-em-2026'],
  [/funil/, 'funil-de-vendas-no-digital-como-transformar-cliques-em-clientes-e-parar-de-despe'],
  [/publico alvo/, 'como-definir-o-publico-alvo-dos-seus-anuncios-e-parar-de-pagar-por-cliques-de-qu'],
  [/organico/, 'trafego-organico-ou-trafego-pago-qual-traz-resultado-mais-rapido-para-sua-empres'],
  [/seo local/, 'seo-vale-a-pena-para-empresa-pequena-o-guia-honesto-para-2026'],
  [/marketing de conteudo/, 'marketing-de-conteudo-vale-a-pena-para-empresa-pequena'],
  [/gestor de trafego/, 'quanto-custa-um-gestor-de-trafego-e-quando-vale-a-pena-contratar'],
  [/como escolher.*agencia/, 'como-escolher-uma-agencia-de-marketing-em-chapeco-e-os-red-flags-que-voce-precis'],
  [/agencia|avaliar resultado/, 'sua-agencia-de-marketing-esta-dando-resultado-veja-como-descobrir-sem-ser-especi'],
  [/quanto investir/, 'quanto-devo-investir-em-marketing-digital-por-mes'],
  [/marketing digital em chapeco/, 'marketing-digital-em-chapeco-guia-completo-para-empresas-que-querem-crescer-em-2'],
  [/trafego pago/, 'trafego-pago-para-pequenas-empresas-vale-a-pena-investir-em-2026'],
];

const MARCADOR = /[ \t]*\[\s*link\s+(interno|externo)\s*:?\s*([^\]]*)\](?!\()/gi;

const simples = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function destino(tema) {
  const t = simples(tema);
  const regra = REGRAS.find(([re]) => re.test(t));
  return regra ? regra[1] : null;
}

// titulos: { slug: título } dos artigos no ar. slugAtual evita link do artigo para ele mesmo.
// base: prefixo do endereço, para quem precisa do link completo (llms-full.txt).
function resolverMarcadores(texto = '', titulos = {}, slugAtual = '', base = '') {
  const usados = new Set([slugAtual]);
  return texto.replace(MARCADOR, (achado, tipo, tema, pos) => {
    const slug = tipo.toLowerCase() === 'interno' ? destino(tema) : null;
    if (!slug || !titulos[slug] || usados.has(slug)) {
      // "veja também [marcador]." não pode virar "veja também.": sem link, fica o tema escrito.
      return tipo.toLowerCase() === 'interno' && /(também|em|sobre|artigo|guia|o|a)$/i.test(texto.slice(0, pos).trimEnd()) ? ` ${tema.trim()}` : '';
    }
    usados.add(slug);
    const link = `[${titulos[slug].replace(/[[\]]/g, '')}](${base}/blog/${slug})`;
    const antes = texto.slice(0, pos).trimEnd();
    const inicioDeBloco = /(^|\n)[ \t]*$/.test(texto.slice(0, pos));
    // No meio da frase ("veja também [...]") entra só o link; solto no fim, ganha a chamada.
    if (!inicioDeBloco && !/[.!?:*)]$/.test(antes)) {
      const fimDeLinha = /^[ \t]*(\n|$)/.test(texto.slice(pos + achado.length));
      return fimDeLinha ? ` (leia também: ${link})` : ` ${link}`;
    }
    return `${inicioDeBloco ? '' : ' '}Leia também: ${link}.`;
  });
}

module.exports = { resolverMarcadores, destino, REGRAS, MARCADOR };
