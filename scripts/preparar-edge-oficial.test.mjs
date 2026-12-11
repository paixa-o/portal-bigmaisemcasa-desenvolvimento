import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gerar} from './preparar-edge-oficial.mjs';
const temp=mkdtempSync(join(tmpdir(),'edge-ensaio-')),root=join(temp,'saida');
gerar(root);
const {criarHandler}=await import(pathToFileURL(join(root,'bigmais-producao/handler.mjs')));
const {criarConsultaCliente}=await import(pathToFileURL(join(root,'bigmais-consulta-cliente/handler.mjs')));
const base='https://vhjmucuhtgljqskxuhim.supabase.co',uid='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002';
const jwt='e30.'+Buffer.from(JSON.stringify({sub:uid,role:'authenticated',session_id:sid})).toString('base64url')+'.sig';
const req=(d,origin='https://bigmaisemcasa.github.io')=>new Request(base,{method:'POST',headers:{origin,authorization:'Bearer '+jwt,'content-type':'application/json'},body:JSON.stringify(d)});
function ambiente({ativa=true,email='pessoa@example.com',admin=false,modo=true,grava=false,ambiente=base}={}){
 const log=[];
 const env=k=>({SUPABASE_URL:ambiente,BIGMAIS_PRODUCAO_OFICIAL_ATIVA:ativa?'sim':'nao',BIGMAIS_ADMIN_EMAIL_OFICIAL:'admin@teste.invalid',SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:'sb_publishable_'+'teste'}),SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_'+'teste'})})[k];
 const fetcher=async(url,o)=>{const path=url.slice(base.length),body=o.body?JSON.parse(o.body):null;log.push({path,body});if(path==='/auth/v1/user')return Response.json({id:uid,email});if(path.endsWith('contexto_v2'))return Response.json({modo:'PREVIA',gravacao_liberada:false,revisao:'0',lojas:[{id:'A',numero:'1',rotulo:'A'}],piloto_real:modo,area:body.p_area,administrador:admin,acoes:[]});throw Error('RPC inesperada');};
 return {log,handler:criarHandler({env,fetcher,cryptoImpl:crypto,normalizar:()=>({resumo:{itens:1},pedidos:[{pedido:{loja_id:'A',pedido_id:'123'},itens:[{}]}]}),gravacao:grava,permissoesV2:true,permissoesV2Escrita:true,permissoesV2Importacao:true,pilotoReal:true})};
}
test('produção bloqueada por padrão, ambiente e origem',async()=>{
 for(const a of [ambiente({ativa:false}),ambiente({ambiente:'https://lnvasplogizmwksncqhs.supabase.co'})]){assert.equal((await a.handler(req({op:'contexto_v2',area:'painel'}))).status,503);assert.equal(a.log.length,0);}
 const a=ambiente();assert.equal((await a.handler(req({op:'contexto_v2',area:'painel'},'https://externo.invalid'))).status,403);assert.equal(a.log.length,0);
});
test('conta comum e administrador explicitamente confirmado pelo banco',async()=>{
 for(const opt of [{},{email:'admin@teste.invalid',admin:true}]){const a=ambiente(opt);assert.equal((await a.handler(req({op:'contexto_v2',area:'painel'}))).status,200);}
 for(const opt of [{email:'admin@teste.invalid'},{email:'outro@teste.invalid',admin:true}]){const a=ambiente(opt);assert.ok([401,403].includes((await a.handler(req({op:'contexto_v2',area:'painel'}))).status));}
 const a=ambiente({email:'admin@teste.invalid',admin:true});assert.equal((await a.handler(req({op:'coletor_listar',dados:{}}))).status,403);assert.ok(!a.log.some(x=>x.path.endsWith('coletor_v1')));
});
test('modo do banco precisa estar confirmado e gravação é independente',async()=>{
 const a=ambiente({modo:false});assert.equal((await a.handler(req({op:'contexto_v2',area:'painel'}))).status,423);
 const b=ambiente();const arquivos={completo:Buffer.from('arquivo A').toString('base64'),rotas:Buffer.from('arquivo B').toString('base64')};const r=await b.handler(req({op:'previa_v2',...arquivos}));assert.equal(r.status,200);assert.equal((await r.json()).gravacao_liberada,false);assert.equal((await b.handler(req({op:'confirmar_v2',...arquivos}))).status,423);
});
test('consulta pública bloqueada, entrada limitada, contratos e respostas de limite',async()=>{
 let chamadas=0,status='ok';
 const env=k=>({SUPABASE_URL:base,SUPABASE_SERVICE_ROLE_KEY:'chave-sintetica',BIGMAIS_CONSULTA_OFICIAL_ATIVA:'sim'})[k];
 const fetcher=async(url,o)=>{chamadas++;assert.ok(url.endsWith('/bigmais_exp_consultar_cliente'));const d=JSON.parse(o.body);assert.match(d.p_origem,/^[a-f0-9]{64}$/);return Response.json(status==='ok'?{tipo:'DEV',consultaBasica:true}: {erro:status});};
 const off=criarConsultaCliente({env:k=>k==='BIGMAIS_CONSULTA_OFICIAL_ATIVA'?undefined:env(k),fetcher,cryptoImpl:crypto});
 const h=criarConsultaCliente({env,fetcher,cryptoImpl:crypto});
 assert.equal((await off(req({codigo:'DEV-202612-0001'}))).status,503);
 assert.equal((await h(req({codigo:'DEV-202612-0001'},'https://externo.invalid'))).status,403);
 assert.equal((await h(req({codigo:'x'}))).status,404);
 assert.equal((await h(req({codigo:'DEV-202612-0001',extra:true}))).status,400);
 assert.equal(chamadas,0);
 for(const codigo of ['DEV-202612-0001','a'.repeat(32)]){const r=await h(req({codigo}));assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');}
 status='limite';assert.equal((await h(req({codigo:'DEV-202612-0001'}))).status,429);
 status='nao_encontrado';assert.equal((await h(req({codigo:'DEV-202612-0001'}))).status,404);
});
test.after(()=>rmSync(temp,{recursive:true,force:true}));
