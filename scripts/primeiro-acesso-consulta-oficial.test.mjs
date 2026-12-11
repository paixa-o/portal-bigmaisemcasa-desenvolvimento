import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepararPrimeiroAcesso} from './preparar-primeiro-acesso-oficial.mjs';
import {preparar} from './preparar-consulta-oficial.mjs';
const dev=readFileSync('docs/edge/bigmais-primeiro-acesso-dev22/index.ts','utf8');
test('preserva fluxo oficial e mantém cadastro ampliado atrás de flag',()=>{
 const ini=dev.indexOf('  const tipo=d.tipo,chapa='),z=dev.indexOf('\n }catch{',ini);
 const antigo="  const tipo=d.tipo,chapa='';if(d.acoes.length>31)throw Error();return reply({ok:true});";
 const base=dev.slice(0,ini).replace('https://lnvasplogizmwksncqhs.supabase.co','https://vhjmucuhtgljqskxuhim.supabase.co').replace("redirect=previewEnabled&&origin===previewOrigin?previewCallback:'https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/recuperar-senha.html'","redirect=Deno.env.get('BIGMAIS_RECUPERACAO_URL')")+antigo+dev.slice(z);
 const out=prepararPrimeiroAcesso(base,dev);
 assert.ok(out.startsWith(base.slice(0,base.indexOf(antigo))));
 assert.ok(out.endsWith(base.slice(base.indexOf(antigo))));
 assert.ok(out.includes("BIGMAIS_CADASTRO_INTEGRADO_ATIVO')==='sim'"));
 assert.ok(out.includes('bigmais_exp_criar_funcionario_dev21'));
 assert.throws(()=>prepararPrimeiroAcesso(dev,dev),/Base oficial/);
});
test('acompanhamento conserva última definição, fecha grants diretos e sempre reverte',()=>{
 const ler=p=>readFileSync('supabase/solicitacoes/'+p,'utf8');
 const out=preparar(ler('consulta-cliente-dev-v1.sql'),ler('consulta-cliente-dev-v4-eventos.sql'));
 assert.equal((out.match(/create(?: or replace)? function bigmais_consulta_privada\.consultar\(/gi)||[]).length,1);
 assert.ok(out.includes('create trigger registrar_evento_solicitacao_dev'));
 assert.ok(out.includes('REVOKE ALL ON ALL TABLES'));
 assert.ok(out.trim().endsWith('ROLLBACK;'));
 assert.throws(()=>preparar('',''),/Base de acompanhamento não reconhecida/);
});
