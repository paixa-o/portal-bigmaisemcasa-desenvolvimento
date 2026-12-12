import test from 'node:test';
import assert from 'node:assert/strict';
import {grupoSeparacao,chaveGrupoSeparacao,catalogoGruposSeparacao,catalogoFiltroGruposSeparacao,chaveFiltroGrupoSeparacao,codigosGrupoSeparacao,dadosRemocaoGrupo} from '../producao/grupos-separacao.mjs';
import {gerarMapasProducao} from '../producao/mapas-producao.mjs';
import {diagnosticarDesignacao,criarCacheProducao,paginaItensProducao,catalogoProdutosProducao,correspondeSelecaoProducao} from '../producao/departamentos-ui.mjs';
const geral={chave:'geral',nome:'Geral',revisao:'0'},balcao={chave:'00000000-0000-4000-8000-000000000001',nome:'Balcão e fatiados',revisao:'1'};
const item={item_id:'1',loja_id:'A',loja:'Loja A',departamento:'PERECIVEIS',rota:'ROTA 04',pedido_id:'2401703',sku:'0010765',ean:'123',descricao:'Mussarela',unidade:'KG',qtd_origem:'0.5'};
test('código preservado e grupos separados',()=>{
 assert.deepEqual(codigosGrupoSeparacao('0010765;565\n0010765'),['0010765','565']);
 const a={...item,grupo_separacao:geral},b={...item,item_id:'2',grupo_separacao:balcao};
 assert.notEqual(chaveGrupoSeparacao(a),chaveGrupoSeparacao(b));
 assert.equal(catalogoGruposSeparacao([a,b]).length,2);
 assert.match(diagnosticarDesignacao([a,b]),/Grupo de separação/);
 assert.equal(diagnosticarDesignacao([b,{...b,item_id:'3'}]),'');
 const m=gerarMapasProducao([a,b]);
 assert.equal(m.analitico.length,2);assert.equal(m.consolidado.length,2);assert.equal(m.mapaPorProduto.length,2);assert.equal(m.totais.length,2);
 assert.ok(m.consolidado.every(x=>x.quantidade==='0.500'&&x.departamento==='PERECIVEIS'));
});
test('revisão de grupo histórico não mistura mapas',()=>{
 const a={...item,grupo_separacao:balcao},b={...item,item_id:'2',grupo_separacao:{...balcao,revisao:'2',nome:'Balcão'}};
 assert.equal(gerarMapasProducao([a,b]).consolidado.length,2);
 assert.throws(()=>grupoSeparacao({...item,grupo_separacao:{chave:'fake',nome:'x',revisao:'1'}}));
});

test('exclusão lógica libera vínculos e preserva identidade e revisão',()=>{
 const grupo={id:'g',loja:'A',departamento:'PERECIVEIS',nome:'Balcão',ativo:true,revisao:'2',skus:['0010765']};
 assert.deepEqual(dadosRemocaoGrupo(grupo),{id:'g',loja:'A',departamento:'PERECIVEIS',nome:'Balcão',ativo:false,revisao:'2',skus:[]});
 assert.deepEqual(grupo.skus,['0010765']);
 assert.equal(grupo.ativo,true);
});

test('filtro mostra apenas grupos personalizados e reúne revisões sem modificar os mapas',()=>{
 const a={...item,grupo_separacao:geral};
 const b={...item,grupo_separacao:{chave:'anterior',nome:'Designação anterior',revisao:'0'}};
 const c={...item,grupo_separacao:balcao};
 const d={...item,grupo_separacao:{...balcao,nome:'Fatiados',revisao:'10'}};
 assert.deepEqual(catalogoFiltroGruposSeparacao([a,b]),[]);
 const opcoes=catalogoFiltroGruposSeparacao([a,b,d,c]);
 assert.equal(opcoes.length,1);
 assert.equal(opcoes[0].chave,balcao.chave);
 assert.equal(opcoes[0].nome,'PERECIVEIS — Fatiados');
 assert.equal(chaveFiltroGrupoSeparacao(a),null);
 assert.equal(chaveFiltroGrupoSeparacao(b),null);
 assert.equal(chaveFiltroGrupoSeparacao(c),chaveFiltroGrupoSeparacao(d));
 assert.notEqual(chaveGrupoSeparacao(c),chaveGrupoSeparacao(d));
 assert.equal(catalogoGruposSeparacao([a,b,c,d]).length,4);
});

test('ensaio com 3.000 linhas: filtros, cache, páginas e três mapas preservam totais',()=>{
 const grupos=[geral,balcao,{...balcao,revisao:'2',nome:'Balcão atualizado'}];
 const rows=Array.from({length:3000},(_,n)=>{
   const loja=n%2===0?'A':'B';
   const sku=String(100+n%150).padStart(6,'0');
   return {...item,item_id:String(n+1),loja_id:loja,loja:'Loja '+loja,
     pedido_id:String(1000+Math.floor(n/30)),sku,ean:sku,descricao:'Produto '+sku,
     grupo_separacao:grupos[n%3],unidade:'KG',qtd_origem:'0.5'};
 });
 const dados={itens:rows},cache=criarCacheProducao();
 const gruposVisiveis=catalogoFiltroGruposSeparacao(rows);
 assert.equal(gruposVisiveis.length,1);
 assert.equal(gruposVisiveis[0].revisao,'2');
 const chave=gruposVisiveis[0].chave;
 const filtro=()=>rows.filter(i=>i.loja_id==='A'&&chaveFiltroGrupoSeparacao(i)===chave);
 const selecionados=cache(dados,'A/grupo','itens',filtro);
 assert.equal(selecionados.length,1000);
 assert.strictEqual(cache(dados,'A/grupo','itens',()=>{throw Error('Cache recalculado');}),selecionados);
 const paginas=Array.from({length:10},(_,i)=>paginaItensProducao(selecionados,i).itens).flat();
 assert.deepEqual(paginas,selecionados);
 const produtos=catalogoProdutosProducao(selecionados);
 const skus=new Set(produtos.map(p=>p.chave));
 const pedidos=new Set(selecionados.map(i=>JSON.stringify([i.loja_id,i.pedido_id])));
 assert.ok(produtos.length>0);
 assert.deepEqual(selecionados.filter(i=>correspondeSelecaoProducao(i,pedidos,skus)),selecionados);
 const m=gerarMapasProducao(selecionados);
 const soma=xs=>xs.reduce((n,x)=>n+Math.round(Number(x.quantidade)*1000),0);
 assert.equal(m.analitico.length,1000);
 assert.equal(m.mapaPorProduto.flatMap(x=>x.pedidos).length,1000);
 for(const modelo of [m.analitico,m.consolidado,m.mapaPorProduto,m.totais])assert.equal(soma(modelo),500000);
 assert.equal(cache(dados,'B/grupo','itens',()=>rows.filter(i=>i.loja_id==='B'&&chaveFiltroGrupoSeparacao(i)===chave)).length,1000);
 const novaConsulta={itens:rows.slice(0,30)};
 assert.equal(cache(novaConsulta,'B/grupo','itens',()=>novaConsulta.itens.filter(i=>i.loja_id==='B'&&chaveFiltroGrupoSeparacao(i)===chave)).length,10);
 assert.equal(rows.length,3000);
});
test('ordenação numérica do mapa mantém SKU e pedido na ordem natural',()=>{
 const rows=['10','2','1'].map((n,i)=>({...item,item_id:String(i+1),sku:n,ean:n,descricao:'Produto '+n,pedido_id:n,grupo_separacao:geral}));
 const m=gerarMapasProducao(rows);
 assert.deepEqual(m.analitico.map(x=>x.pedido_id),['1','2','10']);
 assert.deepEqual(m.consolidado.map(x=>x.sku),['1','2','10']);
});
