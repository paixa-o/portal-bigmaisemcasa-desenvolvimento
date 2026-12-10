import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, posix, resolve, sep } from 'node:path';
import { TextDecoder } from 'node:util';
import { auditarEstrutura } from './auditar-estrutura.mjs';
import prettier from 'prettier';

// Somente leitura. Relata caminhos e contagens, nunca conteúdo de dados/segredos.
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const textExtensions = new Set(['.js','.mjs','.ts','.html','.css','.json','.md','.txt','.sql','.yml','.yaml','.svg','.gs']);
const textFiles = files.filter(f => textExtensions.has(extname(f)) || ['.editorconfig','.gitignore','.prettierignore','.nojekyll'].includes(f));
const decoder = new TextDecoder('utf-8', {fatal:true});
const report = { tracked:files.length, text:textFiles.length, types:{}, directories:{}, encoding:[], whitespace:[], syntax:[], format:[], formatErrors:[], longFiles:[], brokenLocal:[], duplicateIds:[], markers:[], legacyNames:[], publicFiles:0, publicMissing:[], publicInternal:[], structure:null };
const contents = new Map();
for(const f of files){
  const ext=extname(f)||'(sem extensão)';report.types[ext]=(report.types[ext]||0)+1;
  const dir=f.includes('/')?f.split('/')[0]:'(raiz)';report.directories[dir]=(report.directories[dir]||0)+1;
  if(/(?:dev|v)\d{2,}|(?:^|[-_])(?:backup|rascunho|teste|massa)(?:[-_.]|$)/i.test(posix.basename(f))&&!/^(docs|supabase|tests)\//.test(f))report.legacyNames.push(f);
}
for(const f of textFiles){
  let s;try{s=decoder.decode(readFileSync(f));}catch{report.encoding.push(f);continue;}
  contents.set(f,s);
  const lines=s.split('\n'), ext=extname(f), long=lines.filter(x=>x.length>200).length;
  const w={file:f,crlf:(s.match(/\r\n/g)||[]).length,tabs:lines.filter(x=>/^\t+/.test(x)).length,trailing:lines.filter(x=>/[ \t]+$/.test(x)).length,noFinalNewline:!!s&&!s.endsWith('\n')};
  if(w.crlf||w.tabs||w.trailing||w.noFinalNewline)report.whitespace.push(w);
  if(['.js','.mjs','.ts','.css','.html','.sql'].includes(ext)&&(lines.length>1500||long>20))report.longFiles.push({file:f,lines:lines.length,long});
  if(['.js','.mjs'].includes(ext)){
    const p=spawnSync(process.execPath,['--check',f],{encoding:'utf8'});if(p.status!==0)report.syntax.push({file:f,check:'node --check'});
  }
  if(ext==='.json'){try{JSON.parse(s);}catch{report.syntax.push({file:f,check:'JSON.parse'});}}
  if(['.js','.mjs','.ts','.html','.css','.json','.yaml','.yml'].includes(ext)){
    try{const cfg=await prettier.resolveConfig(f);if(!await prettier.check(s,{...cfg,filepath:f,embeddedLanguageFormatting:'off'}))report.format.push(f);}
    catch{report.formatErrors.push(f);}
  }
  const markers=lines.flatMap((line,i)=>/\b(?:TODO|FIXME|HACK|XXX)\b/.test(line)?[i+1]:[]);
  if(markers.length&&!f.startsWith('docs/'))report.markers.push({file:f,lines:markers});
  if(ext==='.html'){
    const ids=new Set(),dups=new Set();
    for(const m of s.replace(/<!--[\s\S]*?-->/g,'').matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)){if(ids.has(m[1]))dups.add(m[1]);ids.add(m[1]);}
    if(dups.size)report.duplicateIds.push({file:f,ids:[...dups]});
  }
}
function verify(f,ref){
  const clean=ref.split(/[?#]/)[0];
  if(!clean||/^(?:[a-z][a-z\d+.-]*:|\/\/|\/|#)/i.test(clean))return;
  let path;try{path=resolve(dirname(f),decodeURIComponent(clean));}catch{return;}
  if(!path.startsWith(resolve('.')+sep)||!existsSync(path))report.brokenLocal.push({file:f,ref:clean});
}
for(const [f,s] of contents){
  if(f.endsWith('.html'))for(const m of s.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi))verify(f,m[1]);
  if(f.endsWith('.md'))for(const m of s.matchAll(/\]\(([^)\s]+)\)/g))verify(f,m[1]);
  if(f.endsWith('.css'))for(const m of s.matchAll(/url\(\s*["']?([^)'"\s]+)["']?\s*\)/gi))verify(f,m[1]);
  if(/\.(?:js|mjs|ts)$/.test(f))for(const m of s.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g))verify(f,m[1]);
}
const workflow=contents.get('.github/workflows/publicar-desenvolvimento-v5.yml')||'';
const block=workflow.match(/done <<'ARQUIVOS'\s*\n([\s\S]*?)\n\s*ARQUIVOS/);
if(block){const list=block[1].split('\n').map(x=>x.trim()).filter(Boolean);report.publicFiles=list.length;
for(const f of list){if(!existsSync(f)||!statSync(f).isFile())report.publicMissing.push(f);if(/^(docs|supabase|scripts|tests)\//.test(f)||/\.sql$|\.test\.mjs$/.test(f))report.publicInternal.push(f);}}
try{const s=auditarEstrutura(resolve('.'));report.structure={css:s.css,sql:s.sql,html:s.html,erros:s.erros,candidatos:s.candidatos.length};}catch(e){report.structure={erro:String(e.message)};}
console.log('AUDITORIA_TI_BEGIN');
console.log(JSON.stringify(report));
console.log('AUDITORIA_TI_END');
