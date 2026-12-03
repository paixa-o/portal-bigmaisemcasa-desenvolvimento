const assert=require('node:assert/strict');
const {intervalo}=require('../global/js/paginacao-dev.js');
const fs=require('node:fs');
const path=require('node:path');
let n=0;
function t(nome,fn){fn();n++;console.log(nome+' | OK');}
for(const total of [0,1,10,11,22,51,1000])t('Limite e cobertura de '+total+' registros',()=>{let vistos=[];for(let i=1;i<=intervalo(total,1).paginas;i++){const p=intervalo(total,i);assert(p.fim-p.inicio<=10);vistos.push(...Array.from({length:p.fim-p.inicio},(_,j)=>p.inicio+j));}assert.deepEqual(vistos,Array.from({length:total},(_,j)=>j));});
t('Página ajustada ao remover registros',()=>assert.equal(intervalo(11,9).atual,2));
t('Página inválida retorna à primeira',()=>assert.equal(intervalo(30,NaN).atual,1));
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
t('Listas auxiliares identificadas',()=>{for(const [file,ids] of Object.entries({'admin/usuarios.html':['reset-lista','lojas','perfis'],'solicitacoes/index.html':['produtos','lista-estorno'],'entregas/lancamentos-dev.html':['relatorio-resumo','relatorio-itens','sugestoes-entregador'],'entregas/motorista/index.html':['lista'],'horas/index.html':['corpo-tabela-faixas-horas']}))for(const id of ids)assert(read(file).includes(`id="${id}" data-paginar=`));});
t('Seleção de devoluções não corta em 50',()=>assert(!read('solicitacoes/consulta-dev.js').includes('slice(0,50)')));
t('Recursos novos publicados e no cache',()=>{for(const p of ['global/js/paginacao-dev.js','global/css/acabamento-dev.css']){assert(read('sw.js').includes('./'+p));assert(read('scripts/publicacao-dev.txt').split(/\r?\n/).includes(p));}});
console.log(`${n} verificações de paginação aprovadas.`);
