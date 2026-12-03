// D3: cálculos locais sobre lançamentos já autorizados. Sem rede, persistência ou recálculo de tarifa.
const devRelatorios = (() => {
 const normalizar = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
 const dataBR = d => d.split('-').reverse().join('/');
 function filtrar(registros, f={}) {
  if(f.inicio&&f.fim&&f.inicio>f.fim) throw Error('Data inicial posterior à final.');
  const busca=normalizar(f.busca);
  return registros.filter(r=>(!f.inicio||r.data>=f.inicio)&&(!f.fim||r.data<=f.fim)&&(!f.loja||r.loja===f.loja)&&(!f.funcao||r.funcao===f.funcao)&&(!f.chapa||r.chapa===f.chapa)&&(!busca||normalizar(r.nome).includes(busca)||normalizar(r.chapa).includes(busca))).sort((a,b)=>(f.ordem==='ASC'?1:-1)*a.data.localeCompare(b.data)||a.nome.localeCompare(b.nome,'pt-BR')||a.id.localeCompare(b.id));
 }
 function centavos(v){const n=Math.round(v*100);if(typeof v!=='number'||!Number.isSafeInteger(n)||n<0||Math.abs(v*100-n)>1e-6)throw Error('Comissão inválida.');return n;}
 function soma(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('Total fora do limite.');return n;}
 function resumir(registros,agrupar=true){
  const grupos=new Map(),total={registros:0,motoristas:0,ajudantes:0,centavos:0,centavosMotoristas:0,centavosAjudantes:0};
  for(const r of registros){
   if(!['Motorista','Ajudante'].includes(r.funcao)||!Number.isSafeInteger(r.quantidade)||r.quantidade<1)throw Error('Lançamento inválido.');
   const c=centavos(r.comissao),motorista=r.funcao==='Motorista',q=motorista?'motoristas':'ajudantes',v=motorista?'centavosMotoristas':'centavosAjudantes';
   total.registros++;total[q]=soma(total[q],r.quantidade);total[v]=soma(total[v],c);total.centavos=soma(total.centavos,c);
   // Nome e função históricos podem variar para a mesma chapa; não misturar funções.
   if(!agrupar)continue;
   const chave=JSON.stringify([r.chapa,r.nome,r.funcao]);
   if(!grupos.has(chave))grupos.set(chave,{chapa:r.chapa,nome:r.nome,funcao:r.funcao,dias:new Set(),quantidade:0,centavos:0});
   const g=grupos.get(chave);g.dias.add(r.data);g.quantidade=soma(g.quantidade,r.quantidade);g.centavos=soma(g.centavos,c);
  }
  return {...total,grupos:[...grupos.values()].map(g=>({...g,dias:g.dias.size})).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')||a.chapa.localeCompare(b.chapa)||a.funcao.localeCompare(b.funcao))};
 }
 function paginar(registros,pagina=1,tamanho=25){if(!Number.isSafeInteger(tamanho)||tamanho<1)throw Error('Tamanho inválido.');const paginas=Math.max(1,Math.ceil(registros.length/tamanho));const atual=Math.max(1,Math.min(paginas,Number.isSafeInteger(pagina)?pagina:1));return {atual,paginas,itens:registros.slice((atual-1)*tamanho,atual*tamanho)};}
 return Object.freeze({filtrar,resumir,paginar,dataBR});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=devRelatorios;
