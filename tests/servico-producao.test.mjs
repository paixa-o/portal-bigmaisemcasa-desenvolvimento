import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const base='https://example.invalid',chave='publica-ficticia',token='token-ficticio';
const source=readFileSync(new URL('../global/js/servico-supabase.js',import.meta.url),'utf8');
const ref="  const validarServidor = async (body, signal) => {\n    if (!atual()) throw Error('Sessão indisponível.');\n    let r;\n    try {\n      r = await fetch(BASE + '/functions/v1/bigmais-producao-dev', {\n        method: 'POST',\n        headers: {\n          apikey: EDGE_PUBLIC_KEY,\n          Authorization: 'Bearer ' + token,\n          'Content-Type': 'application/json',\n        },\n        body: JSON.stringify(body),\n        cache: 'no-store',\n        credentials: 'omit',\n        redirect: 'error',\n        signal,\n      });\n    } catch {\n      throw Error('Não foi possível validar no servidor experimental. Tente novamente.');\n    }\n    if (!atual()) throw Error('Sessão indisponível.');\n    let data;\n    try {\n      data = await r.json();\n    } catch {\n      throw Error('Resposta de validação inválida.');\n    }\n    if (!r.ok || data?.ok !== true)\n      throw Error(\n        typeof data?.mensagem === 'string' ? data.mensagem : 'Validação do servidor não confirmada.'\n      );\n    return data;\n  };\nconst coletorAnterior = async (op, dados, signal) => {\n        if (!atual()) throw Error('Sessão indisponível.');\n        const r = await fetch(BASE + '/functions/v1/bigmais-producao-dev', {\n          method: 'POST',\n          headers: {\n            apikey: EDGE_PUBLIC_KEY,\n            Authorization: 'Bearer ' + token,\n            'Content-Type': 'application/json',\n          },\n          body: JSON.stringify({ op, dados }),\n          cache: 'no-store',\n          credentials: 'omit',\n          redirect: 'error',\n          signal,\n        });\n        if (!atual()) throw Error('Sessão indisponível.');\n        const x = await r.json();\n        if (!r.ok || x?.ok !== true || x.homologacao !== true)\n          throw Error(x?.mensagem || 'Operação não confirmada.');\n        return x;\n      };";
const resultado=async fn=>{try{return {ok:true,valor:await fn()};}catch(e){return {ok:false,erro:e.message};}};
const signal={teste:true};
function ambiente(code,caso){
  const log=[];
  let checks=0;
  const atual=()=>{log.push('sessao');return caso.disponivel&&(!caso.revogar||checks++===0);};
  const fetch=async(url,opts)=>{
    log.push({url,opts});
    if(caso.rede)throw Error('Falha de rede simulada');
    return {ok:caso.http,status:caso.http?200:403,json:async()=>{
      log.push('json');
      if(caso.json)throw Error('JSON inválido');
      return caso.data;
    }};
  };
  const ctx=vm.createContext({BASE:base,EDGE_PUBLIC_KEY:chave,token,atual,fetch});
  vm.runInContext(code,ctx);
  return {ctx,log,atual};
}
const call=(c,n,...args)=>vm.runInContext(n,c.ctx)(...args);
const comparar=async (caso,n,nn,args)=>{
  const a=ambiente(ref,caso),b=ambiente(source,caso);
  assert.equal(JSON.stringify(await resultado(()=>call(b,nn,base,chave,()=>token,b.atual,...args))),JSON.stringify(await resultado(()=>call(a,n,...args))));
  assert.equal(JSON.stringify(b.log),JSON.stringify(a.log));
  for(const log of b.log.filter(x=>typeof x==='object'))assert.equal(log.opts.signal,signal);
};
const casos=[];
for(const disponivel of [true,false])for(const revogar of [true,false])for(const rede of [true,false])for(const http of [true,false])for(const json of [true,false])for(const data of [null,{ok:true,homologacao:true},{ok:true,homologacao:false},{ok:false,mensagem:'Teste'},{ok:false,mensagem:17}]){
  casos.push({disponivel,revogar,rede,http,json,data});
}
test('prévia de produção preserva requisição, cancelamento, sessão e resposta',async()=>{
  for(const caso of casos)await comparar(caso,'validarServidor','portalValidarProducao',[{op:'validar',dados:{teste:1}},signal]);
});
test('coletor preserva requisição, homologação, sessão e resposta',async()=>{
  for(const caso of casos)await comparar(caso,'coletorAnterior','portalSolicitarColetor',['teste',{teste:1},signal]);
});
test('controlador principal delega todas as chamadas HTTP fetch diretas',()=>{
  const controller=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
  assert.equal((controller.match(/\bfetch\s*\(/g)||[]).length,0);
});

test('produção inicia previsão no dia de Brasília; separação oferece janela operacional',()=>{
  for(const modulo of ['painel-ui','departamentos-ui']){
    const src=readFileSync(new URL('../producao/'+modulo+'.mjs',import.meta.url),'utf8');
    const trecho=src.match(/function dataPrevisaoHoje\(agora = new Date\(\)\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(trecho,modulo);
    const calc=vm.runInNewContext(trecho+'\ndataPrevisaoHoje');
    assert.equal(calc(new Date('2026-12-10T01:59:59Z')),'2026-12-09');
    assert.equal(calc(new Date('2026-12-10T03:00:00Z')),'2026-12-10');
    if(modulo==='painel-ui'){
      assert.match(src,/const hoje = dataPrevisaoHoje\(\);\s*fs\.inicio\.value = hoje;\s*fs\.fim\.value = hoje;/);
      assert.match(src,/const limpar = bot\('Limpar filtros',[\s\S]*?fs\.inicio\.value = '';\s*fs\.fim\.value = '';/);
    }else{
      assert.match(src,/let periodoSelecionado = 'hoje'/);
      assert.match(src,/const limpar = bot\('Limpar filtros',[\s\S]*?periodoSelecionado = 'todos'/);
      const fn=src.match(/export function periodoPrevisaoProducao\([\s\S]*?\n\}/)[0].replace('export ','');
      const periodo=vm.runInNewContext(fn+'\nperiodoPrevisaoProducao');
      const normal=(...args)=>JSON.parse(JSON.stringify(periodo(...args)));
      assert.deepEqual(normal('2026-12-11'),{inicio:'2026-12-11',fim:'2026-12-11'});
      assert.deepEqual(normal('2026-12-11','ontem'),{inicio:'2026-12-10',fim:'2026-12-10'});
      assert.deepEqual(normal('2026-12-11','amanha'),{inicio:'2026-12-12',fim:'2026-12-12'});
      assert.deepEqual(normal('2026-12-31','todos'),{inicio:'2026-12-30',fim:'2027-01-01'});
      assert.deepEqual(normal('2027-01-01','todos'),{inicio:'2026-12-31',fim:'2027-01-02'});
    }
  }
});

test('seleção múltipla de produtos usa SKU exato e cruza pedidos por loja',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/export function /g,'function ');
 const ctx=vm.createContext({});vm.runInContext(src,ctx);
 const catalogo=vm.runInContext('catalogoProdutosProducao',ctx),filtro=vm.runInContext('correspondeSelecaoProducao',ctx),normalizar=vm.runInContext('normalizarBuscaProducao',ctx);
 const a={sku:'608',descricao:'Pão francês',ean:'123',loja_id:'9',pedido_id:'1'}, b={...a,pedido_id:'2'}, c={...a,sku:'0608',loja_id:'8'}, d={...a,sku:'551'};
 assert.equal(catalogo([a,b,c,d]).length,3);
 assert.equal(normalizar(' PÃO '),'pao');
 const pedidos=new Set([JSON.stringify(['9','1'])]),produtos=new Set(['608']);
 assert.deepEqual([a,b,c,d].filter(i=>filtro(i,pedidos,produtos)),[a]);
 assert.equal(filtro(c,pedidos,produtos,true),false);
 assert.equal(filtro(d,pedidos,produtos,false,true),true);
 assert.equal(filtro(c,new Set(),new Set()),true);
 assert.match(src,/const rows = visiveis\(\)\.filter\(elegivelMapaProducao\);[\s\S]*?gerarMapasProducao\(/);
});

test('mapas ocultam busca genérica e não aplicam seu valor residual',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 assert.match(src,/fs\.busca\.closest\('label'\)\.hidden\s*=\s*aba\s*===\s*'mapas'/);
 assert.match(src,/const busca = abaAtual === 'mapas' \? '' : f\.busca\.toLocaleLowerCase\('pt-BR'\)/);
});

test('todas as abas de produção iniciam e restauram o status elegíveis, preservando a escolha manual ao navegar',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 const init=src.slice(src.indexOf("const statusPedido = campo"),src.indexOf("const sit = campo"));
 assert.match(init,/statusPedido\.value = 'ELEGIVEIS';/);
 const limpar=src.slice(src.indexOf("const limpar = bot('Limpar filtros'"),src.indexOf("filtros.append(seletorPedidos.box"));
 assert.match(limpar,/statusPedido\.value = 'ELEGIVEIS';/);
 const aba=src.slice(src.indexOf('function mostrarAba(aba)'),src.indexOf("abaAtual = aba;",src.indexOf('function mostrarAba(aba)')));
 assert.doesNotMatch(aba,/statusPedido\.value\s*=/);
 assert.doesNotMatch(src,/statusForaDosMapas/);
});

test('importação CSV possui ações legíveis e campos nativos padronizados',()=>{
 const js=readFileSync(new URL('../producao/previa-ui.mjs',import.meta.url),'utf8');
 const css=readFileSync(new URL('../producao/producao.css',import.meta.url),'utf8');
 assert.match(js,/producao-importar-campos/);
 assert.match(js,/producao-importar-acoes/);
 assert.match(css,/#previaProducaoV1 button:disabled\s*\{[^}]*color\s*:\s*#526071\s*!important/);
 assert.match(css,/input\[\s*type\s*=\s*(?:"file"|'file'|file)\s*\]::file-selector-button/);
 assert.match(js,/analisarServidor\.disabled = v;/);
});

 test('paginação de produção limita a tabela sem perder o conjunto completo',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 const trecho=src.match(/export function paginaItensProducao\([\s\S]*?\n\}/)[0].replace('export ','');
 const paginar=vm.runInNewContext(trecho+'\npaginaItensProducao');
 const rows=Array.from({length:2950},(_,i)=>i);
 assert.equal(paginar(rows,0).itens.length,100);
 assert.equal(paginar(rows,29).itens.length,50);
 assert.equal(paginar(rows,100).atual,29);
 assert.equal(paginar([],0).paginas,1);
 assert.equal(rows.length,2950);
 assert.match(src,/somenteLeitura \|\| abaAtual !== 'departamentos'/);
 });

test('monitoramento exibe apenas nomes permitidos e métricas numéricas',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 const trecho=src.match(/export function linhasMonitoramentoServidor\([\s\S]*?\n\}/)[0].replace('export ','');
 const linhas=vm.runInNewContext(trecho+'\nlinhasMonitoramentoServidor');
 const v={operacoes:[{operacao:'bigmais_exp_producao_coletor_v1',chamadas:10,media_ms:30,max_ms:500,query:'texto privado'},{operacao:'nao_permitida',chamadas:1,media_ms:1,max_ms:1},{operacao:'bigmais_exp_producao_painel_v2',chamadas:1,media_ms:-1,max_ms:1}]};
 const r=linhas(v);
 assert.equal(r.length,1);assert.equal(r[0][0],'Coletor');assert.equal(r[0][1],'10');assert.equal(r[0].length,4);assert.ok(!JSON.stringify(r).includes('texto privado'));
 assert.equal(linhas(null).length,0);
});

test('prévia e confirmação reutilizam os mesmos arquivos codificados sem nova leitura',()=>{
 const src=readFileSync(new URL('../producao/previa-ui.mjs',import.meta.url),'utf8');
 assert.equal((src.match(/base64\(a\.bytes\)/g)||[]).length,1);
 assert.equal((src.match(/base64\(b\.bytes\)/g)||[]).length,1);
 assert.match(src,/op: 'previa', \.\.\.arquivosCodificados/);
 assert.match(src,/pendente = \{\s*\.\.\.arquivosCodificados,/);
 assert.match(src,/op: 'confirmar',\s*completo: p\.completo,\s*rotas: p\.rotas,/);
 assert.match(src,/remoto\.hash_completo !== a\.hash/);
 assert.match(src,/remoto\.hash_rotas !== b\.hash/);
});

test('monitor de coletores distingue informação antiga e fila desconhecida',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 const trecho=src.match(/export function linhasMonitoramentoColetores\([\s\S]*?\n\}/)[0].replace('export ','');
 const linhas=vm.runInNewContext(trecho+'\nlinhasMonitoramentoColetores');
 const x={equipamento:'abcd1234-1234-4123-8123-123456789abc',revisao:39,pendentes:null,ultima_comunicacao:'2026-12-11T12:00:00Z',ultima_falha:null};
 const r=linhas([x,{...x,revisao:0},{...x,pendentes:2001}],Date.parse('2026-12-11T12:03:00Z'));
 assert.equal(r.length,1);assert.equal(r[0][0],'abcd1234');assert.equal(r[0][3],'Sem notícia recente');assert.equal(r[0][4],'Não informado');assert.equal(r[0][5],'Não reportada');
 assert.equal(linhas([x],Date.parse('2026-12-11T12:01:00Z'))[0][3],'Comunicação recente');
});

 test('cache de produção reaproveita resultados e invalida ao trocar consulta ou filtros',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 const trecho=src.match(/export function criarCacheProducao\([\s\S]*?\n\}/)[0].replace('export ','');
 const criar=vm.runInNewContext(trecho+'\ncriarCacheProducao');
 const cache=criar(),a={},b={};let chamadas=0;
 const calc=()=>++chamadas;
 assert.equal(cache(a,'loja9','itens',calc),1);
 assert.equal(cache(a,'loja9','itens',calc),1);
 assert.equal(cache(a,'loja9','pedidos',calc),2);
 assert.equal(cache(a,'loja8','itens',calc),3);
 assert.equal(cache(b,'loja8','itens',calc),4);
 });

 test('listas operacionais extensas são paginadas sem limitar a geração de mapas',()=>{
 const src=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
 assert.match(src,/paginaItensProducao\(ds,paginaDesignacoes,10\)/);
 assert.match(src,/paginaItensProducao\(rows,paginaAlteracoes,10\)/);
 assert.match(src,/paginaItensProducao\(rows,paginaHabilitacoes,10\)/);
 assert.match(src,/for \(const p of visiveisBusca\(\)\) selecionados.add\(p.chave\)/);
 assert.match(src,/const rows = visiveis\(\)\.filter\(elegivelMapaProducao\)/);
 });
