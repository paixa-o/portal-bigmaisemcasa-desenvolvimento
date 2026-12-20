import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../supabase/functions/bigmais-producao-dev/'+name,import.meta.url),'utf8');
const importer=read('importador-csv.mjs');
const handler=read('handler.mjs');

test('importação DEV recebe status elegíveis da configuração de produção',()=>{
 assert.match(importer,/function prepararImportacao\(completo, rotas, lojasAutorizadas, incluirCliente, pedidoAlvo, filtrarEscopo, statusElegiveis\)/);
 assert.match(importer,/const ATIVOS = new Set\(\(statusElegiveis \|\|/);
 assert.match(importer,/statusElegiveis \|\| \['PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO'\]/);
 assert.match(importer,/!\['ENTREGUE','CANCELADO','PAGAMENTO PENDENTE','EM ANALISE'\]\.includes\(s\)/);
});

test('ambas as rotas de importação repassam status configurados e mantêm escopo de lojas',()=>{
 assert.match(handler,/normalizar\(dec\.decode\(a\),dec\.decode\(b\),inicial\.lojas,true,undefined,true,inicial\.status_elegiveis\)/);
 assert.match(handler,/normalizar\(dec\.decode\(a\),dec\.decode\(b\),v2\|\|real\?inicial\.lojas:undefined,real,undefined,real,inicial\.status_elegiveis\)/);
 assert.ok(handler.includes("const BASE='https://lnvasplogizmwksncqhs.supabase.co';"));
 assert.ok(handler.includes("const ORIGEM='https://paixa-o.github.io';"));
 assert.match(handler,/Acesso à importação indisponível/);
 assert.doesNotMatch(handler+importer,/vhjmucuhtgljqskxuhim|portalbigmaisemcasa\\.com\\.br/);\n assert.match(handler,/chave\\(env,'SUPABASE_SECRET_KEYS','sb_secret_'\\)/);
});
