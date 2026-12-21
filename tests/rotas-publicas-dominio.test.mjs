import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ler = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const desenvolvimento = ler('global/js/config.js').includes('"desenvolvimento"');
const basePublica = desenvolvimento ? 'https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento' : 'https://portalbigmaisemcasa.com.br';
const antigo = 'bigmaisemcasa.github.io/portal-bigmaisemcasa';

test('primeiro acesso do coletor admite retorno exato no dominio novo e mantém URL legada', () => {
  const app = ler('coletor/app.mjs');
  assert.match(app, /new URL\('\.\.\/recuperar-senha\.html', location\.href\)/);
  assert.ok(app.includes(basePublica + '/recuperar-senha.html'));
  if (desenvolvimento) assert.doesNotMatch(app, /portalbigmaisemcasa\.com\.br/);
  if (!desenvolvimento) assert.ok(app.includes('https://' + antigo + '/recuperar-senha.html'));
  else assert.doesNotMatch(app, /bigmaisemcasa\.github\.io\/portal-bigmaisemcasa/);
  assert.match(app, /link\.searchParams\.get\('redirect_to'\) !== callback\.href/);
});

test('cache novo do coletor e tablet usa mesmo modulo, sem apagar dados offline', () => {
  const sw = ler('coletor/sw.js');
  const q = desenvolvimento ? 'app.mjs?v=v7.3.4-balanca-un-20261221' : 'app.mjs?v=v7.3.4-dominio-r1';
  for (const path of ['coletor/index.html','coletor/acougue.html']) {
    assert.ok(ler(path).includes(q), 'versão do módulo no HTML: ' + path);
  }
  assert.ok(sw.includes(q));
  assert.match(sw, desenvolvimento ? /const CACHE = 'bigmais-coletor-dev-static-7\.3\.4-balanca-un-20261221'/ : /const CACHE = 'bigmais-coletor-prod-static-7\.3\.4-dom-r1'/);
  if (desenvolvimento) assert.match(ler('coletor/offline.mjs'),/bigmais-coletor-dev-offline/);
  assert.doesNotMatch(sw, /indexedDB\.deleteDatabase|localStorage\.clear\(|caches\.delete\(.*offline/i);
});

test('compartilhamento e QR Codes usam o dominio proprio', () => {
  const entrada = ler('index.html');
  const consulta = ler('consulta-separacao/index.html');
  assert.ok(entrada.includes(basePublica + '/coletor/index.html'));
  assert.ok(consulta.includes(basePublica + '/consulta-separacao/'));
  assert.ok(consulta.includes(desenvolvimento ? 'consulta.js?v=5-dev-v734' : 'consulta.js?v=4'));
  if (desenvolvimento) assert.ok(ler('consulta-separacao/consulta.js').includes('/functions/v1/bigmais-consulta-separacao-dev'));
  else assert.doesNotMatch(ler('consulta-separacao/consulta.js'), /-consulta-separacao-dev/);
  assert.doesNotMatch(entrada, /bigmaisemcasa\.github\.io\/portal-bigmaisemcasa\/coletor\/index\.html/);
  assert.doesNotMatch(consulta, /bigmaisemcasa\.github\.io\/portal-bigmaisemcasa\/consulta-separacao/);
  for (const [file, destination] of [
    ['coletor/acesso-qr.svg','/coletor/index.html'],
    ['consulta-separacao/acesso-qr.svg','/consulta-separacao/'],
  ]) {
    const qr = ler(file);
    assert.ok(qr.includes('QR Code — ' + basePublica + destination));
    assert.match(qr, desenvolvimento ? /viewBox="0 0 [0-9]+ [0-9]+"/ : /viewBox="0 0 41 41"/);
    assert.match(qr, /<path fill="#000" d="M/);
    assert.doesNotMatch(qr, /bigmaisemcasa\.github\.io/);
  }
});

test('apps instaláveis preservam identidades separadas', () => {
  const portal = JSON.parse(ler('manifest.json'));
  const consulta = JSON.parse(ler('consulta-separacao/manifest.json'));
  const coletor = JSON.parse(ler('coletor/manifest.json'));
  assert.notEqual(portal.name, consulta.name);
  assert.notEqual(portal.name, coletor.name);
  assert.equal(portal.scope, './');
  assert.equal(consulta.scope, './');
  assert.equal(coletor.scope, './');
});

test('produção inicia hoje, permite amanhã de forma explícita, sem consulta comercial automática de ontem', () => {
  const producao = ler('producao/departamentos-ui.mjs');
  const painel = ler('producao/painel-ui.mjs');
  assert.match(producao, /let periodoSelecionado = consultaOperacionalV3/);
  assert.match(producao, /\? navegacaoInicial\.periodo : 'hoje'/);
  assert.match(producao, /\['amanha', 'Amanhã'\]/);
  assert.match(producao, /b\.hidden = !historico && \['ontem','todos'\]\.includes\(chave\)/);
  assert.match(painel, /fs\.inicio\.value = hoje/);
  assert.match(painel, /fs\.fim\.value = hoje/);
  assert.match(ler('docs/MANUAL-DO-USUARIO.md'), /Hoje.*período padrão/);
});
