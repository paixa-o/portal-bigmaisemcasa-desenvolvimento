// Servidor LOCAL de desenvolvimento. Nao usar em producao.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = __dirname;
const host = '127.0.0.1';
const port = 8787;
const configPath = path.join(root, 'global', 'config.js');
const disabled = /const\s+URL_API_PLANILHA\s*=\s*["']https:\/\/desenvolvimento\.invalid\/exec["']\s*;/;
function safeConfig() {
  const original = fs.readFileSync(configPath, 'utf8');
  if (!disabled.test(original) || /script\.google\.com/i.test(original)) throw new Error('API original nao esta desativada. Confira global/config.js.');
  const users = /const\s+USUARIOS_PREDEFINIDOS\s*=\s*\[[\s\S]*?\];/;
  if (!users.test(original)) throw new Error('Formato de config.js inesperado.');
  return original.replace(disabled, `const URL_API_PLANILHA = "http://${host}:${port}/api-teste";`).replace(users, 'const USUARIOS_PREDEFINIDOS = [];').replace(/const\s+LOJAS_DISPONIVEIS\s*=\s*\[[\s\S]*?\];/, 'const LOJAS_DISPONIVEIS = ["Loja 99 - Loja Ficticia de Teste"];');
}
try { safeConfig(); } catch (e) { console.error(e.message); process.exit(1); }
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.createHash('sha256').update(`${salt}:123456`).digest('hex');
const user = {usuarioId:'admin-teste', id:'admin-teste', nome:'Administrador de Teste', cargo:'Admin', lojas:'Admin', status:'Ativo', cadastrado:true};
const lojas = [{id:'loja-99',numero:'99',nome:'Loja Ficticia de Teste',endereco:'',cnpj:''}];
// Estado em memoria: nenhum dado e enviado a servicos externos ou salvo em disco.
const usuarios = [user];
const credenciais = new Map([[user.id, {salt, hash}]]);
const perfis = [], perfisExcluidos = [], resets = [];
const entregadores = [{id:'ENT-TESTE',nome:'Motorista Ficticio',chapa:'999999',funcao:'Motorista',tarifa:5,cpf:'',telefone:'',status:'Ativo'}];
const hoje = new Date().toLocaleDateString('sv-SE', {timeZone:'America/Sao_Paulo'});
const lancamentos = [{id:'LANC-TESTE',data:hoje,loja:'Loja 99 - Loja Ficticia de Teste',entregadorId:'ENT-TESTE',entregadorNome:'Motorista Ficticio',entregadorChapa:'999999',funcao:'Motorista',tarifaUnitaria:5,quantidade:3,valorComissao:15,observacao:'Exemplo ficticio',lancadoPor:user.nome}];
const solicitacoes = [];
const contadores = {DEV:0,TRC:0,EST:0};
function upsert(lista, registro, chave='id') {
  if (!registro || typeof registro[chave] !== 'string' || !registro[chave].trim()) throw new Error('Registro sem identificador.');
  const i=lista.findIndex(r=>r[chave]===registro[chave]);
  if(i<0) lista.push({...registro}); else lista[i]={...lista[i],...registro};
  return i<0 ? lista.at(-1) : lista[i];
}
function remover(lista,id,chave='id') {const i=lista.findIndex(r=>r[chave]===id); if(i>=0) lista.splice(i,1);}
const perfilDados = ()=>({perfis,perfisExcluidos});
function getApi(url,res) {
  const q=url.searchParams, a=q.get('acao');
  switch(a) {
    case 'listarUsuarios': return json(res,{sucesso:true,usuarios,lojas,...perfilDados()});
    case 'consultarUsuario': {
      const u=usuarios.find(x=>x.usuarioId===q.get('usuarioId'));
      if(!u || u.status!=='Ativo') return fail(res,'Usuario indisponivel.');
      const c=credenciais.get(u.usuarioId);
      return json(res,{sucesso:true,cadastrado:!!c,salt:c?.salt||''});
    }
    case 'listarPerfis': return json(res,{sucesso:true,...perfilDados()});
    case 'listarSolicitacoesReset': return json(res,{sucesso:true,solicitacoesReset:resets});
    case 'listarDadosEntregas': return json(res,{sucesso:true,entregadores,lancamentos});
    case 'listarMotoristasAtivosPublico': return json(res,{sucesso:true,entregadores:entregadores.filter(e=>e.status==='Ativo').map(({id,nome,funcao})=>({id,nome,funcao}))});
    case 'consultarEntregasMotorista': {
      const e=entregadores.find(x=>x.id===q.get('entregadorId')&&x.chapa===q.get('chapa')&&x.status==='Ativo');
      if(!e) return fail(res,'Motorista ou chapa incorretos.');
      return json(res,{sucesso:true,entregador:e,lancamentos:lancamentos.filter(l=>l.entregadorId===e.id&&(!q.get('dataInicio')||l.data>=q.get('dataInicio'))&&(!q.get('dataFim')||l.data<=q.get('dataFim')))});
    }
    case 'buscarProduto': return json(res,{sucesso:true,encontrado:false});
    case null: return json(res,{sucesso:true,solicitacoes,contadores});
    default: return fail(res,`Consulta ainda nao simulada: ${a}`);
  }
}
function postApi(b,res) {
  const ok=(extra={})=>json(res,{sucesso:true,...extra});
  switch(b.acao) {
    case 'autenticarUsuario': {
      const u=usuarios.find(x=>x.usuarioId===b.usuarioId&&x.status==='Ativo');
      const c=credenciais.get(b.usuarioId);
      return u&&c&&c.hash===b.senhaHash ? ok({autenticado:true,usuario:u}) : json(res,{sucesso:false,autenticado:false,erro:'Senha ou usuario de teste incorreto.'});
    }
    case 'salvarUsuarioAdmin': {
      const u=b.usuario;
      if(!u||u.usuarioId===user.id) return fail(res,'Administrador inicial protegido no simulador.');
      const salvo=upsert(usuarios,{...u,id:u.usuarioId,cadastrado:credenciais.has(u.usuarioId)},'usuarioId');
      return ok({usuario:salvo,usuarios});
    }
    case 'cadastrarSenha': {
      const u=usuarios.find(x=>x.usuarioId===b.usuarioId&&x.status==='Ativo');
      if(!u||credenciais.has(b.usuarioId)||!/^([a-f0-9]{32})$/i.test(b.salt)||!/^([a-f0-9]{64})$/i.test(b.senhaHash)) return fail(res,'Cadastro de senha indisponivel.');
      credenciais.set(u.usuarioId,{salt:b.salt,hash:b.senhaHash}); u.cadastrado=true; return ok({usuario:u});
    }
    case 'solicitarResetSenha': {
      if(!usuarios.some(u=>u.usuarioId===b.usuarioId)) return fail(res,'Usuario nao encontrado.');
      upsert(resets,{usuarioId:b.usuarioId,nome:b.nome,loja:b.loja,status:'Pendente',data:hoje},'usuarioId'); return ok();
    }
    case 'resetarSenhaUsuario': {
      const u=usuarios.find(x=>x.usuarioId===b.usuarioId);
      if(!u||u.usuarioId===user.id) return fail(res,'Usuario inexistente ou protegido.');
      credenciais.delete(u.usuarioId); u.cadastrado=false; remover(resets,u.usuarioId,'usuarioId'); return ok();
    }
    case 'salvarLoja': upsert(lojas,b.loja); return ok({lojas});
    case 'excluirLoja': if(lojas.length===1) return fail(res,'Mantenha pelo menos uma loja de teste.'); remover(lojas,b.id); return ok({lojas});
    case 'salvarPerfil': if(b.perfil?.id==='admin') return fail(res,'Perfil admin protegido.'); upsert(perfis,b.perfil); {const i=perfisExcluidos.indexOf(b.perfil.id); if(i>=0)perfisExcluidos.splice(i,1);} return ok(perfilDados());
    case 'excluirPerfil': if(b.id==='admin') return fail(res,'Perfil admin protegido.'); remover(perfis,b.id); if(!perfisExcluidos.includes(b.id))perfisExcluidos.push(b.id); return ok(perfilDados());
    case 'salvarEntregador': upsert(entregadores,b.entregador); return ok();
    case 'salvarLancamentoEntrega': upsert(lancamentos,b.lancamento); return ok();
    case 'excluirLancamentoEntrega': remover(lancamentos,b.id); return ok();
    case 'criar': {
      const d=b.dados; if(!d||!Object.hasOwn(contadores,d.tipo)) return fail(res,'Tipo invalido.');
      const n=String(++contadores[d.tipo]).padStart(4,'0'), id='#'+n, protocolo=d.tipo+'-'+hoje.slice(2).replaceAll('-','')+'-'+n;
      solicitacoes.push({...d,id,protocolo}); return ok({idOficial:id,protocoloOficial:protocolo});
    }
    case 'editar': {
      const s=solicitacoes.find(x=>x.protocolo===b.protocoloOriginal);
      if(!s||!b.dados) return fail(res,'Solicitacao inexistente.');
      const id=s.id, protocolo=s.protocolo; Object.assign(s,b.dados,{id,protocolo}); return ok({dadosAtualizados:s});
    }
    case 'atualizarStatus': {
      const s=solicitacoes.find(x=>x.protocolo===b.protocolo);
      if(!s||!['Em andamento','Concluída','Cancelada','Pendente','Aguardando coleta','Aguardando estorno','Aguardando Financeiro'].includes(b.novoStatus)) return fail(res,'Solicitacao ou status invalido.');
      s.status=b.novoStatus;
      for(const k of ['produtosConferidos','motivoCancelamento','responsavelCancelamento']) if(Object.hasOwn(b,k))s[k]=b[k];
      return ok({dadosAtualizados:s});
    }
    case 'marcarWhatsApp': return fail(res,'WhatsApp desativado no simulador.');
    default: return fail(res,`Operacao ainda nao simulada: ${b.acao || '(sem acao)'}`);
  }
}
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const folders = new Set(['global','admin','entregas','solicitacoes','producao','horas']);
function json(res, obj, code=200) { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(obj)); }
const fail = (res, erro, code=200) => json(res,{sucesso:false,erro},code);
const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'none'; object-src 'none'; form-action 'self'; base-uri 'self'; frame-ancestors 'none'");
  try {
    if (req.headers.host !== `${host}:${port}`) return fail(res,'Host nao permitido.',403);
    const url = new URL(req.url, `http://${host}:${port}`);
    if (url.pathname === '/api-teste') {
      if (req.method === 'GET') return getApi(url,res);
      if (req.method !== 'POST') return fail(res,'Metodo nao permitido.',405);
      if (req.headers.origin !== `http://${host}:${port}`) return fail(res,'Origem nao permitida.',403);
      let raw=''; for await (const chunk of req) { raw+=chunk.toString(); if(raw.length>100000) return fail(res,'Requisicao grande demais.',413); }
      const body=JSON.parse(raw);
      return postApi(body,res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res,'Metodo nao permitido.',405);
    let p=decodeURIComponent(url.pathname); if(p.endsWith('/')) p+='index.html';
    const parts=p.split('/').filter(Boolean);
    if(parts.some(x=>x.startsWith('.')||x.includes('\\')) || !(parts.length===1 ? ['index.html','home.html','manifest.json'].includes(parts[0]) : folders.has(parts[0]))) return fail(res,'Arquivo nao permitido.',404);
    if(parts.at(-1)==='sw.js') return fail(res,'Service worker desativado nos testes.',404);
    const file=path.resolve(root,...parts); if(!file.startsWith(root+path.sep) || !mime[path.extname(file)]) return fail(res,'Arquivo nao permitido.',404);
    if(!fs.existsSync(file) || !fs.statSync(file).isFile() || !fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep)) return fail(res,'Arquivo nao encontrado.',404);
    let data= p==='/global/config.js' ? safeConfig() : fs.readFileSync(file);
    if(path.extname(file)==='.html') {
      const banner='<div style="position:fixed;bottom:0;left:0;z-index:2147483647;background:#7c2d12;color:white;padding:5px 10px;font:12px Arial;pointer-events:none">AMBIENTE LOCAL DE TESTE v2 - DADOS FICTICIOS</div>';
      data=data.toString().replace(/<\/body>/i,banner+'</body>');
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]}); res.end(req.method==='HEAD'?undefined:data);
  } catch(e) { console.error(e.message); if(!res.headersSent) fail(res,'Erro local. Confira o terminal.',500); else res.end(); }
});
server.on('error', e=>{ console.error(e.message); process.exitCode=1; });
server.listen(port,host,()=>console.log(`Portal de TESTE: http://${host}:${port}/\nUsuario: Administrador de Teste | Senha ficticia: 123456\nAPI simulada v2: dados em memoria; cadastros e lancamentos locais.\nAo encerrar, os dados do servidor serao perdidos.\nPara encerrar, pressione Ctrl+C.`));
