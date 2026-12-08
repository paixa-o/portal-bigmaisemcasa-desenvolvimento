import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const arquivo = 'global/js/portal-supabase.js';
const prettier = resolve('node_modules/prettier/bin/prettier.cjs');
const options = ['--embedded-language-formatting', 'off'];
const original = readFileSync(arquivo, 'utf8');
const hash = s => createHash('sha256').update(s).digest('hex');
const run = args => spawnSync(process.execPath, args, {encoding:'utf8',maxBuffer:32*1024*1024});
const dir = 'diagnostico-controlador';
mkdirSync(dir,{recursive:true});
const check = run([prettier,...options,'--debug-check',arquivo]);
const report = {
  arquivo, hashOriginal:hash(original), bytes:Buffer.byteLength(original),
  linhas:original.split('\n').length,
  linhasLongas:original.split('\n').filter(l=>l.length>200).length,
  debugCheck:check.status===0?'aprovado':'rejeitado',
  sintaxe:'nao-executada', segundaPassagem:'nao-executada', candidato:false
};
writeFileSync(resolve(dir,'debug-check.txt'),(check.stderr||'')+'\n'+(check.stdout||''));
if(check.status===0){
  const fmt=run([prettier,...options,arquivo]);
  if(fmt.status===0&&fmt.stdout.trim()){
    const destino=resolve(dir,'portal-supabase.candidato.js');
    writeFileSync(destino,fmt.stdout);
    const syntax=run(['--check',destino]);
    const repeat=run([prettier,...options,'--check',destino]);
    report.sintaxe=syntax.status===0?'aprovada':'rejeitada';
    report.segundaPassagem=repeat.status===0?'aprovada':'rejeitada';
    report.candidato=syntax.status===0&&repeat.status===0;
    report.hashCandidato=hash(fmt.stdout);
    if(!report.candidato){
      const {unlinkSync}=await import('node:fs');
      unlinkSync(destino);
    }
    writeFileSync(resolve(dir,'validacoes.txt'),(syntax.stderr||'')+'\n'+(repeat.stderr||'')+'\n'+(repeat.stdout||''));
  }
}
if(hash(readFileSync(arquivo,'utf8'))!==report.hashOriginal)throw Error('Fonte original alterada pelo diagnóstico.');
writeFileSync(resolve(dir,'relatorio.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(!report.candidato)process.exitCode=1;
