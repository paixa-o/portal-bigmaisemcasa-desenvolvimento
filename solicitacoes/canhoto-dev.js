// 10.14C2 — canhoto em duas vias, composição local e dados exclusivamente de teste.
const devCanhotoAviso='SIMULAÇÃO DEV — SEM VALIDADE — NÃO REALIZAR COLETA OU ENTREGA';
function devCanhotoMontar(o){
  if(!o||!['DEV','TRC'].includes(o.tipo)||!['Em andamento','Concluída'].includes(o.status)||!devAuthTokenValido(o.revisao)||!/^DEV-TESTE-\d{1,12}$/.test(o.numeroPedido||'')||!['loja','coleta'].includes(o.coletaTeste)||!['padrao','agendar','embalagem'].includes(o.observacaoTeste))return null;
  if(!Array.isArray(o.produtos)||typeof o.compraInteira!=='boolean'||(!o.compraInteira&&!o.produtos.length)||o.produtos.length>20)return null;
  if(o.produtos.some(p=>!p||typeof p.sku!=='string'||!p.sku||typeof p.descricao!=='string'||!p.descricao||!['Kg','Un'].includes(p.unidade)||typeof p.quantidade!=='string'||!(p.unidade==='Kg'?/^\d{1,6},\d{3}$/:/^\d{1,6}$/).test(p.quantidade)||Number(p.quantidade.replace(',','.'))<=0))return null;
  const loja=o.coletaTeste==='loja',troca=o.tipo==='TRC',acao=troca?'troca':'devolução',texto=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim()||'—';
  const produtos=o.produtos.map(p=>({sku:texto(p.sku),ean:texto(p.ean),descricao:texto(p.descricao),quantidade:texto(p.quantidade)+' '+p.unidade}));
  const dados=[['Protocolo',texto(o.protocolo)],['Pedido',texto(o.numeroPedido)],['Loja',texto(o.loja)],['Data da solicitação',texto(o.dataSolicitacao)],['Status',o.status],['Atendente',texto(o.solicitante)]];
  const cliente='DEV Teste Cliente | CPF: 000.000.000-00 | WhatsApp: (00) 00000-0000';
  const endereco=loja?'ENTREGUE EM LOJA — modalidade fictícia':'Rua Fictícia DEV, nº 100 (Coleta simulada - não realizar) — Bairro Fictício — Cidade Fictícia/MG — CEP 00000-000';
  const observacao=({padrao:'Registro fictício de desenvolvimento',agendar:'Simular agendamento de coleta',embalagem:'Simular produto embalado'})[o.observacaoTeste];
  const titulo=troca?'CANHOTO DE TROCA':loja?'COMPROVANTE DE DEVOLUÇÃO EM LOJA':'CANHOTO DE RECOLHIMENTO';
  return {dados,cliente,endereco,loja,motivo:texto(o.motivo),observacao,produtos,compraInteira:o.compraInteira,concluida:o.status==='Concluída',acao,
    dataOperacao:loja?(troca?'Data/Hora da Troca':'Data/Hora da Entrega'):'Data/Hora da Coleta',
    assinaturas:['Assinatura do Cliente / Responsável','Nome Legível / Doc. (RG ou CPF)',loja?'Assinatura do Atendente / Loja':'Assinatura do Motorista'],
    vias:[{rotulo:loja?'1ª VIA — EMPRESA / LOJA':'1ª VIA — EMPRESA / MOTORISTA',titulo,termo:loja?`Modelo de declaração de ${acao} presencial dos itens na unidade Bigmais em Casa.`:`Modelo de declaração de ${troca?'troca/recolhimento':'recolhimento para devolução'} pelo motorista do Bigmais em Casa.`},{rotulo:`2ª VIA — CLIENTE (COMPROVANTE DE ${acao.toUpperCase()})`,titulo:troca?'COMPROVANTE DE TROCA':loja?'COMPROVANTE DE DEVOLUÇÃO':'COMPROVANTE DE RECOLHIMENTO',termo:`Modelo de comprovante do cliente referente aos itens ${troca?'trocados':loja?'entregues para devolução':'recolhidos para devolução'} ao Bigmais em Casa.`}]};
}
function devCanhotoRenderizar(doc,m){
  const el=(tag,txt,cls)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
  const grupos=[];for(let i=0;i<Math.max(1,m.produtos.length);i+=5)grupos.push(m.produtos.slice(i,i+5));
  return grupos.flatMap((grupo,i)=>m.vias.map(v=>{
    const via=el('article',undefined,'canhoto-via-dev '+(v===m.vias[0]?'canhoto-primeira-dev':'canhoto-segunda-dev')),cab=el('div',undefined,'canhoto-cab-dev');
    cab.append(el('div',v.rotulo+(grupos.length>1?' — Folha '+(i+1)+' de '+grupos.length:''),'canhoto-rotulo-dev'),el('h3','BIGMAIS EM CASA — '+v.titulo),el('p',devCanhotoAviso,'canhoto-aviso-dev'));
    via.append(cab);const dados=el('div',undefined,'canhoto-dados-dev');for(const [k,x] of m.dados)dados.append(el('div',k+': '+x));via.append(dados);
    const bloco=(t,s)=>{const b=el('div',undefined,'canhoto-bloco-dev');b.append(el('h4',t),el('p',s));return b;};
    via.append(bloco('Dados do cliente fictício',m.cliente),bloco(m.loja?'Modalidade de entrega e motivo':'Endereço de coleta e motivo',m.endereco+' | Motivo: '+m.motivo+' | Obs.: '+m.observacao));
    if(m.compraInteira)via.append(bloco(m.acao.toUpperCase()+' TOTAL — COMPRA INTEIRA',m.produtos.length?'Itens discriminados na conferência gravada.':'Conferir volumes e itens conforme cupom/nota do pedido fictício.'));
    if(grupo.length){const table=el('table',undefined,'canhoto-tabela-dev'),head=el('thead'),tr=el('tr');for(const t of ['OK','SKU','EAN','Descrição do produto',m.concluida?'Qtd. gravada':'Qtd. solic.','Qtd. conf.'])tr.append(el('th',t));head.append(tr);table.append(head);const body=el('tbody');for(const p of grupo){const r=el('tr');for(const t of ['☐',p.sku,p.ean,p.descricao,p.quantidade,''])r.append(el('td',t));body.append(r);}table.append(body);via.append(table);}
    if(grupos.length>1){via.className+=' canhoto-multiplo-dev';if(i>0&&v===m.vias[0])via.className+=' canhoto-nova-folha-dev';}
    via.append(el('p',v.termo+' Apenas demonstração, sem confirmação real de recebimento.','canhoto-termo-dev'),el('p',m.dataOperacao+': ____/____/20____ às ____:____.','canhoto-data-dev'));
    const ass=el('div',undefined,'canhoto-assinaturas-dev');for(const t of m.assinaturas)ass.append(el('div',t));via.append(ass,el('p','DEV — NÃO ASSINAR OU USAR OPERACIONALMENTE','canhoto-aviso-dev'));return via;
  }));
}
