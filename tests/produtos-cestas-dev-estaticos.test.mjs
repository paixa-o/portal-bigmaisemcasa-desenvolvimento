import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source=(relative)=>readFileSync(new URL('../'+relative,import.meta.url),'utf8');
const html=source('index.html');
const catalogo=source('global/js/produtos/gestao-catalogo.js');
const sql=source('supabase/desenvolvimento/catalogo-cestas-v1-20261220.sql');
const manual=source('docs/MANUAL-DO-USUARIO.md');

test('Cadastro de Produtos é exposto na página inicial com CSS e JS próprios',()=>{
  assert.match(html,/global\/js\/produtos\/gestao-catalogo\.js/);
  assert.match(html,/global\/css\/gestao-produtos\.css/);
  assert.match(source('global/js/portal-supabase.js'),/textContent='Produtos'/);
});

test('Cadastro e composição utilizam somente RPCs do Supabase experimental',()=>{
  for(const rpc of ['bigmais_exp_consultar_catalogo','bigmais_exp_produtos_cadastrar_v1',
    'bigmais_exp_cestas_consultar_v1','bigmais_exp_cestas_gravar_v1'])
    assert.ok(catalogo.includes(rpc),'RPC não encontrada: '+rpc);
  assert.doesNotMatch(catalogo,/\.from\(\s*['"]produtos['"]\s*\)\.update\(/);
  assert.match(sql,/pode_gerenciar_produtos_v1/);
});

test('RLS das composições e versionamento são obrigatórios',()=>{
  assert.match(sql,/ALTER TABLE bigmais_exp\.cestas_composicoes_v1 ENABLE ROW LEVEL SECURITY/);
  assert.match(sql,/ALTER TABLE bigmais_exp\.cestas_composicao_itens_v1 ENABLE ROW LEVEL SECURITY/);
  assert.match(sql,/REVOKE ALL ON bigmais_exp\.cestas_composicao_itens_v1 FROM PUBLIC,anon,authenticated/);
  assert.match(sql,/p_versao<>v_versao/);
  assert.match(sql,/FOREIGN KEY|REFERENCES bigmais_exp\.produtos\(id\)/);
});

test('Impressão não salva seleção de marcas no banco',()=>{
  assert.match(catalogo,/marcas=new Map\(\)/);
  assert.match(catalogo,/marcas\.clear\(\)/);
  assert.match(catalogo,/sort\(\(a,b\)=>a\.descricao\.localeCompare/);
  assert.match(catalogo,/Array\.from\(\{length:quantidade\}/);
  assert.match(manual,/somente para impressão/i);
});

test('Entrada rápida mantém páginas independentes; manual marcado como DEV',()=>{
  for(const page of ['acompanhar/index.html','consulta-separacao/index.html',
    'coletor/index.html','coletor/acougue.html'])assert.ok(html.includes(page));
  assert.match(manual,/Publicado exclusivamente no portal de desenvolvimento/);
  assert.match(manual,/não descrevem recursos disponíveis no portal oficial/);
});

test('Produtos abre no painel nativo e não em dialog sobre a página inicial',()=>{
  const orquestrador=source('global/js/portal-supabase.js');
  const ajuda=source('global/js/ajuda-contextual.js');
  const sessao=source('global/js/politica-sessao.js');
  assert.match(html, /id="painelProdutos"/);
  assert.match(html, /id="gestaoProdutosDialog" class="painel/);
  assert.match(html, /id="tabProdutos"/);
  assert.match(orquestrador, /const podeAbrirProdutos = deliveries === 'produtos'/);
  assert.match(orquestrador, /b\.addEventListener\('click',\(\)=>setModule\('produtos'\)\)/);
  assert.match(orquestrador, /gestaoProdutos\.fechar\(\)/);
  assert.match(catalogo, /function prepararPainel\(\)/);
  assert.doesNotMatch(catalogo, /document\.createElement\('dialog'\)|\.showModal\(\)/);
  assert.match(ajuda, /getElementById\('painelProdutos'\)/);
  assert.match(sessao, /'agenda', 'produtos'/);
});

test('Filtros alfabéticos usam RPC protegida e paginação por descrição, SKU e ID',()=>{
  const v2=source('supabase/desenvolvimento/catalogo-filtros-alfabetico-v2-20261220.sql');
  assert.ok(v2.includes('bigmais_exp_consultar_catalogo_v2'));
  assert.ok(v2.includes('bigmais_exp_catalogo_filtros_v1'));
  assert.ok(v2.includes('p_departamento text'));
  assert.ok(v2.includes('p_unidade text'));
  assert.ok(v2.includes('ORDER BY lower(btrim(f.descricao)),f.sku,f.id'));
  assert.ok(v2.includes('p_cursor_descricao'));
  assert.ok(v2.includes('bigmais_exp.pode_catalogo_exp()'));
  assert.ok(v2.includes('REVOKE ALL ON FUNCTION public.bigmais_exp_consultar_catalogo_v2'));
  assert.ok(catalogo.includes('bigmais_exp_consultar_catalogo_v2'));
  assert.ok(catalogo.includes('bigmais_exp_catalogo_filtros_v1'));
  assert.ok(catalogo.includes('id="prodDepartamento"'));
  assert.ok(catalogo.includes('id="prodUnidade"'));
  assert.ok(catalogo.includes("if(filtros.modo!=='TODOS'&&!termo)"));
});

test('Busca de cesta aceita nome e SKU com seleção explícita do composto',()=>{
  assert.ok(catalogo.includes('Buscar cesta pelo nome ou SKU'));
  assert.ok(catalogo.includes('p_modo:'));
  assert.ok(catalogo.includes('candidatos=r.registros.filter'));
  assert.ok(catalogo.includes('Abrir composição'));
});

test('Argox imprime uma página por cesta sem enviar dados pessoais',()=>{
  const css=source('global/css/gestao-produtos.css');
  assert.ok(catalogo.includes('Array.from({length:quantidade}'));
  assert.ok(catalogo.includes('page-break-after:always'));
  assert.ok(catalogo.includes('104.1mm 152.4mm'));
  assert.ok(catalogo.includes('<th>SKU</th><th>Produto</th>'));
  assert.ok(catalogo.includes('Quantidade de cestas / etiquetas'));
  assert.ok(css.includes('.prod-qtd-etiquetas input'));
  assert.ok(css.includes('max-width:120px'));
  assert.doesNotMatch(catalogo,/numeroPedido=|nome=Vinicius|telefone=/);
});

test('Ajuda tem contraste no cabeçalho branco e no vermelho',()=>{
  const css=source('global/css/ajuda-contextual.css');
  assert.ok(css.includes("body[data-vista59='home'] header .acoes-cabecalho #portalManualAjuda"));
  assert.ok(css.includes('background:#e3e8ee;color:#243449'));
  assert.ok(css.includes('background:rgba(255,255,255,.16);color:#fff'));
});

test('Impressão A4 não abre guia, Argox orienta duas páginas por folha e possui modo genérico',()=>{
  assert.ok(catalogo.includes('Composição genérica — sem marcas'));
  assert.ok(catalogo.includes('Produtos efetivos — com marcas'));
  assert.ok(catalogo.includes('2 páginas por folha'));
  assert.ok(catalogo.includes('document.body.append(area)'));
  assert.ok(catalogo.includes('window.print()'));
  assert.doesNotMatch(catalogo,/window\.open\(/);
  assert.ok(catalogo.includes('id="prodRotuloDivergente"'));
  assert.ok(catalogo.includes("input.inputMode='decimal'"));
  assert.ok(catalogo.includes('pt(valor)'));
});
