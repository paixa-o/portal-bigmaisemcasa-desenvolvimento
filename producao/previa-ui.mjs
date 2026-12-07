import { prepararImportacao } from './importador-csv.mjs';

// Prévia local: os arquivos nunca são enviados nesta versão.
// O servidor concede apenas o contexto administrativo de leitura.
export function abrirPreviaProducao({autorizar,atual,onClose}){
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const dlg=el('dialog',undefined,'dialogAmplo modal-operacional-dev');
 dlg.id='previaProducaoV1';dlg.setAttribute('aria-labelledby','previaProducaoTituloV1');
 const titulo=el('h2','Importar pedidos');titulo.id='previaProducaoTituloV1';
 const intro=el('p','Selecione os relatórios Completo e Rotas da mesma extração.','nota');
 const aviso=el('p','Desenvolvimento — somente validação. Nenhum pedido será gravado.','notice');
 const form=el('form');const campos=el('div',undefined,'campos2');
 const labelFile=(rotulo)=>{const l=el('label',rotulo);const f=el('input');f.type='file';f.accept='.csv,text/csv';f.required=true;l.append(f);campos.append(l);return f;};
 const completo=labelFile('Completo (CSV) *'),rotas=labelFile('Rotas (CSV) *');
 const footer=el('div',undefined,'campos2');const analisar=el('button','Validar arquivos');analisar.type='submit';
 const fechar=el('button','Fechar','sec');fechar.type='button';footer.append(analisar,fechar);
 const estado=el('p');estado.setAttribute('role','status');estado.setAttribute('aria-live','polite');
 const resultado=el('section');resultado.hidden=true;resultado.setAttribute('aria-label','Resumo da importação');
 form.append(campos,footer);dlg.append(titulo,intro,aviso,form,estado,resultado);document.body.append(dlg);
 let geracao=0,encerrado=false,ocupado=false;
 const limpar=()=>{geracao++;resultado.replaceChildren();resultado.hidden=true;estado.textContent='';estado.classList.remove('erro');};
 const encerrar=()=>{if(encerrado)return;encerrado=true;limpar();form.reset();if(dlg.open)dlg.close();dlg.remove();onClose?.();};
 const vivo=(g)=>!encerrado&&g===geracao&&atual();
 const contextoValido=c=>c?.modo==='PREVIA'&&c.gravacao_liberada===false&&typeof c.revisao==='string'&&/^\d+$/.test(c.revisao)&&Array.isArray(c.lojas)&&c.lojas.every(l=>typeof l?.id==='string'&&typeof l.numero==='string'&&typeof l.rotulo==='string');
 function travar(v){ocupado=v;analisar.disabled=v;completo.disabled=v;rotas.disabled=v;}
 async function ler(f){
  if(!f||!f.name.toLowerCase().endsWith('.csv')||f.size<1||f.size>25000000)throw Error('Selecione um CSV válido de até 25 MB.');
  const b=await f.arrayBuffer();let texto;
  try{texto=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{throw Error('O CSV deve estar em UTF-8. Exporte novamente o relatório.');}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  return {texto,hash};
 }
 function render(r,c,h1,h2){
  const s=r.resumo;const h=el('h3','Prévia validada');const indicadores=el('div',undefined,'indicadores kpis-dev');
  const kpi=(nome,v)=>{const b=el('div',undefined,'painel');b.append(el('span',nome),el('strong',Number(v).toLocaleString('pt-BR')));indicadores.append(b);};
  kpi('Pedidos',s.pedidos);kpi('Linhas de produtos',s.itens);kpi('Pedidos elegíveis à separação',s.elegiveisProducao);kpi('Itens elegíveis',s.itensElegiveis);
  const tabela=el('table'),thead=el('thead'),tr=el('tr'),tb=el('tbody');for(const t of ['Loja','Pedidos'])tr.append(el('th',t));thead.append(tr);tabela.append(thead,tb);
  for(const l of c.lojas){if(!Object.hasOwn(s.porLoja,l.numero))continue;const row=el('tr');row.append(el('td',l.rotulo),el('td',String(s.porLoja[l.numero])));tb.append(row);}
  const lista=el('ul');for(const [status,n] of Object.entries(s.porStatus))lista.append(el('li',status+' — '+n));
  const tipos=el('p',s.entregas+' entregas · '+s.retiradas+' retiradas','nota');
  const hash=el('p','Identificação dos arquivos: '+h1.slice(0,12)+' / '+h2.slice(0,12)+' · Revisão '+c.revisao,'nota');
  const nota=el('p','Prévia aprovada. A gravação ainda não está disponível.','notice');
  resultado.replaceChildren(h,indicadores,tipos,tabela,el('h3','Situação dos pedidos'),lista,hash,nota);resultado.hidden=false;
 }
 completo.addEventListener('change',limpar);rotas.addEventListener('change',limpar);
 fechar.addEventListener('click',encerrar);dlg.addEventListener('cancel',e=>{e.preventDefault();encerrar();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(ocupado||encerrado)return;
  limpar();const g=geracao;travar(true);estado.textContent='Verificando acesso e arquivos…';
  try{
   const ctx=await autorizar();if(!vivo(g))return;if(!contextoValido(ctx))throw Error('Acesso à prévia não confirmado.');
   const a=await ler(completo.files[0]),b=await ler(rotas.files[0]);if(!vivo(g))return;
   if(a.hash===b.hash)throw Error('Selecione dois relatórios diferentes.');
   const dados=prepararImportacao(a.texto,b.texto);
   const permitido=new Set(ctx.lojas.map(l=>l.id));
   if(dados.pedidos.some(p=>!permitido.has(p.pedido.loja_id)))throw Error('Há pedidos de lojas não autorizadas.');
   const final=await autorizar();if(!vivo(g))return;
   if(!contextoValido(final)||final.revisao!==ctx.revisao||JSON.stringify(final.lojas)!==JSON.stringify(ctx.lojas))throw Error('O contexto mudou. Valide os arquivos novamente.');
   render(dados,final,a.hash,b.hash);estado.textContent='Validação concluída. Nenhum dado gravado.';
  }catch(err){if(vivo(g)){estado.textContent=err instanceof Error?err.message:'Não foi possível validar os arquivos.';estado.classList.add('erro');}}
  finally{if(vivo(g))travar(false);else if(!encerrado)encerrar();}
 });
 dlg.showModal();return encerrar;
}
