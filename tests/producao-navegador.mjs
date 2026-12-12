import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const files=new Set(['/tests/producao-navegador.html','/tests/producao-navegador-fixture.mjs','/producao/departamentos-ui.mjs','/producao/mapas-producao.mjs','/producao/grupos-separacao.mjs']);
// A página de ensaio é servida apenas em memória; não integra o inventário público.
const html="<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><title>Ensaio isolado de Produção</title></head><body><main id=\"painelProducao\"></main><pre id=\"resultado\">PENDENTE</pre><script type=\"module\" src=\"/tests/producao-navegador-fixture.mjs\"></script></body></html>";
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(!files.has(url.pathname)){res.writeHead(404);res.end();return;}
  try{
    const bytes=url.pathname==='/tests/producao-navegador.html'?html:await readFile(new URL('..'+url.pathname,import.meta.url));
    res.writeHead(200,{'Content-Type':url.pathname.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'none'; style-src 'unsafe-inline'"});
    res.end(bytes);
  }catch{res.writeHead(500);res.end();}
});
const perfil=await mkdtemp(join(tmpdir(),'producao-browser-'));
try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const chrome=process.env.CHROME_BIN||'google-chrome';
  const args=['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-extensions','--user-data-dir='+perfil,'--virtual-time-budget=12000','--dump-dom','http://127.0.0.1:'+server.address().port+'/tests/producao-navegador.html'];
  const child=spawn(chrome,args,{stdio:['ignore','pipe','pipe']});
  let out='',err='';
  child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);
  const timer=setTimeout(()=>child.kill('SIGKILL'),60000);
  let code;try{code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});}finally{clearTimeout(timer);}
  const resultado=out.match(/<pre id="resultado">([^<]*)<\/pre>/)?.[1]||'Resultado ausente';
  console.log(resultado);
  assert.equal(code,0,err.slice(-2000));
  assert.match(resultado,/^HOMOLOGACAO_OK/);
}finally{server.close();await rm(perfil,{recursive:true,force:true});}
