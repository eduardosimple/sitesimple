// Os artigos apontavam para domínios que são cópia da home. Aqui o link vai para a página do serviço no próprio site.
const PAGINA_DO_DOMINIO = {
  'trafegopagochapeco.com.br': '/trafego-pago-chapeco',
  'trafegopagoemchapeco.com.br': '/trafego-pago-chapeco',
  'gestordetrafegochapeco.com.br': '/trafego-pago-chapeco',
  'gestortrafegochapeco.com.br': '/trafego-pago-chapeco',
  'agenciadetrafegochapeco.com.br': '/trafego-pago-chapeco',
  'agenciademarketingchapeco.com.br': '/agencia-de-marketing-chapeco',
  'marketingchapeco.com.br': '/agencia-de-marketing-chapeco',
};
const dominios = Object.keys(PAGINA_DO_DOMINIO).map((d) => d.replace(/\./g, '\\.')).join('|');
const LINK = new RegExp(`https?://(?:www\\.)?(${dominios})(?![\\w.-])(?:/[^\\s)"'<>\\]]*)?`, 'gi');

// base: prefixo do endereço, para quem precisa do link completo (llms-full.txt).
const linksDeServico = (texto = '', base = '') => texto.replace(LINK, (_, d) => base + PAGINA_DO_DOMINIO[d.toLowerCase()]);

module.exports = { linksDeServico, PAGINA_DO_DOMINIO };
