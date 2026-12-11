// Preparação privada do primeiro acesso. Não lê segredos nem implanta.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export function prepararPrimeiroAcesso(oficial,dev){
 const ini="  const tipo=d.tipo,chapa=",fim="\n }catch{";
 const range=s=>{const a=s.indexOf(ini),z=s.indexOf(fim,a);if(a<0||z<a||s.indexOf(ini,a+1)>=0)throw Error('Cadastro não localizado');return[a,z]};
 const [a,z]=range(oficial),[da,dz]=range(dev);
 if(!oficial.includes("const base='https://vhjmucuhtgljqskxuhim.supabase.co';")||!oficial.includes("Deno.env.get('BIGMAIS_RECUPERACAO_URL')")||!oficial.includes("link.origin!==base")||!oficial.includes("p_fase:'consumir'")||!oficial.includes("bigmais_exp_reemitir_ativacao50"))throw Error('Base oficial não reconhecida');
 if(!oficial.slice(a,z).includes("d.acoes.length>31")||!dev.slice(da,dz).includes("d.acoes.length>57")||!dev.slice(da,dz).includes("bigmais_exp_criar_funcionario_dev21"))throw Error('Contrato de cadastro divergente');
 const novo=dev.slice(da,dz);
 // Novas operações só depois da autorização de publicação; fluxo original fica byte a byte intacto.
 const gate="  if(Deno.env.get('BIGMAIS_CADASTRO_INTEGRADO_ATIVO')==='sim'){\n"+novo+"\n  }\n  if(Object.hasOwn(d,'nome_exibicao')||d.cadastro_integrado===true||Array.isArray(d.acoes)&&d.acoes.length>31)throw Error();\n";
 return oficial.slice(0,a)+gate+oficial.slice(a);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,out]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok(input&&out&&isAbsolute(input)&&isAbsolute(out)&&![input,out].some(p=>resolve(p)===root||resolve(p).startsWith(root+sep)),'Use caminhos privados fora do repositório');
 const oficial=readFileSync(input,'utf8');
 assert.equal(oficial.length,6934,'Revisão oficial divergente: conferir fonte');
 const dev=readFileSync(resolve(root,'docs/edge/bigmais-primeiro-acesso-dev22/index.ts'),'utf8');
 assert.equal(dev.length,7849,'Revisão DEV divergente: conferir fonte');
 writeFileSync(out,prepararPrimeiroAcesso(oficial,dev),{flag:'wx',mode:0o600});
 console.log('Candidato privado gerado; sem implantação.');
}
