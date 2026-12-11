// Gera serviços candidatos, sem implantação e sem ler segredos.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export function prepararProducao(s){
 const exact=(a,b)=>{if(s.split(a).length!==2)throw Error("Contrato de produção divergente: "+a.slice(0,70));s=s.replace(a,b)};
 exact("const BASE='https://lnvasplogizmwksncqhs.supabase.co';","const BASE='https://vhjmucuhtgljqskxuhim.supabase.co';");
 exact("const ORIGEM='https://paixa-o.github.io';","const ORIGENS=new Set(['https://bigmaisemcasa.github.io','https://paixa-o.github.io']);");
 exact("const versao='producao-dev-homologacao-v2';","const versao='producao-oficial-v1';");
 exact("if(origin===ORIGEM)","if(ORIGENS.has(origin))");
 exact("if(origin&&origin!==ORIGEM)","if(origin&&!ORIGENS.has(origin))");
 exact("if(env('SUPABASE_URL')!==BASE)falhar(503,'Ambiente experimental indisponível.');","if(env('SUPABASE_URL')!==BASE||env('BIGMAIS_PRODUCAO_OFICIAL_ATIVA')!=='sim')falhar(503,'Operação oficial indisponível.');");
 // Preserve normal account filter; special official admin must pass database admin context before any business RPC.
 exact("||!/^\\S+@example\\.com$/i.test(u.email??'')","||typeof u.email!=='string'");
 exact("   let d=await lerJson(req);",`   const comum=/^\\S+@example\\.com$/i.test(u.email);
   if(!comum){
    const admin=env('BIGMAIS_ADMIN_EMAIL_OFICIAL');
    if(!admin||u.email.toLowerCase()!==admin.toLowerCase())falhar(401,'Sessão inválida.');
    const c=contexto(await api('/rest/v1/rpc/bigmais_exp_producao_contexto_v2',secret,null,{p_auth_id:u.id,p_session_id:cl.session_id,p_area:'painel'}));
    if(c.administrador!==true||c.area!=='painel')falhar(403,'Acesso não autorizado.');
   }
   let d=await lerJson(req);
   if(!comum&&typeof d?.op==='string'&&d.op.startsWith('coletor_'))falhar(403,'Acesso ao coletor indisponível.');
`);
 exact("   const real=inicial.piloto_real===true;","   const real=inicial.piloto_real===true;\n   if(!real)falhar(423,'Operação oficial não habilitada no banco.');");
 exact("Gravação experimental ainda bloqueada.","Gravação oficial ainda bloqueada.");
 exact("Lote fictício não permitido no piloto real.","Lote fictício não permitido na operação oficial.");
 exact("real?versao+'-piloto-real'","real?versao+'-operacao-oficial'");
 // For every context-backed operation require official-mode confirmation, not just import.
 exact("   const inicial=await ctx();","   const inicial=await ctx();\n   if(inicial.piloto_real!==true)falhar(423,'Operação oficial não habilitada no banco.');");
 return s;
}
export function prepararCliente(s){
 const exact=(a,b)=>{if(s.split(a).length!==2)throw Error("Contrato de consulta divergente: "+a.slice(0,70));s=s.replace(a,b)};
 exact("const headers = {'Access-Control-Allow-Origin':'*',","const ORIGENS=new Set(['https://bigmaisemcasa.github.io','https://paixa-o.github.io']);\nexport function criarConsultaCliente({env,fetcher,cryptoImpl}){\nreturn async (req)=>{\nconst origin=req.headers.get('origin')||'';\nconst headers = {");
 exact("'X-Content-Type-Options':'nosniff'};","'X-Content-Type-Options':'nosniff','Vary':'Origin'};\nif(ORIGENS.has(origin))headers['Access-Control-Allow-Origin']=origin;");
 exact("const reply=(data:unknown,status=200)","const reply=(data,status=200)");
 exact("Deno.serve(async (req:Request)=>{","  if(origin&&!ORIGENS.has(origin))return reply({erro:'nao_encontrado'},403);");
 exact("    const reader=req.body?.getReader();","    if(env('SUPABASE_URL')!=='https://vhjmucuhtgljqskxuhim.supabase.co'||env('BIGMAIS_CONSULTA_OFICIAL_ATIVA')!=='sim')return reply({erro:'indisponivel'},503);\n    const reader=req.body?.getReader();");
 exact("const body=JSON.parse(raw), entrada=typeof body.codigo==='string'?body.codigo.trim():'';","let body;try{body=JSON.parse(raw);}catch{return reply({erro:'entrada'},400);}\n    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='codigo'))return reply({erro:'entrada'},400);\n    const entrada=typeof body.codigo==='string'?body.codigo.trim():'';");
 exact("await crypto.subtle.digest","await cryptoImpl.subtle.digest");
 exact("Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), url=Deno.env.get('SUPABASE_URL')","env('SUPABASE_SERVICE_ROLE_KEY'), url=env('SUPABASE_URL')");
 exact("await fetch(url+","await fetcher(url+");
 exact("body:JSON.stringify({p_codigo:codigo,p_origem:hash})});","body:JSON.stringify({p_codigo:codigo,p_origem:hash}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});");
 exact("\n});","\n};\n}");
 return s;
}
export function gerar(destino){
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok(isAbsolute(destino)&&!resolve(destino).startsWith(root+sep)&&resolve(destino)!==root,'Saída deve estar fora do repositório');
 assert.ok(!existsSync(destino),'Não sobrescrever saída');
 const ler=p=>readFileSync(resolve(root,p),'utf8');
 const out=(p,s)=>writeFileSync(resolve(destino,p),s,{flag:'wx',mode:0o600});
 const prod=prepararProducao(ler('supabase/functions/bigmais-producao-dev/handler.mjs'));
 const cliente=prepararCliente(ler('supabase/functions/bigmais-consulta-cliente-dev/index.ts'));
 assert.ok(!prod.includes('lnvasplogizmwksncqhs')&&!cliente.includes('lnvasplogizmwksncqhs'));
 mkdirSync(resolve(destino,'bigmais-producao'),{recursive:true,mode:0o700});
 mkdirSync(resolve(destino,'bigmais-consulta-cliente'),{recursive:true,mode:0o700});
 out('bigmais-producao/handler.mjs',prod);
 out('bigmais-producao/importador-csv.mjs',ler('producao/importador-csv.mjs'));
 out('bigmais-producao/index.ts',"import {criarHandler} from './handler.mjs';\nimport {prepararImportacao} from './importador-csv.mjs';\nDeno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto,normalizar:prepararImportacao,gravacao:Deno.env.get('BIGMAIS_PRODUCAO_GRAVACAO_ATIVA')==='sim',permissoesV2:true,permissoesV2Escrita:true,permissoesV2Importacao:true,pilotoReal:true}));\n");
 out('bigmais-consulta-cliente/handler.mjs',cliente);
 out('bigmais-consulta-cliente/index.ts',"import {criarConsultaCliente} from './handler.mjs';\nDeno.serve(criarConsultaCliente({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto}));\n");
 out('NAO-IMPLANTAR.json',JSON.stringify({status:'BLOQUEADO',funcoes:[{slug:'bigmais-producao',verify_jwt:true},{slug:'bigmais-consulta-cliente',verify_jwt:false}],pendencias:['SQL completo','validação do modo oficial inclusive coletor','backup e restauração','homologação','autorização']},null,2)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))gerar(process.argv[2]);
