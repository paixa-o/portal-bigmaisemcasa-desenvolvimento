import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const ledger=JSON.parse(read('docs/rastreabilidade-sql-dev.json'));
const inv=JSON.parse(read('docs/inventario-estrutura.json'));
const gitBlob=bytes=>createHash('sha1').update(Buffer.from('blob '+bytes.length)).update(Buffer.from([0])).update(bytes).digest('hex');
test('rastreabilidade cobre todos os arquivos SQL e conserva os hashes documentados',()=>{
 assert.deepEqual(ledger.arquivos.map(x=>x.arquivo).sort(),inv.sql.map(x=>x.arquivo).sort());
 const versions=new Map(ledger.migracoes.map(m=>[m.version,m]));
 assert.equal(versions.size,ledger.resumo.migracoes);
 for(const row of ledger.arquivos){
  const bytes=read(row.arquivo);
  assert.equal(gitBlob(bytes),row.gitBlob,row.arquivo+' mudou: revisar rastreabilidade');
  assert.equal(bytes.length,row.bytes);
  for(const m of row.correspondencias){
   const hist=versions.get(m.versao);assert.ok(hist);
   assert.equal(m.nome,hist.name);
   assert.equal(row.gitBlob,m.comparacao==='exata'?hist.git_blob:hist.git_blob_lf);
  }
 }
 assert.equal(ledger.arquivos.filter(x=>x.correspondencias.length).length,ledger.resumo.arquivosComCorrespondencia);
 assert.equal(ledger.arquivos.filter(x=>!x.correspondencias.length).length,ledger.resumo.arquivosSemCorrespondencia);
});
