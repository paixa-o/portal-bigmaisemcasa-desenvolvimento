import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const ctx=vm.createContext({});
vm.runInContext(readFileSync(new URL('../solicitacoes/comunicacoes.js',import.meta.url),'utf8'),ctx);
const msg='Protocolo: EST-261209-0001\n\nQualquer dúvida, estamos à disposição para te ajudar!\n\nBigmais em Casa, é diferente!';
const base='https://example.invalid/acompanhar/';
test('link completo em linha própria antes da despedida',()=>{
  const link=base+'#'+'a'.repeat(32);
  const result=ctx.portalMensagemComAcompanhamento(msg,link,true);
  assert.ok(result.includes('\n'+link+'\n\nQualquer dúvida'));
  assert.ok(result.includes('consulte os detalhes'));
  assert.equal(result.split(link).length,2);
});
test('fallback usa apenas endereço público e orienta o protocolo original',()=>{
  const result=ctx.portalMensagemComAcompanhamento(msg,base,false);
  assert.ok(result.includes('utilizando o protocolo informado:'));
  assert.ok(result.includes('\n'+base+'\n\n'));
  assert.ok(result.includes('EST-261209-0001'));
});
