// Exercita o transporte real com relógio e rede simulados; nenhuma chamada externa.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
let n=0;
function ambiente(fetcher){
 let next=0;const timers=new Map(),calls=[];
 const c=vm.createContext({AbortController,TextEncoder,setTimeout:(fn,ms)=>{timers.set(++next,{fn,ms});return next;},clearTimeout:id=>timers.delete(id),fetch:(u,o)=>{calls.push(o);return fetcher(u,o);}});
 vm.runInContext(read('global/js/auth-dev.js'),c);
 return {run:(s)=>vm.runInContext(s,c),c,timers,calls,disparar(ms){const entrada=[...timers].find(([,v])=>v.ms===ms);assert.ok(entrada,'timer '+ms);timers.delete(entrada[0]);entrada[1].fn();}};
}
const resposta=d=>({ok:true,headers:{get:()=> 'application/json'},json:async()=>d});
const nunca=()=>new Promise(()=>{});
async function t(nome,fn){await fn();console.log(nome+' | OK');n++;}
(async()=>{
 await t('Consulta rápida cancela ambos os temporizadores',async()=>{const a=ambiente(async()=>resposta({sucesso:true}));a.c.aviso=()=>assert.fail('aviso indevido');assert.equal((await a.run('devAuthPost({acao:"listarLancamentosDev"},aviso)')).sucesso,true);assert.equal(a.timers.size,0);assert.equal(a.calls.length,1);});
 await t('Aviso em 5 s sem segunda chamada',async()=>{let resolve,avisos=0;const a=ambiente(()=>new Promise(r=>resolve=r));a.c.aviso=()=>avisos++;const p=a.run('devAuthPost({acao:"listarSolicitacoes"},aviso)');a.disparar(5000);assert.equal(avisos,1);assert.equal(a.calls.length,1);resolve(resposta({sucesso:true}));await p;assert.equal(a.timers.size,0);});
 await t('Consulta sem resposta termina em 20 s mesmo se fetch ignorar abort',async()=>{const a=ambiente(nunca);const p=a.run('devAuthPost({acao:"listarUsuarios"})');a.disparar(20000);await assert.rejects(p,/Consulta indisponível/);assert.equal(a.calls[0].signal.aborted,true);assert.equal(a.timers.size,0);assert.equal(a.calls.length,1);});
 await t('JSON incompleto também respeita o limite',async()=>{const a=ambiente(async()=>({...resposta(null),json:nunca}));const p=a.run('devAuthPost({acao:"listarEntregadoresDev"})');await Promise.resolve();a.disparar(20000);await assert.rejects(p,/tempo de espera/);assert.equal(a.timers.size,0);});
 await t('Nova tentativa manual após timeout funciona',async()=>{let tentativas=0;const a=ambiente(()=>++tentativas===1?nunca():Promise.resolve(resposta({sucesso:true})));const p=a.run('devAuthPost({acao:"listarLancamentosDev"})');a.disparar(20000);await assert.rejects(p);assert.equal(a.calls.length,1);assert.equal((await a.run('devAuthPost({acao:"listarLancamentosDev"})')).sucesso,true);assert.equal(a.calls.length,2);});
 await t('Escrita conserva 45 s e nunca repete automaticamente',async()=>{const a=ambiente(nunca);a.c.aviso=()=>assert.fail('aviso indevido');const p=a.run('devAuthPost({acao:"salvarLancamentoDev"},aviso)');assert.deepEqual([...a.timers.values()].map(v=>v.ms),[45000]);a.disparar(45000);await assert.rejects(p,/Não repita automaticamente/);assert.equal(a.calls.length,1);assert.equal(a.calls[0].signal.aborted,true);});
 await t('Resposta de acesso negado continua distinta de falha de comunicação',async()=>{const a=ambiente(async()=>resposta({sucesso:false}));assert.equal((await a.run('devAuthPost({acao:"listarUsuarios"})')).sucesso,false);assert.equal(a.timers.size,0);});
 await t('Falha de rede cancela aviso e limite',async()=>{const a=ambiente(async()=>{throw Error('rede');});a.c.aviso=()=>{};await assert.rejects(a.run('devAuthPost({acao:"listarSolicitacoes"},aviso)'));assert.equal(a.timers.size,0);});
 await t('Falha no aviso não interrompe consulta',async()=>{let resolve;const a=ambiente(()=>new Promise(r=>resolve=r));a.c.aviso=()=>{throw Error('UI');};const p=a.run('devAuthPost({acao:"listarUsuarios"},aviso)');a.disparar(5000);resolve(resposta({sucesso:true}));assert.equal((await p).sucesso,true);});
 await t('Resposta tardia não altera resultado de consulta encerrada',async()=>{let resolve;const a=ambiente(()=>new Promise(r=>resolve=r));const p=a.run('devAuthPost({acao:"listarUsuarios"})');a.disparar(20000);await assert.rejects(p);resolve(resposta({sucesso:true}));await Promise.resolve();assert.equal(a.timers.size,0);assert.equal(a.calls.length,1);});
 await t('Quatro painéis avisam demora e preservam exibição durante consulta válida',()=>{for(const f of ['admin/admin.js','entregas/lancamentos-dev.js','entregas/cadastro-dev.js','solicitacoes/consulta-dev.js']){const s=read(f);assert.ok(s.includes('Exibindo os últimos dados confirmados'),f);assert.ok(s.includes('if(!manter)'),f);}});
 await t('Diálogos não disputam autofocus ao carregar página',()=>{for(const f of ['admin/usuarios.html','entregas/index.html','entregas/lancamentos-dev.html','solicitacoes/index.html'])assert.ok(!/\bautofocus\b/.test(read(f)),f);});
 console.log(`ESTABILIDADE DEV: ${n} testes aprovados; sem rede real.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
