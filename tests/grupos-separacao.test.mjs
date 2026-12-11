import test from 'node:test';
import assert from 'node:assert/strict';
import {grupoSeparacao,chaveGrupoSeparacao,catalogoGruposSeparacao,catalogoFiltroGruposSeparacao,chaveFiltroGrupoSeparacao,codigosGrupoSeparacao,dadosRemocaoGrupo} from '../producao/grupos-separacao.mjs';
import {gerarMapasProducao} from '../producao/mapas-producao.mjs';
import {diagnosticarDesignacao} from '../producao/departamentos-ui.mjs';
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
