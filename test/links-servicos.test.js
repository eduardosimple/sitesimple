const test = require('node:test');
const assert = require('node:assert');
const { linksDeServico } = require('../lib/links-servicos');

test('link em markdown e em HTML vai para a página do serviço', () => {
  assert.equal(linksDeServico('[agência](https://trafegopagochapeco.com.br).'), '[agência](/trafego-pago-chapeco).');
  assert.equal(linksDeServico('<a href="https://www.marketingchapeco.com.br/">x</a>'), '<a href="/agencia-de-marketing-chapeco">x</a>');
  assert.equal(linksDeServico('[a](https://agenciademarketingchapeco.com.br/?utm=1)', 'https://mktsimple.com.br'), '[a](https://mktsimple.com.br/agencia-de-marketing-chapeco)');
});
test('outros endereços ficam iguais', () => {
  const s = '[a](https://mktsimple.com.br/blog/x) [b](https://xmarketingchapeco.com.br) [c](https://marketingchapeco.com.br.exemplo.com) marketingchapeco.com.br';
  assert.equal(linksDeServico(s), s);
});
