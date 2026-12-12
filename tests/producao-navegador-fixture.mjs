import { abrirDepartamentosProducao } from '../producao/departamentos-ui.mjs';
const result=document.getElementById('resultado');
const host=document.getElementById('painelProducao');
const geral={chave:'geral',nome:'Geral',revisao:'0'};
const personalizado={chave:'00000000-0000-4000-8000-000000000001',nome:'Balcão e fatiados',revisao:'1'};
const anterior={chave:'anterior',nome:'Designação anterior',revisao:'0'};
const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const itens=Array.from({length:3000},(_,n)=>{
  const loja=n%2===0?'A':'B',sku=String(100+n%300).padStart(6,'0');
  return {item_id:String(n+1),loja_id:loja,loja:'Loja '+loja,departamento:'PERECIVEIS',
    grupo_separacao:[geral,personalizado,anterior][n%3],
    pedido_id:String(1000+Math.floor(n/20)),rota:'ROTA 01',modalidade:'ENTREGA',
    sku,ean:sku,descricao:'Produto '+sku,unidade:'KG',qtd_origem:'0.5',
    data_prevista:hoje,status_origem:'PAGAMENTO AUTORIZADO',situacao_separacao:'PENDENTE'};
});
let consultas=0,mutacoes=0,erros=[];
window.addEventListener('error',e=>erros.push(e.message));
window.addEventListener('unhandledrejection',e=>erros.push(String(e.reason)));
const diagnostico={anteriores:[],janela_pedidos:150,janela_itens:3000,sem_rota:0,sem_previsao:0,itens_sem_departamento:0,itens_sem_catalogo:0,itens_un_fracionaria:0};
const resposta={ok:true,homologacao:true,modo:'DEPARTAMENTOS',revisao:'1',itens,designacoes:[],colaboradores:[],habilitacoes:[],diagnostico};
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const espera=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const achar=(seletor,txt,raiz=host)=>[...raiz.querySelectorAll(seletor)].find(e=>e.textContent.trim().startsWith(txt));
const bot=(txt,raiz=host)=>{const b=achar('button',txt,raiz);check(b&&!b.disabled,'Botão indisponível: '+txt);b.click();};
const escolher=(label,valor)=>{const e=achar('label',label)?.querySelector('select');check(e,'Filtro ausente: '+label);e.value=valor;e.dispatchEvent(new Event('change',{bubbles:true}));};
const linhas=()=>host.querySelectorAll('input[aria-label^="Selecionar SKU"]').length;
const indicador=txt=>achar('.indicadores > div',txt)?.querySelector('strong')?.textContent;
const seletor=txt=>achar('summary',txt)?.parentElement;
const abrir=async txt=>{const d=seletor(txt);check(d,'Seletor ausente: '+txt);d.open=true;await espera(30);return d;};
const concluir=async d=>{bot('Concluir seleção',d);await espera(30);};
const marcar=async(d)=>{bot('Marcar todos da busca',d);await espera(20);};
try{
  const encerrar=abrirDepartamentosProducao({host,atual:()=>true,validarServidor:async({op})=>{
    if(op!=='departamentos'){mutacoes++;throw Error('Mutação proibida no ensaio');}
    consultas++;return resposta;
  }});
  await espera(100);
  check(host.textContent.includes('Consulta concluída.'),'Consulta não concluída');
  check(indicador('Linhas de produtos')==='3000','Indicador inicial incorreto');
  check(linhas()===100,'Tabela inicial não paginada');
  const primeiro=host.querySelector('input[aria-label^="Selecionar SKU"]').getAttribute('aria-label');
  bot('Próxima');
  check(host.querySelector('input[aria-label^="Selecionar SKU"]').getAttribute('aria-label')!==primeiro||host.textContent.includes('Página 2 de 30'),'Navegação de página falhou');
  escolher('Loja','A');
  check(indicador('Linhas de produtos')==='1500','Filtro por loja incorreto');
  escolher('Departamento','PERECIVEIS');
  const busca=achar('label','Pedido, SKU ou produto').querySelector('input');
  busca.value='Produto 000100';busca.dispatchEvent(new Event('input',{bubbles:true}));await espera(300);
  check(indicador('Linhas de produtos')==='10','Busca não aplicada');
  bot('Limpar filtros');
  check(indicador('Linhas de produtos')==='3000','Limpeza de filtros incorreta');
  check(encerrar.mostrarAba('mapas'),'Aba mapas indisponível');
  const todosProdutos=await abrir('Produtos');
  check(todosProdutos.querySelectorAll('input[type=checkbox]').length===100,'Carga inicial de produtos incorreta');
  await marcar(todosProdutos);
  check(indicador('Linhas de produtos')==='3000','Marcar todos os produtos limitou a seleção à primeira página');
  bot('Voltar a todos',todosProdutos);await concluir(todosProdutos);
  const grupo=await abrir('Grupos de separação');
  check(grupo.querySelectorAll('input[type=checkbox]').length===1,'Filtro contém grupos automáticos');
  check(grupo.textContent.includes('Balcão e fatiados'),'Grupo personalizado ausente');
  await marcar(grupo);await concluir(grupo);
  check(indicador('Linhas de produtos')==='1000','Filtro de grupos incorreto');
  const pedidos=await abrir('Pedidos');
  check(pedidos.querySelectorAll('input[type=checkbox]').length===100,'Carga inicial de pedidos incorreta');
  await marcar(pedidos);await concluir(pedidos);
  check(indicador('Linhas de produtos')==='1000','Marcar todos os pedidos limitou a seleção à página');
  const produtos=await abrir('Produtos');
  check(produtos.querySelectorAll('input[type=checkbox]').length===100,'Catálogo de produtos incorreto');
  await marcar(produtos);await concluir(produtos);
  check(indicador('Linhas de produtos')==='1000','Seleção de produtos incompleta');
  for(const modelo of ['consolidado','analitico','mapaPorProduto']){
    escolher('Modelo do mapa',modelo);
    bot('Gerar mapa dos itens filtrados');
    check(host.textContent.includes('Mapa gerado com 1000 linha(s).'),'Mapa incompleto: '+modelo);
    check(host.querySelector('.producao-mapa-documento table'),'Mapa sem tabela: '+modelo);
  }
  check(encerrar.mostrarAba('designacoes'),'Aba designações indisponível');
  check(encerrar.mostrarAba('relatorio'),'Aba relatório indisponível');
  check(encerrar.mostrarAba('departamentos'),'Retorno à separação indisponível');
  const diag=achar('summary','Diagnóstico operacional').parentElement;diag.open=true;await espera(30);
  check(diag.textContent.includes('Montagem da interface (JS/DOM)'),'Métrica de interface ausente');
  check(consultas===1,'Filtros fizeram nova consulta ao servidor');
  check(mutacoes===0,'Mutação indevida');
  check(erros.length===0,'Erros de navegador: '+erros.join('; '));
  encerrar();check(host.children.length===0,'Encerramento deixou interface montada');
  result.textContent='HOMOLOGACAO_OK | 3000 linhas | 3 mapas | filtros, paginação, seleção integral, diagnóstico | 1 consulta simulada | 0 mutações';
}catch(e){result.textContent='HOMOLOGACAO_FALHOU: '+e.message;}
