import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync } from 'node:fs';
const files=['global/js/administracao/agenda-real.js','global/js/portal-supabase.js','index.html'];
const options=['--embedded-language-formatting','off'];
const run=args=>spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:32*1024*1024});
const cli='node_modules/prettier/bin/prettier.cjs';
for(const f of files){
 const old=readFileSync(f,'utf8');
 const check=run([cli,...options,'--debug-check',f]);
 if(check.status!==0)throw Error('Debug-check rejeitou '+f);
 const fmt=run([cli,...options,f]);
 if(fmt.status!==0||!fmt.stdout.trim())throw Error('Falha de formatação '+f);
 if(old!==fmt.stdout)writeFileSync(f,fmt.stdout,'utf8');
 if(run([cli,...options,'--check',f]).status!==0)throw Error('Formatação não idempotente '+f);
 if(f.endsWith('.js')&&run(['--check',f]).status!==0)throw Error('Sintaxe inválida '+f);
 console.log('Formatação equivalente: '+f);
}
