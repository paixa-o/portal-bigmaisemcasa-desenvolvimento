import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../supabase/functions/bigmais-producao-dev/'+name,import.meta.url),'utf8');
const importer=read('importador-csv.mjs');
const handler=read('handler.mjs');

test('importador DEV aceita os status elegíveis parametrizados',()=>{
 assert.ok(importer.includes('filtrarEscopo, statusElegiveis)'));
 assert.ok(importer.includes('const ATIVOS = new Set((statusElegiveis ||'));
 assert.ok(importer.includes("'PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO'"));
 assert.ok(importer.includes("!['ENTREGUE','CANCELADO','PAGAMENTO PENDENTE','EM ANALISE'].includes(s)"));
});

test('ambas as rotas recebem a mesma configuração de status e continuam no DEV',()=>{
 assert.ok(handler.includes('normalizar(dec.decode(a),dec.decode(b),inicial.lojas,true,undefined,true,inicial.status_elegiveis)'));
 assert.ok(handler.includes('normalizar(dec.decode(a),dec.decode(b),v2||real?inicial.lojas:undefined,real,undefined,real,inicial.status_elegiveis)'));
 assert.ok(handler.includes("const BASE='https://lnvasplogizmwksncqhs.supabase.co';"));
 assert.ok(handler.includes("const ORIGEM='https://paixa-o.github.io';"));
 assert.ok(handler.includes("chave(env,'SUPABASE_SECRET_KEYS','sb_secret_')"));
 assert.ok(!handler.includes('vhjmucuhtgljqskxuhim'));
 assert.ok(!handler.includes('portalbigmaisemcasa.com.br'));
});
