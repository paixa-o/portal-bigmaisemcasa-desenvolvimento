import test from 'node:test';
import assert from 'node:assert/strict';
import { preparar, aplicar, reconciliar, projetarFila, permiteRetomadaOffline, itensRetomadaOffline, criarOffline, falhaComunicacaoRetomavel } from './offline.mjs';
import { referenciaPrecoPedido, gruposColetor, localizarBipe, mascaraPesoDigitado, formatarPesoExistente, situacaoQuantidade, focarCampoBipe, referenciaUnidadesPeso, totalUnidadesPeso, textoReferenciaUnidadesPeso, criarFeedbackLeitura } from '../producao/coletor-ui.mjs';
const criarItem = (id, extra = {}) => ({
  designacao_id: '10',
  item_id: id,
  sku: 'SKU' + id,
  pedido_id: '100',
  unidade_designada: 'UN',
  quantidade_designada: 2,
  quantidade_separada: null,
  situacao_separacao: 'EM_SEPARACAO',
  iniciado_coletor_em: '2026-12-08',
  iniciado_em: '2026-12-08',
  revisao_execucao: 0,
  ...extra,
});
const baixa = (rs, id, q = '2') =>
  preparar(
    rs,
    'coletor_baixar',
    { designacao_id: '10', item_id: id, quantidade: q, motivo: '', sugestao: '' },
    null,
    'baixa-' + id
  );
const a = criarItem('1'),
  b = criarItem('2'),
  base = [a, b],
  e1 = baixa(base, '1'),
  e2 = baixa(aplicar(base, e1), '2'),
  confirmada = aplicar(base, e1);
test('fila normal projeta ambas as baixas', () => {
  const p = projetarFila({ base, fila: [e1, e2] });
  assert.equal(p.conflito, null);
  assert.deepEqual(
    p.itens.map((i) => i.quantidade_separada),
    ['2', '2']
  );
});
test('item posterior ausente não impede confirmar o primeiro', () => {
  const estado = { base: [confirmada[0]], fila: [e2] };
  const p = projetarFila(estado);
  assert.equal(p.conflito, e2);
  assert.equal(p.itens.length, 1);
  assert.equal(p.itens[0].quantidade_separada, '2');
  assert.equal(estado.fila.length, 1);
});
test('quantidade alterada não é sobreposta por baixa antiga', () => {
  const alterado = { ...b, quantidade_designada: 3 };
  const p = projetarFila({ base: [confirmada[0], alterado], fila: [e2] });
  assert.equal(p.conflito, e2);
  assert.equal(p.itens[1], alterado);
});
test('resposta perdida é reconhecida sem repetir a baixa', () => {
  const p = projetarFila({ base: confirmada, fila: [e1, e2] });
  assert.equal(reconciliar(confirmada, e1), 'aplicado');
  assert.equal(p.conflito, null);
  assert.equal(p.itens[0], confirmada[0]);
  assert.equal(p.itens[1].quantidade_separada, '2');
});
test('peso superior e revisão da origem preservam registro físico', () => {
  const kg = criarItem('3', { unidade_designada: 'KG', quantidade_designada: 1 });
  const e = baixa([kg], '3', '1.350');
  const rev = { ...kg, situacao_separacao: 'REVISAR', qtd_origem: 0.8 };
  const p = projetarFila({ base: [rev], fila: [e] });
  assert.equal(p.conflito, null);
  assert.equal(p.itens[0].situacao_separacao, 'REVISAR');
  assert.equal(p.itens[0].estado_fisico_local, 'SEPARADO');
  assert.equal(p.itens[0].quantidade_separada, '1.350');
});
test('finalização só é projetada quando todas as assinaturas correspondem', () => {
  const feitas = aplicar(confirmada, e2);
  const fim = preparar(feitas, 'coletor_finalizar', { designacao_id: '10' }, null, 'fim');
  assert.equal(projetarFila({ base: feitas, fila: [fim] }).itens[0].finalizacao_pendente, true);
  const p = projetarFila({ base: [feitas[0]], fila: [fim] });
  assert.equal(p.conflito, fim);
  assert.equal(p.itens[0].finalizacao_pendente, undefined);
});
test('correção conflitante não avança revisão ou sobrepõe baixa', () => {
  const e = preparar(
    confirmada,
    'coletor_corrigir',
    {
      designacao_id: '10',
      item_id: '1',
      quantidade: '1',
      motivo: 'Falta',
      sugestao: '',
      revisao: '0',
    },
    null,
    'correcao'
  );
  const diferente = { ...confirmada[0], revisao_execucao: 1 };
  const p = projetarFila({ base: [diferente, b], fila: [e] });
  assert.equal(p.conflito, e);
  assert.equal(p.itens[0], diferente);
});

const textoPreco = item => referenciaPrecoPedido(item).replace(/\s+/g, ' ');
test('referência monetária individual por pedido, inclusive SKU igual e desconto na origem', () => {
  const i = {sku:'123',item_id:'1',pedido_id:'1',unidade:'UN',unidade_designada:'UN',qtd_origem:5,valor_origem:'30.00',preco_venda:'7.00'};
  const j = {...i,item_id:'2',pedido_id:'2',valor_origem:'25.00'};
  assert.equal(gruposColetor([i,j]).length,1);
  assert.equal(textoPreco(i),'R$ 6,00/un · Total do item (5 un): R$ 30,00');
  assert.equal(textoPreco(j),'R$ 5,00/un · Total do item (5 un): R$ 25,00');
});
test('referência de KG usa porção comprada, não peso separado ou complemento', () => {
  const i = {unidade:'KG',qtd_origem:'0.600',valor_origem:'23.94',preco_venda:'39.90',quantidade_designada:0.2,quantidade_separada:0.7};
  assert.equal(textoPreco(i),'R$ 39,90/kg · Total do item (0,6 kg): R$ 23,94');
  assert.match(textoPreco({...i,qtd_origem:'0.333',valor_origem:'10.00'}),/^≈ R\$ 30,03\/kg/);
});
test('ausência de preço não vira zero e preço informado não inventa total', () => {
  assert.equal(textoPreco({unidade:'UN',qtd_origem:5,valor_origem:null,preco_venda:null}),'Preço por un indisponível · Total do item (5 un): indisponível');
  assert.equal(textoPreco({unidade:'KG',qtd_origem:1,preco_venda:'39.90'}),'Preço informado: R$ 39,90/kg · Total do item (1 kg): indisponível');
  assert.match(textoPreco({unidade:'UN',qtd_origem:5,valor_origem:'0.00'}),/^R\$ 0,00\/un/);
  assert.match(textoPreco({unidade:'UN',qtd_origem:0,valor_origem:'30.00'}),/^Preço por un indisponível/);
});
test('projeção offline mantém valores por pedido sem alterar assinatura física', () => {
  const x = criarItem('81',{unidade:'UN',qtd_origem:2,valor_origem:'12.00',preco_venda:'6.00'});
  const e = baixa([x],'81');
  const p = projetarFila({base:[x],fila:[e]});
  assert.equal(p.conflito,null);
  assert.equal(textoPreco(p.itens[0]),textoPreco(x));
});

test('etiqueta do piloto real usa EAN cadastrado e DV, sem fixar SKU fictício ou preencher peso',()=>{
 const base='208477000312';
 const dv=(10-([...base].reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10))%10;
 const codigo=base+dv;
 const i={sku:'123456',ean:'084770',unidade_designada:'KG',loja_id:'loja-a',piloto_real:true};
 const r=localizarBipe([[i]],codigo);
 assert.equal(r.grupos.length,1);assert.equal(r.etiqueta.campoVariavel,'00312');
 assert.equal(localizarBipe([[{...i,piloto_real:false}]],codigo).grupos.length,0);
 assert.equal(localizarBipe([[i]],base+((dv+1)%10)).grupos.length,0);
 assert.equal(localizarBipe([[i],[{...i,sku:'654321'}]],codigo).grupos.length,2);
});

test('etiqueta real da sobrecoxa usa PLU de cinco dígitos sem o último dígito do EAN',()=>{
 const codigo='2035730003142';
 const i={sku:'34468',ean:'35736',unidade_designada:'KG',loja_id:'loja-a',piloto_real:true};
 const r=localizarBipe([[i]],codigo);
 assert.equal(r.grupos.length,1);
 assert.equal(r.etiqueta.identificacao5,'03573');
 assert.equal(r.etiqueta.campoVariavel,'00314');
 assert.equal(localizarBipe([[{...i,ean:'00035736'}]],codigo).grupos.length,1);
 assert.equal(localizarBipe([[{...i,ean:'35746'}]],codigo).grupos.length,0);
 assert.equal(localizarBipe([[{...i,ean:'123456735736'}]],codigo).grupos.length,0);
 assert.equal(localizarBipe([[{...i,unidade_designada:'UN'}]],codigo).grupos.length,0);
 assert.equal(localizarBipe([[{...i,piloto_real:false}]],codigo).grupos.length,0);
 assert.equal(localizarBipe([[i]],'2035730003143').grupos.length,0);
 assert.equal(localizarBipe([[i],[{...i,sku:'999',ean:'35737'}]],codigo).grupos.length,2);
 assert.equal(localizarBipe([[i],[{...i,sku:'998',ean:'035730'}]],codigo).grupos.length,2);
});

test('peso digitado desloca a vírgula a cada número e mantém três casas',()=>{
 let v='';
 const estados=[];
 for(const d of '1314'){v=mascaraPesoDigitado(v+d);estados.push(v);}
 assert.deepEqual(estados,['0,001','0,013','0,131','1,314']);
 assert.equal(mascaraPesoDigitado('314'),'0,314');
 assert.equal(mascaraPesoDigitado('1000'),'1,000');
 assert.equal(mascaraPesoDigitado('12500'),'12,500');
 assert.equal(mascaraPesoDigitado(v.slice(0,-1)),'0,131');
 assert.equal(mascaraPesoDigitado(''),'');
 assert.equal(mascaraPesoDigitado('0'),'0,000');
 assert.equal(mascaraPesoDigitado('000314'),'0,314');
 assert.equal(mascaraPesoDigitado('99999999999999'),'99999999999,999');
 for(const invalido of ['-314','2.5','1,2,3','12a','100000000000000'])assert.equal(mascaraPesoDigitado(invalido),null);
});
test('peso existente, integral e colagem decimal mantêm KG sem deslocamento indevido',()=>{
 for(const [valor,esperado] of [[0,'0,000'],['0.314','0,314'],['1.2','1,200'],['12','12,000'],['1,25','1,250'],['0002.005','2,005'],['',''],[null,'']])assert.equal(formatarPesoExistente(valor),esperado);
 for(const invalido of ['-1','1,2345','12a','1.000,25'])assert.equal(formatarPesoExistente(invalido),null);
 assert.deepEqual(situacaoQuantidade(mascaraPesoDigitado('314'),0.5,'KG'),{valor:'0.314',tipo:'PARCIAL'});
 assert.deepEqual(situacaoQuantidade(mascaraPesoDigitado('1314'),1,'KG'),{valor:'1.314',tipo:'SUPERIOR'});
 assert.deepEqual(situacaoQuantidade(formatarPesoExistente('1.2'),1.2,'KG'),{valor:'1.200',tipo:'INTEGRAL'});
 assert.deepEqual(situacaoQuantidade('5',5,'UN'),{valor:'5',tipo:'INTEGRAL'});
 assert.equal(situacaoQuantidade('0,314',5,'UN'),null);
});

test('foco automático seleciona o campo de leitura sem rolar a tela',()=>{
 const chamadas=[];
 const campo={isConnected:true,disabled:false,focus:o=>chamadas.push(o),select:()=>chamadas.push('selecionar')};
 const estado={ativo:true,ocupado:false,trabalhoVisivel:true,modalAberto:false};
 assert.equal(focarCampoBipe(campo,estado),true);
 assert.deepEqual(chamadas,[{preventScroll:true},'selecionar']);
 chamadas.length=0;
 assert.equal(focarCampoBipe(campo,{...estado,selecionar:false}),true);
 assert.deepEqual(chamadas,[{preventScroll:true}]);
});
test('retorno ao bipe respeita janela de edição, operações em curso e saída da designação',()=>{
 const campo={isConnected:true,disabled:false,focus:()=>assert.fail('Foco indevido'),select:()=>assert.fail('Seleção indevida')};
 const estado={ativo:true,ocupado:false,trabalhoVisivel:true,modalAberto:false};
 for(const alteracao of [{ativo:false},{ocupado:true},{trabalhoVisivel:false},{modalAberto:true}]){
  assert.equal(focarCampoBipe(campo,{...estado,...alteracao}),false);
 }
 assert.equal(focarCampoBipe({...campo,disabled:true},estado),false);
 assert.equal(focarCampoBipe({...campo,isConnected:false},estado),false);
});

test('pesável comprado em unidades mantém a referência específica do pedido',()=>{
 const i=criarItem('81',{unidade_designada:'KG',quantidade_designada:'1.800',qtd_origem:'1.800',observacao:'10 unidade(s).'});
 assert.deepEqual(referenciaUnidadesPeso(i),{unidades:10,peso:1.8,mediaGramas:180,inteira:true});
 assert.match(textoReferenciaUnidadesPeso(i),/^Separar: 10 unidades · Peso previsto do pedido: 1,8 kg · Peso médio estimado: 180 g\/un$/);
 const j={...i,item_id:'82',quantidade_designada:'0.700',qtd_origem:'0.700',observacao:'2 unidades'};
 assert.equal(referenciaUnidadesPeso(j).mediaGramas,350);
 assert.equal(totalUnidadesPeso([i,j]),12);
 assert.equal(totalUnidadesPeso([i,{...j,observacao:null}]),null);
 assert.equal(referenciaUnidadesPeso({...i,unidade_designada:'UN'}),null);
 for(const observacao of [null,'','Cortar em 10 pedaços','1 kg','10','10 unidades, maduras']) {
  assert.equal(referenciaUnidadesPeso({...i,observacao}),null);
  assert.match(textoReferenciaUnidadesPeso({...i,observacao}),/Unidades não informadas/);
 }
});
test('complementos e revisões não transformam unidades do pedido em unidades restantes',()=>{
 const i=criarItem('83',{unidade_designada:'KG',quantidade_designada:'0.400',qtd_origem:'1.800',observacao:'10 unidade(s).',complemento_de:'5'});
 assert.equal(referenciaUnidadesPeso(i).inteira,false);
 assert.equal(referenciaUnidadesPeso(i).mediaGramas,180);
 assert.match(textoReferenciaUnidadesPeso(i),/^Solicitado no pedido: 10 unidades/);
 assert.equal(totalUnidadesPeso([i]),null);
 assert.equal(totalUnidadesPeso([{...i,complemento_de:null,quantidade_designada:'1.800',situacao_separacao:'REVISAR'}]),null);
 assert.equal(referenciaUnidadesPeso({...i,qtd_origem:null}).mediaGramas,null);
 assert.match(textoReferenciaUnidadesPeso({...i,qtd_origem:null}),/Peso previsto indisponível/);
});
test('fila offline preserva a referência de peças e peso sem mudar classificação existente',()=>{
 const i=criarItem('84',{unidade_designada:'KG',quantidade_designada:1.8,qtd_origem:1.8,observacao:'10 unidade(s).'});
 const p=projetarFila({base:[i],fila:[baixa([i],'84','1.7')]});
 assert.equal(p.conflito,null);
 assert.deepEqual(referenciaUnidadesPeso(p.itens[0]),referenciaUnidadesPeso(i));
 assert.equal(situacaoQuantidade('1,700',1.8,'KG').tipo,'PARCIAL');
});

test('feedback local distingue leitura aceita e recusada, inclusive sem áudio',()=>{
 const vibracoes=[];
 const f=criarFeedbackLeitura({navigator:{vibrate:p=>vibracoes.push(p)}});
 f.emitir(true); f.emitir(false);
 assert.deepEqual(vibracoes,[180,[220,100,220]]);
 f.habilitar(false); f.emitir(true);
 assert.deepEqual(vibracoes,[180,[220,100,220],0]);
 f.habilitar(true); f.emitir(true); f.fechar(); f.emitir(false);
 assert.deepEqual(vibracoes,[180,[220,100,220],0,180,0]);
});
test('feedback sonoro usa tom curto para sucesso e dois tons graves para recusa',async()=>{
 const hz=[], stops=[], fechamentos=[];
 class Audio {
  state='running'; currentTime=1; destination={};
  createOscillator(){return {frequency:{setValueAtTime:n=>hz.push(n)},connect(){},disconnect(){},start(){},stop:t=>stops.push(t)};}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}};}
  close(){fechamentos.push(true);return Promise.resolve();}
 }
 const f=criarFeedbackLeitura({AudioContext:Audio});
 f.emitir(true); await Promise.resolve();
 f.emitir(false); await Promise.resolve();
 assert.deepEqual(hz,[1800,720,440]); assert.equal(stops.length,3);
 f.fechar(); f.emitir(true); await Promise.resolve();
 assert.deepEqual(hz,[1800,720,440]); assert.equal(fechamentos.length,1);
});
test('ausência de suporte ou bloqueio de áudio/vibração não interrompe a leitura',async()=>{
 const f=criarFeedbackLeitura({AudioContext:class {constructor(){throw Error('bloqueado');}},navigator:{vibrate(){throw Error('indisponível');}}});
 assert.doesNotThrow(()=>{f.preparar();f.emitir(true);f.emitir(false);f.fechar();});
 const g=criarFeedbackLeitura({AudioContext:class {state='suspended';resume(){return Promise.reject(Error('sem gesto'));}close(){return Promise.reject(Error('fechado'));}}});
 assert.equal(await g.preparar(),false);
 g.emitir(true);g.fechar();await Promise.resolve();
});

test('retomada offline exige identidade previamente confirmada, validade e designação',()=>{
  const now=1800000000000, identidade={sub:'u',session_id:'s'};
  const s={inicio:now-10000,atividade:now-1000,expira:now+1000,confirmado:{uid:'u',sid:'s',em:now-2000},designacao:'10'};
  assert.equal(permiteRetomadaOffline(s,identidade,now),true);
  for(const patch of [{confirmado:null},{confirmado:{uid:'outro',sid:'s',em:now-2000}},{expira:now},{designacao:''},{atividade:now-3600000},{inicio:now-12*3600000}]) assert.equal(permiteRetomadaOffline({...s,...patch},identidade,now),false);
  assert.equal(permiteRetomadaOffline(s,{sub:'u',session_id:'outra'},now),false);
});
test('retomada local mostra apenas designação iniciada e preserva fila',()=>{
  const estado={carregado:true,base:[...base,criarItem('3',{designacao_id:'11',iniciado_coletor_em:null})],fila:[e1]};
  assert.equal(itensRetomadaOffline(estado,'10').length,2);
  assert.equal(itensRetomadaOffline(estado,'10')[0].quantidade_separada,'2');
  assert.equal(itensRetomadaOffline(estado,'11').length,0);
  assert.equal(itensRetomadaOffline({...estado,carregado:false},'10').length,0);
  assert.equal(estado.fila.length,1);
});

test('Wi-Fi sem acesso à API permite contingência apenas em falhas de comunicação',()=>{
  for(const e of [new TypeError('fetch'),new DOMException('timeout','TimeoutError'),new DOMException('abort','AbortError'),{status:503}])
    assert.equal(falhaComunicacaoRetomavel(e),true);
  for(const e of [{status:400},{status:401},{status:403},{status:429},new Error('Identidade divergente'),new Error('Lista inválida')])
    assert.equal(falhaComunicacaoRetomavel(e),false);
});

// Adaptador de APIs de navegador em memória: simula reinício da página sem tocar no banco real.
test('ciclo offline: grava, fecha, reabre, restringe designação e sincroniza sem duplicar após resposta perdida', async()=>{
  const armazenamento=new Map(), locks=new Set(), eventos=new EventTarget();
  const navegador={onLine:true,locks:{async request(k,o,fn){
    if(locks.has(k)) return fn(null);
    locks.add(k);try{return await fn({name:k});}finally{locks.delete(k);}
  }}};
  const idb={open(){
    const r={result:{close(){},transaction(){
      const t={objectStore(){return {
        get(k){const q={result:structuredClone(armazenamento.get(k))};queueMicrotask(()=>q.onsuccess());return q;},
        put(v,k){const copia=structuredClone(v);queueMicrotask(()=>{armazenamento.set(k,copia);t.oncomplete();});}
      };}};
      return t;
    }}};
    queueMicrotask(()=>r.onsuccess());
    return r;
  }};
  const antigos=new Map();
  for(const [k,v] of Object.entries({navigator:navegador,indexedDB:idb,window:eventos})){
    antigos.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
    Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
  }
  const espera=async(fn)=>{
    const limite=Date.now()+3000;
    while(!fn()){if(Date.now()>=limite)throw Error('Tempo de teste excedido');await new Promise(r=>setTimeout(r,5));}
  };
  let servidor=[...base,criarItem('3',{designacao_id:'11',iniciado_coletor_em:null})],
    chamadas=[],notificacoes=[],perderResposta=true,coletor=null;
  const remoto=async(op,dados)=>{
    if(!navegador.onLine)throw new TypeError('offline');
    chamadas.push(op);
    if(op==='coletor_listar')return {modo:'DEPARTAMENTOS',homologacao:true,itens:structuredClone(servidor)};
    assert.equal(op,'coletor_baixar');
    servidor=aplicar(servidor,preparar(servidor,op,dados,null,'servidor'));
    if(perderResposta){perderResposta=false;throw new TypeError('resposta perdida');}
    return {modo:'EXECUCAO',designacao_id:dados.designacao_id,item_id:dados.item_id};
  };
  const abrir=(uid,designacaoRetomada='')=>criarOffline({uid,remoto,designacaoRetomada,atual:()=>true,notificar:n=>notificacoes.push(n)});
  const fechar=async()=>{coletor?.fechar();coletor=null;await espera(()=>locks.size===0);};
  try{
    coletor=await abrir('u1');
    navegador.onLine=false;
    eventos.dispatchEvent(new Event('offline'));
    await coletor.request('coletor_baixar',{designacao_id:'10',item_id:'1',quantidade:'2',motivo:'',sugestao:''});
    assert.equal(coletor.pendentes(),1);
    await fechar();
    await assert.rejects(abrir('u2','10'),/não disponível/);
    await espera(()=>locks.size===0);
    coletor=await abrir('u1','10');
    let lista=await coletor.request('coletor_listar',{});
    assert.equal(lista.itens.length,2);
    assert.equal(lista.itens[0].quantidade_separada,'2');
    await assert.rejects(coletor.request('coletor_abrir',{designacao_id:'11'}),/Conecte/);
    await assert.rejects(coletor.request('coletor_baixar',{designacao_id:'11',item_id:'3',quantidade:'2'}),/Conecte/);
    await coletor.request('coletor_baixar',{designacao_id:'10',item_id:'2',quantidade:'2',motivo:'',sugestao:''});
    assert.equal(coletor.pendentes(),2);
    navegador.onLine=true;
    eventos.dispatchEvent(new Event('online'));
    await espera(()=>notificacoes.some(n=>!n.sync&&n.erro?.includes('Sem comunicação')));
    assert.equal(coletor.pendentes(),2);
    eventos.dispatchEvent(new Event('online'));
    await espera(()=>coletor.pendentes()===0&&notificacoes.some(n=>!n.sync&&n.pendentes===0&&n.rede));
    assert.equal(chamadas.filter(op=>op==='coletor_baixar').length,2);
    assert.equal(servidor.filter(i=>i.designacao_id==='10').every(i=>i.quantidade_separada==='2'),true);
    lista=await coletor.request('coletor_listar',{});
    assert.equal(lista.itens.length,3);
  }finally{
    await fechar();
    for(const [k,d] of antigos)d?Object.defineProperty(globalThis,k,d):delete globalThis[k];
  }
});
