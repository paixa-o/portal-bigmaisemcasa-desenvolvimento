import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8');
const evidence=JSON.parse(read('docs/contratos-rpc-dev.json'));
const ledger=JSON.parse(read('docs/rastreabilidade-sql-dev.json'));
const refs=s=>[...new Set([...s.matchAll(/['"`](?:\/rest\/v1\/rpc\/)?(bigmais_exp_[a-z0-9_]+)['"`]/g)].map(m=>m[1]))].sort();
test('inventário RPC acompanha as referências literais dos quatro arquivos',()=>{
 for(const arquivo of new Set(evidence.referencias.map(x=>x.arquivo))){
  assert.deepEqual(refs(read(arquivo)),evidence.referencias.filter(x=>x.arquivo===arquivo).map(x=>x.nome).sort(),arquivo+' mudou: atualizar evidência');
 }
 assert.equal(evidence.nomesDistintos,new Set(evidence.referencias.map(x=>x.nome)).size);
 assert.deepEqual(evidence.pendencias,evidence.referencias.filter(x=>!x.existe||!x.grant));
});
test('guia técnico e arquitetura não possuem links internos de arquivo quebrados',()=>{
 for(const arquivo of ['README.md','docs/guia-transferencia-ti.md','docs/arquitetura-manutencao.md','docs/rastreabilidade-sql-dev.md','docs/contratos-rpc-dev.md']){
  for(const m of read(arquivo).matchAll(/\]\(([^)\s]+)\)/g)){
   const link=m[1].split('#')[0];
   if(!link||/^(?:[a-z]+:|\/\/)/i.test(link))continue;
   assert.ok(existsSync(resolve(dirname(resolve(root,arquivo)),link)),arquivo+' -> '+link);
  }
 }
});
test('reconciliação do painel está vinculada à migração registrada',()=>{
 const p=ledger.arquivos.find(x=>x.arquivo==='supabase/producao/painel-consulta-v1.sql');
 assert.ok(p.reconciliacao);
 assert.ok(ledger.migracoes.some(m=>m.version===p.reconciliacao.versao));
 assert.ok(read(p.arquivo).includes('CREATE FUNCTION public.bigmais_exp_producao_painel_v1('));
});
