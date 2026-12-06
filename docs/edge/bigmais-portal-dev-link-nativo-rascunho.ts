
const BASE=Deno.env.get('SUPABASE_URL')!;
const SECRET=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUB='sb_publishable_G0evilg_wK4-Plt52KQYtA_BJ-PbVgk';
const BUCKET='bigmais-comprovantes-dev';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const loginRe=/^[a-z0-9][a-z0-9._@-]{0,119}$/;
const protoRe=/^EST-[0-9]{6}-[0-9]{4,9}$/;
const enc=new TextEncoder();
const fail=(m:string):never=>{throw new Error(m)};
const str=(v:unknown)=>typeof v==='string'?v:'';
const login=(v:unknown)=>str(v).trim().toLowerCase();
const senha=(v:unknown)=>typeof v==='string'&&v.length>=6&&enc.encode(v).length<=72;
const gen=()=>crypto.randomUUID().replaceAll('-','');
const sha=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
function reply(x:unknown,status=200){return new Response(JSON.stringify(x),{status,headers:{...cors,'Content-Type':'application/json'}})}
async function api(path:string,key:string,token:string|null,body?:unknown,method?:string){
 const headers:Record<string,string>={apikey:key,Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(path.startsWith('/rest/')){headers['Content-Profile']='public';headers['Accept-Profile']='public'}
 if(body!==undefined)headers['Content-Type']='application/json';
 const r=await fetch(BASE+path,{method:method??(body===undefined?'GET':'POST'),headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error'});
 if(!r.ok){if(r.status===429)fail('Limite temporário de tentativas.');fail('Operação não autorizada ou não confirmada. HTTP '+r.status+'.')}
 return await r.json().catch(()=>null);
}
const rpc=(name:string,args:unknown,t:string|null=null)=>api('/rest/v1/rpc/'+name,t?PUB:SECRET,t,args);
async function identity(t:string){
 if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t)||t.length>12000)fail('Sessão inválida.');
 const u=await api('/auth/v1/user',PUB,t);
 if(!uuid.test(u?.id??'')||!/^[^\s]+@example\.com$/i.test(u.email??''))fail('Identidade experimental não confirmada.');
 return u;
}
async function storage(path:string,method:string,bytes?:Uint8Array){
 const headers:Record<string,string>={apikey:SECRET,Authorization:'Bearer '+SECRET};
 if(bytes){headers['Content-Type']='application/pdf';headers['x-upsert']='false'}
 return await fetch(BASE+'/storage/v1/object/'+BUCKET+'/'+path,{method,headers,body:bytes,redirect:'error'});
}
function pdfBytes(s:unknown){
 if(typeof s!=='string'||s.length>13981016||s.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))fail('PDF inválido.');
 const b=Uint8Array.from(atob(s as string),c=>c.charCodeAt(0));
 if(b.length<16||b.length>10485760||!/^%PDF-[12]\.[0-9]/.test(new TextDecoder().decode(b.slice(0,8)))||!/%%EOF[\x00\t\n\f\r ]*$/.test(new TextDecoder().decode(b.slice(-2048))))fail('PDF inválido.');
 return b;
}
function base64(b:Uint8Array){let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s)}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply({ok:false,mensagem:'Método indisponível.'},405);
 let op='';
 try{
  if(!BASE||!SECRET)fail('Configuração de servidor indisponível.');
  if(Number(req.headers.get('content-length')||0)>14000000)fail('Requisição muito grande.');
  const raw=await req.text();if(raw.length>14000000)fail('Requisição muito grande.');
  const b=JSON.parse(raw);op=str(b.op);const d=b.dados;
  if(!d||typeof d!=='object'||Array.isArray(d))fail('Dados inválidos.');
  if(op==='entrarUsuarioExperimental'){
   const l=login(d.login),pw=d.senha;if(!loginRe.test(l)||typeof pw!=='string'||pw.length<6||enc.encode(pw).length>256)fail('Usuário ou senha inválidos.');
   const id=await rpc('bigmais_exp_resolver_login_servidor',{p_login:l});
   const valid=id&&['interno','entregador'].includes(id.tipo)&&uuid.test(id.auth_id??'')&&/^[^\s]+@example\.com$/i.test(id.email??'');
   const session=await api('/auth/v1/token?grant_type=password',PUB,null,{email:valid?id.email:'invalid-login-portal@example.invalid',password:pw});
   if(!valid||session?.user?.id!==id.auth_id||typeof session?.access_token!=='string'||!(Number(session.expires_in)>0))fail('Usuário ou senha inválidos.');
   return reply({ok:true,login:l,tipo:id.tipo,access_token:session.access_token,expires_in:Number(session.expires_in),publishable:PUB});
  }
  if(op==='ativarFuncionarioExperimental'){
   const l=login(d.login),c=login(d.codigo),pw=d.senha;
   if(!loginRe.test(l)||!/^[a-f0-9]{32}$/.test(c)||!senha(pw))fail('Confira usuário, código e senha.');
   const a=await rpc('bigmais_exp_ativacao50',{p_login:l,p_codigo:c,p_fase:'verificar',p_uid:null});
   if(!uuid.test(a?.auth_id??'')||typeof a.chapa!=='string'||[l,c,a.chapa.toLowerCase()].includes(pw.toLowerCase()))fail('Código inválido ou senha não permitida.');
   // Consumo atômico antes de alterar a senha: somente uma requisição vence.
   const used=await rpc('bigmais_exp_ativacao50',{p_login:l,p_codigo:c,p_fase:'consumir',p_uid:a.auth_id});
   if(used?.auth_id!==a.auth_id)fail('Código inválido ou já utilizado.');
   try{const r=await api('/auth/v1/admin/users/'+a.auth_id,SECRET,null,{password:pw},'PUT');if((r?.id||r?.user?.id)!==a.auth_id)throw Error();}
   catch{fail('Código consumido, mas a senha não foi confirmada. Procure o administrador para redefinir a senha.');}
   return reply({ok:true});
  }
  // Solicitação sem sessão; não revela existência da conta.
  if(op==='solicitarRedefinicaoDev819'){
   const l=login(d.login);
   if(!loginRe.test(l))return reply({ok:true});
   try{await rpc('bigmais_exp_solicitar_reset_dev819',{p_login:l});}
   catch{return reply({ok:false,mensagem:'Não foi possível confirmar a solicitação. Procure o responsável.'});}
   return reply({ok:true});
  }
  const t=(req.headers.get('authorization')||'').replace(/^Bearer /i,'');
  const u=await identity(t);
  // Novas ações autorizadas no banco; não recebem identidade de ator do navegador.
  if(op==='listarRedefinicoesDev819'||op==='encerrarRedefinicaoDev819'||op==='emitirLinkRecuperacaoNativo819'){
   if(!/^Bearer [^ ]+$/i.test(req.headers.get('authorization')||''))fail('Sessão inválida.');
   if(op==='listarRedefinicoesDev819'){
    const rows=await rpc('bigmais_exp_listar_reset_dev819',{p_ator:u.id});
    if(!Array.isArray(rows)||rows.length>100)fail('Listagem não confirmada.');
    return reply({ok:true,solicitacoes:rows});
   }
   if(op==='encerrarRedefinicaoDev819'){
    if(typeof d.id!=='string'||!/^reset-dev819-[0-9a-f-]{36}$/.test(d.id)||!['Atendida','Recusada'].includes(d.status))fail('Dados inválidos.');
    if(await rpc('bigmais_exp_encerrar_reset_dev819',{p_ator:u.id,p_id:d.id,p_status:d.status})!==true)fail('Encerramento não confirmado.');
    return reply({ok:true});
   }
   if(!uuid.test(d.auth_id??'')||!/^[a-f0-9]{32}$/.test(d.revisao??''))fail('Dados inválidos.');
   const target=await rpc('bigmais_exp_autorizar_link_nativo819',{p_ator:u.id,p_auth_id:d.auth_id,p_revisao:d.revisao});
   if(target?.auth_id!==d.auth_id||typeof target.login!=='string'||!/^[^\s]+@example\.com$/i.test(target.email??''))fail('Emissão não autorizada.');
   const redirectTo='https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/recuperar-senha.html';
   // Supabase Auth emite o link de recuperação; não envia email nem recebe uma nova senha nesta operação.
   const out=await api('/auth/v1/admin/generate_link?redirect_to='+encodeURIComponent(redirectTo),SECRET,SECRET,{type:'recovery',email:target.email});
   if((out?.id||out?.user?.id)!==target.auth_id||typeof out?.action_link!=='string')fail('Emissão não confirmada.');
   let link:URL;
   try{link=new URL(out.action_link)}catch{fail('Emissão não confirmada.')}
   if(link.origin!==new URL(BASE).origin||link.pathname!=='/auth/v1/verify'||link.searchParams.get('type')!=='recovery'||link.searchParams.get('redirect_to')!==redirectTo||!link.searchParams.get('token')||link.username||link.password||link.hash)fail('Emissão não confirmada.');
   return reply({ok:true,login:target.login,link:link.href});
  }
  if(op==='criarUsuarioExperimental'){
   const tipo=d.tipo,chapa=str(d.chapa).trim().toUpperCase();
   if(!['nenhum','individual','operacional'].includes(tipo)||!Array.isArray(d.lojas)||!d.lojas.length||d.lojas.length>100||d.lojas.some((x:unknown)=>typeof x!=='string')||!Array.isArray(d.acoes)||d.acoes.length>31||d.acoes.some((x:unknown)=>typeof x!=='string'))fail('Confira o tipo, lojas e permissões.');
   const l=tipo==='nenhum'?null:tipo==='individual'?chapa.toLowerCase():login(d.login);
   const args={p_login:l,p_nome:str(d.nome).trim(),p_tipo:tipo,p_acoes:tipo==='operacional'?d.acoes:[],p_chapa:chapa,p_cpf:str(d.cpf),p_telefone:str(d.telefone),p_cargo:str(d.cargo).trim(),p_lojas:d.lojas,p_motorista:str(d.motorista),p_ajudante:str(d.ajudante),p_existente:d.existente||null,p_revisao:d.revisao||null};
   if(await rpc('bigmais_exp_preparar_funcionario50',args,t)!==true)fail('Cadastro não autorizado.');
   let uid=null,codigo=null;
   if(tipo!=='nenhum'){
    codigo=gen();const a=await api('/auth/v1/admin/users',SECRET,null,{email:'exp-'+gen()+'@example.com',password:gen()+gen(),email_confirm:true,app_metadata:{bigmais_exp_login:l}});uid=a?.id||a?.user?.id;
    if(!uuid.test(uid??''))fail('Criação Auth não confirmada. Confira antes de repetir.');
   }
   try{
    const r=await rpc('bigmais_exp_criar_funcionario50',{...args,p_auth_id:uid,p_codigo_hash:codigo?await sha(enc.encode(codigo)):null},t);
    if(r?.sucesso!==true||typeof r.id!=='string'||r.auth_id!==uid)fail('Cadastro não confirmado.');
    return reply({ok:true,login:l,codigo,expiraHoras:48,id:r.id});
   }catch{fail('Cadastro não confirmado. Confira a lista de funcionários e de contas Auth antes de repetir.');}
  }
  if(op==='reemitirAtivacaoExperimental'){
   if(!uuid.test(d.auth_id??''))fail('Conta inválida.');
   const c=gen();
   if(await rpc('bigmais_exp_reemitir_ativacao50',{p_auth_id:d.auth_id,p_codigo_hash:await sha(enc.encode(c))},t)!==true)fail('Reemissão não confirmada.');
   return reply({ok:true,codigo:c,expiraHoras:48});
  }
  if(op==='redefinirSenhaExperimental'){
   if(!uuid.test(d.auth_id??'')||!/^[a-f0-9]{32}$/.test(d.revisao??'')||!senha(d.senha))fail('Dados inválidos.');
   const args={p_ator:u.id,p_auth_id:d.auth_id,p_revisao:d.revisao};
   if(await rpc('bigmais_exp_autorizar_reset46',{...args,p_fase:'solicitado'})!==true)fail('Redefinição não autorizada.');
   const r=await api('/auth/v1/admin/users/'+d.auth_id,SECRET,null,{password:d.senha},'PUT');
   if((r?.id||r?.user?.id)!==d.auth_id)fail('Senha não confirmada.');
   if(await rpc('bigmais_exp_autorizar_reset46',{...args,p_fase:'confirmado'})!==true)fail('Auditoria não confirmada. Confira antes de repetir.');
   return reply({ok:true});
  }
  if(op==='concluirPortalExperimental'){
   const p=d.protocolo;if(!protoRe.test(p??'')||d.confirmacao!=='EXP'||!/^[a-f0-9]{32}$/.test(d.revisao??''))fail('Confira protocolo, revisão e confirmação EXP.');
   const prep=await rpc('bigmais_exp_preparar_comprovante',{p_protocolo:p},t);
   if(prep?.protocolo!==p||prep.status!=='Aguardando Financeiro'||prep.revisao!==d.revisao)fail('Estorno indisponível ou alterado.');
   const bytes=pdfBytes(d.pdf),hash=await sha(bytes),key='sb_'+hash;
   const up=await storage(key,'POST',bytes);
   if(!up.ok&&up.status!==409&&up.status!==400)fail('Envio do PDF não confirmado.');
   const saved=await storage(key,'GET');
   if(!saved.ok)fail('PDF não localizado.');
   const got=new Uint8Array(await saved.arrayBuffer());if(got.length!==bytes.length||await sha(got)!==hash)fail('Integridade do PDF não confirmada.');
   const r=await rpc('bigmais_exp_concluir_estorno_servidor',{p_auth_id:u.id,p_protocolo:p,p_revisao:prep.revisao,p_drive_id:key,p_nome:p+'.pdf',p_tamanho:bytes.length,p_sha256:hash});
   if(r?.sucesso!==true||r.protocolo!==p||r.status!=='Concluída')fail('Conclusão não confirmada. Consulte o status antes de repetir.');
   return reply({ok:true,protocolo:p,nome:p+'.pdf'});
  }
  if(op==='baixarPortalExperimental'){
   const p=d.protocolo;if(!protoRe.test(p??''))fail('Protocolo inválido.');
   const m=await rpc('bigmais_exp_ler_comprovante_servidor',{p_auth_id:u.id,p_protocolo:p});
   if(m?.protocolo!==p||m.nome!==p+'.pdf'||!/^sb_[a-f0-9]{64}$/.test(m.driveId??'')||m.driveId!=='sb_'+m.sha256)fail('Comprovante antigo ou ainda não migrado para o Storage.');
   const r=await storage(m.driveId,'GET');if(!r.ok)fail('Comprovante indisponível.');
   const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length!==m.tamanhoBytes||bytes.length>10485760||await sha(bytes)!==m.sha256)fail('Integridade do comprovante não confirmada.');
   return reply({ok:true,protocolo:p,nome:m.nome,bytes:bytes.length,pdf:base64(bytes),mensagem:'TESTE EXPERIMENTAL — SEM VALOR FINANCEIRO. Solicitação '+p+' concluída.'});
  }
  fail('Operação indisponível.');
 }catch(e){
  const msg=e instanceof Error?e.message:'Falha não confirmada.';
  // Mensagem genérica no login, nunca retorna identidade ou informações internas.
  return reply({ok:false,mensagem:op==='entrarUsuarioExperimental'?(msg==='Limite temporário de tentativas.'?msg:'Não foi possível entrar. Confira usuário e senha.'):msg.startsWith('Unexpected')?'Requisição inválida.':msg});
 }
});
