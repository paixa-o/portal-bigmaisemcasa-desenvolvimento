import { abrirColetor, interpretarEtiquetaBalanca } from '../producao/coletor-ui.mjs?v=10';
const BASE="https://lnvasplogizmwksncqhs.supabase.co",KEY="sb_publishable_G0evilg_wK4-Plt52KQYtA_BJ-PbVgk",$=id=>document.getElementById(id);
const TTL=12*60*60*1000,INATIVO=60*60*1000;
let sessao=null,fechar=null,geracao=0,ocupado=false,renovando=null,install=null,timer=null;
const msg=t=>{$('status').textContent=t;};
const jwt=t=>typeof t==='string'&&t.length<=12000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
function claims(t){try{const p=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p+'='.repeat((4-p.length%4)%4)));}catch{return null;}}
function authDados(d,login,anterior=null){const c=claims(d?.access_token);if(d?.ok!==true||d.login!==login||d.tipo!=='interno'||!jwt(d.access_token)||c?.role!=='authenticated'||!c.sub||!c.session_id||!Number.isFinite(c.exp)||!Number.isFinite(d.expires_in)||d.expires_in<=0||typeof d.refresh_token!=='string'||d.refresh_token.length<8||d.refresh_token.length>2048||/\s/.test(d.refresh_token))throw Error('Acesso interno não confirmado.');if(anterior&&(claims(anterior.token)?.sub!==c.sub||claims(anterior.token)?.session_id!==c.session_id))throw Error('Identidade da sessão divergente.');const expira=Math.min(c.exp*1000,Date.now()+d.expires_in*1000)-10000;if(expira<=Date.now())throw Error('Sessão indisponível.');return {token:d.access_token,refresh:d.refresh_token,expira,login};}
async function api(path,body,token,signal){const headers={apikey:KEY,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;const r=await fetch(BASE+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:signal||AbortSignal.timeout(30000)});const d=await r.json().catch(()=>null);if(!r.ok||!d||d.ok!==true){const e=Error(r.status===429?'Muitas tentativas. Tente novamente mais tarde.':d?.mensagem||'Operação não confirmada.');e.status=r.status;throw e;}return d;}
function prazo(s){return Math.min(s.inicio+TTL,s.atividade+INATIVO);}
function encerrar(texto='Sessão encerrada.',revogar=true){const anterior=sessao;geracao++;sessao=null;renovando=null;clearTimeout(timer);fechar?.();fechar=null;$('tarefas').replaceChildren();$('tarefas').hidden=true;$('sair').hidden=true;$('acesso').hidden=false;$('senha').value='';msg(texto);if(revogar&&anterior?.token)fetch(BASE+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+anterior.token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)}).catch(()=>{});}
function agendar(){clearTimeout(timer);if(sessao)timer=setTimeout(()=>{if(sessao&&Date.now()>=prazo(sessao))encerrar('Sessão encerrada por segurança. Entre novamente.');else agendar();},Math.max(1000,prazo(sessao)-Date.now()));}
async function tokenAtual(s,g){if(sessao!==s||g!==geracao||Date.now()>=prazo(s)){if(sessao===s)encerrar('Sessão expirada. Entre novamente.');throw Error('Sessão indisponível.');}
 if(s.expira>Date.now()+60000)return s.token;
 if(!renovando){const tarefa=(async()=>{try{const d=await api('/functions/v1/bigmais-autenticacao',{op:'renovarSessaoPortal',dados:{login:s.login,tipo:'interno',refresh_token:s.refresh}});if(sessao!==s||g!==geracao)throw Error('Sessão encerrada.');Object.assign(s,authDados(d,s.login,s));return s.token;}catch(e){if(sessao===s&&[400,401,403].includes(e.status))encerrar('Sessão indisponível. Entre novamente.');throw e;}})();renovando=tarefa;tarefa.finally(()=>{if(renovando===tarefa)renovando=null;}).catch(()=>{});}
 return renovando;
}
$('login').addEventListener('submit',async e=>{e.preventDefault();if(ocupado||sessao)return;const login=$('usuario').value.trim().toLowerCase();let senha=$('senha').value;$('senha').value='';if(!/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(login)){msg('Informe um usuário válido.');return;}ocupado=true;$('entrar').disabled=true;msg('Autenticando…');try{const d=await api('/functions/v1/bigmais-autenticacao',{op:'entrarUsuarioExperimental',dados:{login,senha,renovacao:true}});senha='';const now=Date.now(),s={...authDados(d,login),inicio:now,atividade:now};sessao=s;const g=++geracao;$('acesso').hidden=true;$('tarefas').hidden=false;$('sair').hidden=false;msg('');agendar();const atual=()=>sessao===s&&g===geracao;fechar=abrirColetor({host:$('tarefas'),atual,request:async(op,dados,signal)=>{const t=await tokenAtual(s,g);if(!atual())throw Error('Sessão indisponível.');const r=await api('/functions/v1/bigmais-producao-dev',{op,dados},t,signal);if(!atual()||r.homologacao!==true)throw Error('Operação não confirmada.');return r;}});}catch(e){encerrar(e.message||'Não foi possível entrar.',!!sessao);}finally{senha='';ocupado=false;$('entrar').disabled=false;}});
$('sair').addEventListener('click',()=>encerrar());
for(const tipo of ['pointerdown','keydown','input'])document.addEventListener(tipo,e=>{if(e.isTrusted&&sessao){if(Date.now()>=prazo(sessao)){encerrar('Sessão expirada. Entre novamente.');return;}sessao.atividade=Date.now();agendar();}},{passive:true});
document.addEventListener('visibilitychange',()=>{if(sessao&&Date.now()>=prazo(sessao))encerrar('Sessão expirada. Entre novamente.');});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;$('instalar').hidden=false;});
$('instalar').addEventListener('click',async()=>{if(!install)return;const p=install;install=null;$('instalar').hidden=true;try{await p.prompt();}catch{}});
window.addEventListener('appinstalled',()=>{$('instalar').hidden=true;install=null;});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});

// Diagnóstico local: interpreta o formato observado, não consulta API nem executa baixa.
function resumirLeituraEtiqueta(codigo,origem){
 const s=String(codigo);
 if(!s.trim()||s.length>256)return null;
 const e=interpretarEtiquetaBalanca(s);return JSON.stringify(s)+' | '+s.length+' caracteres | '+(/^[0-9]+$/.test(s)?'numérico':'não exclusivamente numérico')+' | '+origem+(e?.valida?' | Formato balança: bloco '+e.identificacao+' | '+'campo variável '+e.campoVariavel+' (preço/peso não determinado) | DV válido':e?' | Formato balança inválido':' | Código direto (SKU/EAN, sem extrair peso)');
}
const testeEtiquetas=$('testeEtiquetas'),testeCodigo=$('testeCodigo'),testeResultado=$('testeResultado'),testeStatus=$('testeStatus');
let leiturasEtiqueta=[];
function registrarEtiqueta(origem){
 const linha=resumirLeituraEtiqueta(testeCodigo.value,origem);
 if(!linha){testeStatus.textContent='Bipe ou informe um código válido.';testeCodigo.focus();return;}
 if(leiturasEtiqueta.length>=30){testeStatus.textContent='Limite de 30 leituras. Copie o resultado e limpe a lista.';return;}
 leiturasEtiqueta.push(linha);testeResultado.value=leiturasEtiqueta.join('\n');testeCodigo.value='';testeStatus.textContent=leiturasEtiqueta.length+' leitura(s) registrada(s) somente nesta tela.';testeCodigo.focus();
}
testeCodigo.addEventListener('keydown',e=>{if(e.key==='Enter'||(e.key==='Tab'&&!e.shiftKey&&testeCodigo.value.trim())){e.preventDefault();registrarEtiqueta(e.key);}});
$('testeRegistrar').addEventListener('click',()=>registrarEtiqueta('manual'));
$('testeLimpar').addEventListener('click',()=>{leiturasEtiqueta=[];testeCodigo.value='';testeResultado.value='';testeStatus.textContent='Leituras limpas.';testeCodigo.focus();});
$('testeTeclado').addEventListener('change',e=>{testeCodigo.inputMode=e.target.checked?'text':'none';testeCodigo.focus();});
testeEtiquetas.addEventListener('toggle',()=>{if(testeEtiquetas.open)testeCodigo.focus();});
