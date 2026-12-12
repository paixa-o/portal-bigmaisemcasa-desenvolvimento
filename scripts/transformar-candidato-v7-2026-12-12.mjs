// Transformações de apresentação para candidato V7, com bloqueio de rede obrigatório.
// Fonte fixada: 3bdc539af2a678df5565a594ac802ec867838274.
export const lock='<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'; worker-src \'none\'">';
export const extra=['global/js/novidades-portal.js','producao/grupos-separacao.mjs','producao/permissoes.mjs'];
export const legacy={'home.html':'./index.html','admin/usuarios.html':'../index.html','entregas/index.html':'../index.html','entregas/lancamentos-dev.html':'../index.html','solicitacoes/index.html':'../index.html','solicitacoes/devolucao/index.html':'../../index.html','solicitacoes/estorno/index.html':'../../index.html'};
export function transformar(file,source,pk,dk){
 const dr='lnvasplogizmwksncqhs',pr='vhjmucuhtgljqskxuhim',dh='https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/',ph='https://bigmaisemcasa.github.io/portal-bigmaisemcasa/',mirror='https://paixa-o.github.io/portal-bigmaisemcasa/';
 const exact=(s,a,b)=>{if(!s.includes(a))throw Error('Marcador ausente: '+file+' / '+a.slice(0,80));return s.replaceAll(a,b)};
 let s=source;
 for(const [a,b] of [['bigmais:desenvolvimento:'+dr+':session:v1','bigmais:producao:'+pr+':session:v1'],['bigmais-coletor-dev-static-40','bigmais-coletor-prod-static-7.0.0'],['bigmais-coletor-dev-static-','bigmais-coletor-prod-static-'],['bigmais-coletor-dev-offline','bigmais-coletor-prod-offline'],['bigmais-coletor-dev:','bigmais-coletor-prod:'],['bigmais-producao-dev','bigmais-producao'],['bigmais-consulta-cliente-dev','bigmais-consulta-cliente'],[dr,pr],[dk,pk],[dh,ph]])s=s.replaceAll(a,b);
 if(file==='global/js/config.js')s='const VERSAO_PORTAL = "v7.0.0";\nconst AMBIENTE_PORTAL = "producao";\n';
 if(file==='versao.json')s=JSON.stringify({versao:'v7.0.0'},null,2)+'\n';
 if(file==='global/js/portal-supabase.js'){
  s=exact(s,"'"+ph+"recuperar-senha.html',","'"+ph+"recuperar-senha.html',\n      '"+mirror+"recuperar-senha.html',");
  s=exact(s,"destino.searchParams.set('v', 'v6.0.16');","destino.searchParams.set('v', 'v7.0.0');");
  s=exact(s,"function consolidar(registros, mes, loja = '', historico = false) {","function consolidar(registros, mes, loja = '', historico = false) {\n    if (historico !== true) throw Error('Exportação exige histórico validado.');");
  const i=s.indexOf('      if (\n        !historico &&\n        (!/^DEV'),j=s.indexOf('      ids.add(r.id);',i);if(i<0||j<=i)throw Error('Relatório fictício');s=s.slice(0,i)+s.slice(j);
  if(s.includes('Registro fictício de desenvolvimento')||!s.includes('const PORTAL_ENSAIO = true;')||!s.includes('const PORTAL_COMUNICACAO_PRODUCAO = false;'))throw Error('Ensaio divergente');
 }
 if(file==='coletor/app.mjs'){
  s=exact(s,"callback.href !==\n    '"+ph+"recuperar-senha.html'","!['"+ph+"recuperar-senha.html','"+mirror+"recuperar-senha.html'].includes(callback.href)");
  s=exact(s,'Primeiro acesso disponível no coletor de desenvolvimento publicado.','Primeiro acesso disponível no coletor publicado no endereço autorizado.');
 }
 if(file==='producao/coletor-ui.mjs'){
  const i=s.indexOf('// Vínculos exclusivos da massa fictícia'),j=s.indexOf('// Alguns equipamentos imprimem',i);if(i<0||j<=i)throw Error('Etiqueta');s=s.slice(0,i)+s.slice(j);
  s=exact(s,'  const sku = vinculosEtiquetaDEV[etiqueta.identificacao];\n','');
  s=exact(s,"(i.piloto_real === true\n            ? eanCurtoCorrespondeEtiqueta(i.ean, etiqueta)\n            : i.ean === etiqueta.identificacao &&\n              sku &&\n              i.sku === sku &&\n              i.loja_id === 'loja-9-5181')",'i.piloto_real === true && eanCurtoCorrespondeEtiqueta(i.ean, etiqueta)');
 }
 if(['manifest.json','entregas/motorista/manifest.json','coletor/manifest.json'].includes(file)){
  const x=JSON.parse(s);[x.name,x.short_name]=file==='manifest.json'?['Portal Bigmais em Casa','Bigmais em Casa']:file.startsWith('entregas')?['Minhas Entregas — Bigmais em Casa','Entregas']:['Bigmais Coletor','Coletor'];s=JSON.stringify(x,null,2)+'\n';
 }
 s=s.replace(/(\.(?:css|m?js)\?v=)[A-Za-z0-9._-]+/g,'$1v7.0.0');
 if(file.endsWith('.html')){
  s=s.replace(/(<meta\s+name="portal-versao"\s+content=")[^"]+(")/g,'$1v7.0.0$2').replaceAll('v6.0.16 · Desenvolvimento','v7.0.0 · Pré-conferência').replaceAll('class="badge-versao-cabecalho">v6.0.16','class="badge-versao-cabecalho">v7.0.0').replaceAll('_portal=v6.0.16','_portal=v7.0.0');s=exact(s,'<head>','<head>\n    '+lock);
 }
 if(s.includes(dr)||s.includes(dk)||s.includes(dh)||/sb_secret_|SUPABASE_SERVICE_ROLE_KEY|script\.google\.com\/macros/.test(s))throw Error('Ambiente/segredo residual: '+file);
 return s;
}
export function redirecionar(dest){return '<!doctype html>\n<html lang="pt-BR"><head>'+lock+'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0; url='+dest+'"><title>Portal Bigmais em Casa</title></head><body><main><h1>Portal Bigmais em Casa</h1><p>O módulo foi integrado à central autenticada.</p><a href="'+dest+'">Abrir portal</a></main></body></html>\n';}
