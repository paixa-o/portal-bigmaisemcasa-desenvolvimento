// Terceira rodada: seletor de atributo CSS aceita aspas opcionais.
// Segunda rodada: contratos estáticos toleram espaços e quebras, sem remover asserções.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const cli=resolve('node_modules/prettier/bin/prettier.cjs');
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
 .filter(f=>/\.(?:js|mjs|html|css|json)$/.test(f)&&!/^(?:docs|supabase|tests|scripts)\//.test(f)&&!f.endsWith('.test.mjs')&&f!=='package-lock.json');
const report={changed:[],unchanged:[],rejected:[]};
const options=['--embedded-language-formatting','off'];
const run=args=>spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:32*1024*1024});
for(const f of files){
 const original=readFileSync(f,'utf8');
 const check=run([cli,...options,'--debug-check',f]);
 if(check.status!==0){report.rejected.push({file:f,stage:'debug-check'});continue;}
 const fmt=run([cli,...options,f]);
 if(fmt.status!==0||!fmt.stdout.trim()){report.rejected.push({file:f,stage:'format'});continue;}
 if(original===fmt.stdout){report.unchanged.push(f);continue;}
 writeFileSync(f,fmt.stdout,'utf8');
 const syntax=/\.(?:js|mjs)$/.test(f)?run(['--check',f]):{status:0};
 const repeat=run([cli,...options,'--check',f]);
 if(syntax.status!==0||repeat.status!==0){writeFileSync(f,original,'utf8');report.rejected.push({file:f,stage:'syntax-or-idempotence'});continue;}
 report.changed.push(f);
}
writeFileSync('docs/auditoria-formatacao-ti-2026-12-10.json',JSON.stringify(report,null,2)+'\n');
console.log('FORMATACAO_TI_BEGIN\n'+JSON.stringify(report)+'\nFORMATACAO_TI_END');
