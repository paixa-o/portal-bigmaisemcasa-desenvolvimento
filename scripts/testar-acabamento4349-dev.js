const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');let n=0;
function t(nome,fn){fn();n++;console.log(nome+' | OK');}
function tag(file,id){const s=read(file),re=new RegExp('<(?:input|select|textarea)\\b[^>]*\\bid="'+id+'"[^>]*>');const m=s.match(re);assert.ok(m,`${file} ${id}`);return m[0];}
function obrig(file,ids,sim=true){for(const id of ids)assert.equal(/\brequired\b/.test(tag(file,id)),sim,`${file} ${id}`);}
t('Login e definição condicional de senha',()=>{obrig('index.html',['input-usuario','input-senha']);assert.match(read('login/login.js'),/codigo.required = confirmar.required = definir/);});
t('Cadastro independente e integrado preservam contatos opcionais',()=>{for(const [f,p] of [['entregas/index.html',''],['entregas/lancamentos-dev.html','cad-']]){obrig(f,['chapa','nome','funcao','tarifa','situacao'].map(x=>p+x));obrig(f,['cpf','telefone'].map(x=>p+x),false);}});
t('Lançamento exige data, loja, quantidade e seleção real',()=>{obrig('entregas/lancamentos-dev.html',['data','loja','quantidade']);assert.match(read('entregas/lancamentos-dev.js'),/Selecione um entregador da lista/);});
t('Relatório do setor exige datas; filtros opcionais',()=>{obrig('entregas/lancamentos-dev.html',['pdf-inicio','pdf-fim','rh-mes']);obrig('entregas/lancamentos-dev.html',['inicio','fim','pdf-loja','pdf-entregador','busca'],false);});
t('Solicitação exige modalidade, loja, pedido e motivo; busca é independente',()=>{obrig('solicitacoes/index.html',['tipo','loja','pedido','motivo','motivo-cancelamento']);obrig('solicitacoes/index.html',['busca-codigo','quantidade','inteira'],false);assert.match(read('solicitacoes/consulta-dev.js'),/!inteira&&!itens.length/);});
t('Estorno exige dados fiscais e dispensa valores quando não pago',()=>{obrig('solicitacoes/index.html',['nf-pedido','nf-dev','seq-cli','valor-pedido','valor-dev','pagamento']);assert.match(read('solicitacoes/consulta-dev.js'),/const off=v\|\|\$\('nao-pago'\).checked/);});
t('Período do motorista e código condicional',()=>{obrig('entregas/motorista/index.html',['sim-nome','sim-chapa','sim-inicio','sim-fim','chapa','senha','inicio','fim']);assert.match(read('entregas/motorista/motorista.js'),/\$\('codigo'\).disabled=!\$\('primeiro'\).checked/);});
t('Horários para cálculo; saída real opcional',()=>{obrig('horas/index.html',['hora-entrada','hora-saida-almoco','hora-volta-almoco']);obrig('horas/index.html',['hora-saida-real'],false);});
t('CSS de canhoto não oculta outros relatórios',()=>{const s=read('solicitacoes/consulta-dev.css');assert(!s.includes('body main>*:not(#comprovante)'));assert(s.includes('body:has(#comprovante:not([hidden])) main>*:not(#comprovante)'));assert(read('entregas/relatorios-dev.css').includes('#relatorio tr.fora-pagina-dev{display:table-row!important}'));});
console.log(`${n} verificações de acabamento e campos aprovadas.`);
