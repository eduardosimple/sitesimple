const test = require('node:test');
const assert = require('node:assert');
const { resolverMarcadores, destino, REGRAS } = require('../lib/marcadores');
const { isCanibalizado } = require('../lib/blog');

const t = Object.fromEntries(REGRAS.map(([, s]) => [s, `Título ${s.slice(0, 8)}`]));
const roas = destino('como calcular ROAS');

test('solto no fim da frase ganha a chamada', () => {
  assert.equal(resolverMarcadores('Frase. [link interno: como calcular ROAS]', t), `Frase. Leia também: [${t[roas]}](/blog/${roas}).`);
});
test('no meio da frase vira só o link', () => {
  assert.equal(resolverMarcadores('veja também [Link interno: ROAS].', t), `veja também [${t[roas]}](/blog/${roas}).`);
});
test('no fim de item de lista sem ponto entra entre parênteses', () => {
  assert.equal(resolverMarcadores('- item [link interno: roas]\n- outro', t), `- item (leia também: [${t[roas]}](/blog/${roas}))\n- outro`);
});
test('tema sem artigo, marcador externo, repetido e o próprio artigo somem', () => {
  assert.equal(resolverMarcadores('A. [link interno: google tag manager]', t), 'A.');
  assert.equal(resolverMarcadores('A. [link externo: Meta for Business]', t), 'A.');
  assert.equal(resolverMarcadores('A. [link interno: roas]', t, roas), 'A.');
  assert.equal(resolverMarcadores('A. [link interno: roas] B. [link interno: roas]', t).match(/\/blog\//g).length, 1);
});
test('frase que depende do marcador não fica pela metade', () => {
  assert.equal(resolverMarcadores('veja também [link interno: Pixel].', t), 'veja também Pixel.');
});
test('sem a lista de artigos não quebra nem mostra marcador', () => {
  assert.equal(resolverMarcadores('A. [link interno: roas]', {}), 'A.');
});
test('link comum do texto fica igual', () => {
  const s = 'Veja o [link interno: x](https://a.com) e [site](https://b.com).';
  assert.equal(resolverMarcadores(s, t), s);
});
test('nenhuma regra aponta para artigo que saiu de cena', () => {
  REGRAS.forEach(([, s]) => assert.equal(isCanibalizado(s), false, s));
});
