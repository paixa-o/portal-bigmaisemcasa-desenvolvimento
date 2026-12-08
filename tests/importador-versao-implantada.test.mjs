import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepararImportacao} from '../producao/importador-csv.mjs';
const dados=JSON.parse(readFileSync(new URL('../docs/cenarios-importador-dev.json',import.meta.url),'utf8'));
const csv=(cols,rows)=>[cols.join(';'),...rows.map(x=>cols.map(k=>x[k]??'').join(';'))].join('\n');
test('importador conserva aceitação e mensagens observadas na versão implantada',()=>{
 let aceitos=0,rejeitados=0;
 for(const {loja,modalidade,status,unidade,qtd,esperado} of dados.cenarios){
 const c={NUMERO_LOJA:loja,DATA_PEDIDO:'08/12/2026',PEDIDO_ID:'999999',DATA_ENTREGA_RETIRADA:'09/12/2026',RETIRADA_ENTREGA:modalidade,STATUS_PEDIDO:status,SKU:'123',DESCRICAO:'Produto sintético',QTD:qtd,UN:unidade};
 const r={LOJA:loja,PEDIDO:'999999',DATA_PEDIDO:'08/12/2026','VALOR ORIGINAL':'10,00',VALOR:'10,00',TAXA:'0,00',TIPO:modalidade,PREVISAO_ENTREGA:'09/12/2026',STATUS_PEDIDO:status};
 let observado;
 try{const d=prepararImportacao(csv(dados.colunasCompleto,[c]),csv(dados.colunasRotas,[r]));assert.equal(d.pedidos.length,1);assert.equal(d.pedidos[0].itens.length,1);observado={ok:true};aceitos++}catch(e){observado={ok:false,error:e.message};rejeitados++}
 assert.deepEqual(observado,esperado,JSON.stringify({loja,modalidade,status,unidade,qtd}));
 }
 assert.equal(aceitos,90);assert.equal(rejeitados,294);
});
