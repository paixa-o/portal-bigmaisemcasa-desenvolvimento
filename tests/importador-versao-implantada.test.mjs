import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepararImportacao,validarLimitesImportacao} from '../producao/importador-csv.mjs';
import {abrirPreviaProducao} from '../producao/previa-ui.mjs';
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

function parCsv(loja='12'){
 const c={NUMERO_LOJA:loja,DATA_PEDIDO:'08/12/2026',PEDIDO_ID:'999999',DATA_ENTREGA_RETIRADA:'09/12/2026',RETIRADA_ENTREGA:'ENTREGA',STATUS_PEDIDO:'PAGAMENTO AUTORIZADO',SKU:'123',DESCRICAO:'Produto sintético',QTD:'1',UN:'UN'};
 const r={LOJA:loja,PEDIDO:'999999',DATA_PEDIDO:'08/12/2026','VALOR ORIGINAL':'10,00',VALOR:'10,00',TAXA:'0,00',TIPO:'ENTREGA',PREVISAO_ENTREGA:'09/12/2026',STATUS_PEDIDO:'PAGAMENTO AUTORIZADO'};
 return [csv(dados.colunasCompleto,[c]),csv(dados.colunasRotas,[r])];
}
const lojas12=[{id:'loja-sintetica-12',numero:'12',rotulo:'Loja 12 - Teste'}];
test('prévia local usa o catálogo autorizado sem ampliar o mapa legado',()=>{
 const [a,b]=parCsv();
 assert.throws(()=>prepararImportacao(a,b),/Loja não reconhecida/);
 const n=validarLimitesImportacao(prepararImportacao(a,b,lojas12));
 assert.equal(n.pedidos[0].pedido.loja_id,'loja-sintetica-12');
 assert.equal(n.resumo.porLoja['12'],1);
 assert.throws(()=>prepararImportacao(...parCsv('9'),lojas12),/Loja não reconhecida/);
 for(const invalido of [null,[],[{}],[...lojas12,...lojas12],[...lojas12,{...lojas12[0],numero:'13'}]]){
  assert.throws(()=>prepararImportacao(a,b,invalido),/Catálogo de lojas autorizadas/);
 }
});
test('prévia recusa volumes acima dos limites do servidor',()=>{
 const item={};
 const pedido={itens:[item]};
 const n={resumo:{itens:1},pedidos:[pedido]};
 assert.equal(validarLimitesImportacao(n),n);
 for(const invalido of [{...n,pedidos:[]},{...n,pedidos:Array(2001).fill(pedido)},{...n,resumo:{itens:50001}},{...n,pedidos:[{itens:Array(1001).fill(item)}]}]){
  assert.throws(()=>validarLimitesImportacao(invalido),/Limites da importação/);
 }
});
test('conferência local pelo formulário não envia CSV ou cria autorização de gravação',async()=>{
 const anterior=globalThis.document;
 const elementos=[];
 class E{
  constructor(tag){this.tagName=tag;this.children=[];this.listeners={};this.classList={remove(){},add(){}};this.textContent='';elementos.push(this);}
  append(...xs){this.children.push(...xs);}
  replaceChildren(...xs){this.children=xs;}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,v){this.listeners[k]=v;}
  reset(){}
  remove(){}
 }
 globalThis.document={createElement:tag=>new E(tag)};
 try{
  const host=new E('host'), [a,b]=parCsv();
  let contexto=0,envios=0;
  const fechar=abrirPreviaProducao({
   host,atual:()=>true,autorizar:async()=>{contexto++;return {modo:'PREVIA',gravacao_liberada:false,revisao:'0',lojas:lojas12};},
   validarServidor:async()=>{envios++;throw Error('Não deve enviar CSV');}
  });
  const [completo,rotas]=elementos.filter(e=>e.tagName==='input');
  completo.files=[new File([a],'completo.csv')];rotas.files=[new File([b],'rotas.csv')];
  const form=elementos.find(e=>e.tagName==='form');
  const btn=elementos.find(e=>e.textContent==='Conferir arquivos localmente');
  await form.listeners.submit({preventDefault(){},submitter:btn});
  assert.equal(envios,0);assert.equal(contexto,2);
  assert.ok(elementos.some(e=>e.textContent==='Conferência local concluída. Nenhum CSV enviado ou pedido gravado.'));
  assert.ok(!elementos.some(e=>e.textContent==='Confirmar importação de teste'));
  fechar();
 }finally{globalThis.document=anterior;}
});


test('UN ajustada pelo CRM usa quantidade final inteira e conserva histórico; KG não muda',()=>{
 const [original,rotas]=parCsv('9');
 const [header,row]=original.split('\n');
 const keys=header.split(';');
 const fields=Object.fromEntries(keys.map((k,i)=>[k,row.split(';')[i]]));
 const preparar=(patch)=>prepararImportacao(csv(keys,[{...fields,...patch}]),rotas);
 const n=preparar({QTD:'3,000',QTD_ORIGINAL:'0,300',ITEM_AJUSTADO:'S',VALOR_ORIGINAL:'1,19',VALOR:'11,94'});
 const item=n.pedidos[0].itens[0];
 assert.equal(item.qtd_origem,'3.000');
 assert.equal(item.qtd_original,'0.300');
 assert.equal(item.valor_original,'1.19');
 assert.equal(item.valor_origem,'11.94');
 assert.equal(n.resumo.ajustesUnRegularizados,1);
 for(const flag of ['N','']) assert.throws(()=>preparar({QTD:'3',QTD_ORIGINAL:'0,300',ITEM_AJUSTADO:flag}),/Quantidade fracionária/);
 assert.throws(()=>preparar({QTD:'0,300',QTD_ORIGINAL:'0,300',ITEM_AJUSTADO:'S'}),/Quantidade fracionária/);
 const kg=preparar({UN:'KG',QTD:'0,350',QTD_ORIGINAL:'0,300',ITEM_AJUSTADO:'S'});
 assert.equal(kg.pedidos[0].itens[0].qtd_origem,'0.350');
 assert.equal(kg.pedidos[0].itens[0].qtd_original,'0.300');
 assert.equal(kg.resumo.ajustesUnRegularizados,undefined);
 assert.equal(preparar({QTD:'2',QTD_ORIGINAL:'2',ITEM_AJUSTADO:'N'}).resumo.ajustesUnRegularizados,undefined);
});

test('documentos com zeros ausentes e ambiguidade não são preenchidos automaticamente',()=>{
 const [completo,rotas]=parCsv('9');
 const acrescentar=(s,campos)=>{const [h,r]=s.split('\n');return h+';'+Object.keys(campos).join(';')+'\n'+r+';'+Object.values(campos).join(';');};
 // Gera valores exclusivamente sintéticos para testar os dois dígitos verificadores.
 const cpfOk=s=>[9,10].every(n=>((s.slice(0,n).split('').reduce((a,c,i)=>a+Number(c)*(n+1-i),0)*10)%11)%10===Number(s[n]));
 const cnpjOk=s=>[[5,4,3,2,9,8,7,6,5,4,3,2],[6,5,4,3,2,9,8,7,6,5,4,3,2]].every(w=>{const r=w.reduce((a,v,i)=>a+v*Number(s[i]),0)%11;return (r<2?0:11-r)===Number(s[w.length]);});
 const lojas=[{id:'loja-9-5181',numero:'9',rotulo:'Loja 9'}];
 for(const tamanho of [8,9]){
  let doc;
  for(let n=10**(tamanho-1);n<10**(tamanho-1)+10000;n++){const s=String(n);if(cpfOk(s.padStart(11,'0'))&&cnpjOk(s.padStart(14,'0'))){doc=s;break;}}
  assert.ok(doc);
  const c=acrescentar(completo,{CPF_CLIENTE:doc,NOME_CLIENTE:'TESTE SINTÉTICO'});
  const r=acrescentar(rotas,{CPF:doc,NOME_CLIENTE:'TESTE SINTÉTICO'});
  const cadastro=prepararImportacao(c,r,lojas,true).pedidos[0].cliente_posvenda;
  assert.equal(cadastro.cpf,'');
  assert.equal(cadastro.cpf_sugerido,doc.padStart(11,'0'));
  assert.equal(cadastro.cnpj_sugerido,doc.padStart(14,'0'));
  assert.equal(prepararImportacao(c,r,lojas,false).pedidos[0].cliente_posvenda,undefined);
 }
});
