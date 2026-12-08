import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const util=ler('../global/js/utilitarios.js');
const antigo=vm.createContext({}),novo=vm.createContext({});
// Referência congelada do controlador anterior (c6b9e1c).
vm.runInContext(util+'\n'+"function preparar(r,data){if(data?.protocolo!==r.protocolo||data.status!=='Aguardando Financeiro'||!(/^[a-f0-9]{32}$/).test(data.revisao||''))throw new Error('Estorno indisponível.');}\nfunction baixar(r,data,atob){if(!data?.ok)throw new Error(data?.mensagem||'Acesso não confirmado.');if(data.protocolo!==r.protocolo||data.nome!==r.protocolo+'.pdf'||typeof data.pdf!=='string'||data.pdf.length>13981016||!Number.isSafeInteger(data.bytes)||data.bytes<16||data.bytes>10485760)throw new Error('Resposta inválida.');const raw=atob(data.pdf);if(raw.length!==data.bytes)throw new Error('Tamanho inválido.');return raw;}\nfunction mensagem(r,o){if(o?.protocolo!==r.protocolo||o.tipo!=='EST'||o.status!=='Concluída'||o.loja!==r.loja||!portalValidarCodigoHexadecimal(o.revisao))throw Error('Dados da mensagem não confirmados.');}\nfunction comunicacao(r,o){if(!o||o.protocolo!==r.protocolo||o.tipo!==r.tipo||o.loja!==r.loja||o.status!==r.status||!portalValidarCodigoHexadecimal(o.revisao))throw Error('Registro alterado. Atualize a consulta.');}\nfunction arquivo(file,$){return !(!file||!(/\\.pdf$/i).test(file.name)||file.size<16||file.size>10485760||!$('pdfAceiteDev8').checked);}\nfunction concluir(r,data){if(!data?.ok||data.protocolo!==r.protocolo)throw new Error(data?.mensagem||'Conclusão não confirmada.');}",antigo);
vm.runInContext(util+'\n'+ler('../solicitacoes/comprovantes.js'),novo);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const r={protocolo:'EST-1',loja:'Loja 9',tipo:'EST',status:'Concluída'};
const d={...r,revisao:'a'.repeat(32)};
test('preparação e conclusão preservam identidade e confirmação',()=>{
  for(const v of [null,{},d,{...d,status:'Aguardando Financeiro'},{...d,status:'Aguardando Financeiro',revisao:'x'},{...d,protocolo:'EST-2'},{ok:true,protocolo:r.protocolo},{ok:false,mensagem:'Negado'},{ok:true,protocolo:'EST-2'}]){
    igual(resultado(()=>call(novo,'portalValidarPreparacaoComprovante',r,v)),resultado(()=>call(antigo,'preparar',r,v)));
    igual(resultado(()=>call(novo,'portalValidarConclusaoComprovante',r,v)),resultado(()=>call(antigo,'concluir',r,v)));
  }
});
test('download preserva limites, identidade, decodificação e tamanho',()=>{
  const raw='%PDF-1.7 teste fictício';
  const pdf=Buffer.from(raw,'latin1').toString('base64');
  const v={ok:true,protocolo:r.protocolo,nome:r.protocolo+'.pdf',pdf,bytes:raw.length};
  for(const data of [null,{},v,{...v,ok:false,mensagem:'Negado'},{...v,protocolo:'EST-2'},{...v,nome:'outro.pdf'},{...v,pdf:null},{...v,pdf:'!'},{...v,bytes:15},{...v,bytes:10485761},{...v,bytes:10485760},{...v,bytes:raw.length+1},{...v,bytes:16.5},{...v,pdf:'A'.repeat(13981017)}]){
    const a=[],b=[];
    const dec=log=>s=>{log.push(s.length);return atob(s);};
    igual(resultado(()=>call(novo,'portalDecodificarComprovante',r,data,dec(b))),resultado(()=>call(antigo,'baixar',r,data,dec(a))));
    igual(b,a);
  }
});
test('comunicações preservam identidade, tipo, loja, situação e revisão',()=>{
  for(const o of [null,{},d,{...d,protocolo:'EST-2'},{...d,tipo:'DEV'},{...d,status:'Cancelada'},{...d,loja:'Loja 1'},{...d,revisao:'x'},{...d,revisao:null}]){
    igual(resultado(()=>call(novo,'portalValidarMensagemComprovante',r,o)),resultado(()=>call(antigo,'mensagem',r,o)));
    igual(resultado(()=>call(novo,'portalValidarDocumentoComunicacao',r,o)),resultado(()=>call(antigo,'comunicacao',r,o)));
  }
});
test('seleção de PDF preserva extensão, limites e aceite obrigatório',()=>{
  for(const file of [null,undefined,...['a.pdf','a.PDF','a.txt','a.pdf.exe'].flatMap(name=>[0,15,16,10485759,10485760,10485761].map(size=>({name,size})))])for(const aceite of [false,true]){
    const a=[],b=[];
    igual(call(novo,'portalArquivoComprovanteValido',file,()=>{b.push('aceite');return aceite;}),call(antigo,'arquivo',file,id=>{a.push('aceite');return {checked:aceite};}));
    igual(b,a);
  }
});
