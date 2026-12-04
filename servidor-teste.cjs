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
  return original.replace(disabled, 'const URL_API_PLANILHA = "/api-teste";').replace(users, 'const USUARIOS_PREDEFINIDOS = [];');
}
try { safeConfig(); } catch (e) { console.error(e.message); process.exit(1); }
const salt = crypto.randomBytes(16).toString('hex');
const hash = crypto.createHash('sha256').update(`${salt}:123456`).digest('hex');
const user = {usuarioId:'admin-teste', id:'admin-teste', nome:'Administrador de Teste', cargo:'Admin', lojas:'Admin', status:'Ativo', cadastrado:true};
const lojas = [{id:'loja-99',numero:'99',nome:'Loja Ficticia de Teste',endereco:'',cnpj:''}];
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
      if (req.method === 'GET') {
        const a = url.searchParams.get('acao');
        switch(a) {
          case 'listarUsuarios': return json(res,{sucesso:true,usuarios:[user],lojas});
          case 'consultarUsuario': return url.searchParams.get('usuarioId') === user.id ? json(res,{sucesso:true,cadastrado:true,salt}) : fail(res,'Usuario de teste desconhecido.');
          case 'listarPerfis': return json(res,{sucesso:true,perfis:[]});
          case 'listarSolicitacoesReset': return json(res,{sucesso:true,solicitacoesReset:[]});
          case 'listarDadosEntregas': return json(res,{sucesso:true,entregadores:[],lancamentos:[]});
          case 'listarMotoristasAtivosPublico': return json(res,{sucesso:true,entregadores:[]});
          case 'buscarProduto': return json(res,{sucesso:true,encontrado:false});
          case null: return json(res,{sucesso:true,solicitacoes:[]});
          default: return fail(res,`Consulta ainda nao simulada: ${a}`);
        }
      }
      if (req.method !== 'POST') return fail(res,'Metodo nao permitido.',405);
      if (req.headers.origin !== `http://${host}:${port}`) return fail(res,'Origem nao permitida.',403);
      let raw=''; for await (const chunk of req) { raw+=chunk.toString(); if(raw.length>100000) return fail(res,'Requisicao grande demais.',413); }
      const body=JSON.parse(raw);
      if (body.acao === 'autenticarUsuario') {
        if (body.usuarioId === user.id && body.senhaHash === hash) return json(res,{sucesso:true,autenticado:true,usuario:user});
        return json(res,{sucesso:false,autenticado:false,erro:'Senha ou usuario de teste incorreto.'});
      }
      return fail(res,`Operacao ainda nao simulada: ${body.acao || '(sem acao)'}`);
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
      const banner='<div style="position:fixed;bottom:0;left:0;z-index:2147483647;background:#7c2d12;color:white;padding:5px 10px;font:12px Arial;pointer-events:none">AMBIENTE LOCAL DE TESTE - DADOS FICTICIOS</div>';
      data=data.toString().replace(/<\/body>/i,banner+'</body>');
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]}); res.end(req.method==='HEAD'?undefined:data);
  } catch(e) { console.error(e.message); if(!res.headersSent) fail(res,'Erro local. Confira o terminal.',500); else res.end(); }
});
server.on('error', e=>{ console.error(e.message); process.exitCode=1; });
server.listen(port,host,()=>console.log(`Portal de TESTE: http://${host}:${port}/\nUsuario: Administrador de Teste | Senha ficticia: 123456\nAPI simulada: somente login e consultas basicas.\nPara encerrar, pressione Ctrl+C.`));
