import test from 'node:test';
import assert from 'node:assert/strict';
import { localizarPessoa, criarColaborador, atualizarFicha, validarRegistro, salvarCadastro, alterarSituacao, possuiFinalidade } from '../colaboradores/validacoes.mjs';

const lojas = [{id:'09',rotulo:'Loja 09'}, {id:'05',rotulo:'Loja 05'}];
const motorista = { id: 1, chapa: 'ABC1', nome: 'Pessoa fictícia', loja: '09',
  funcao: 'Motorista', setor: false, motorista: true, usuario: false, separacao: false, ativo: true };
test('chapa normalizada reutiliza cadastro e conflitos bloqueiam criação', () => {
  assert.equal(localizarPessoa([motorista], ' abc1 '), motorista);
  assert.throws(() => localizarPessoa([motorista, {...motorista, id:2}], 'ABC1'), /duplicada/);
  assert.throws(() => criarColaborador([motorista], motorista, lojas), /já cadastrada/);
});
test('colaborador novo não recebe acessos', () => {
  const p = criarColaborador([motorista], {chapa:'ABC2', nome:'Teste', loja:'09', funcao:'Auxiliar',cpf:'00000000002',setor:true,ativo:true}, lojas);
  assert.equal(p.setor, true);
  for (const k of ['motorista','usuario','separacao']) assert.equal(p[k], false);
});
test('vínculo setorial preserva ID e acessos, inclusive ao retirar vínculo', () => {
  const p = atualizarFicha(motorista, {funcao:'Motorista', setor:true});
  assert.equal(p.id, motorista.id);
  assert.equal(p.motorista, true);
  assert.equal(p.setor, true);
  assert.equal(atualizarFicha(p,{funcao:'Motorista',setor:false}).motorista, true);
});
test('jornada diurna rejeita almoço incompleto ou invertido', () => {
  assert.throws(() => atualizarFicha(motorista,{funcao:'Motorista',entrada:'08:00',saida:'17:00',almoco:'12:00'}), /horários/);
  assert.throws(() => atualizarFicha(motorista,{funcao:'Motorista',entrada:'17:00',saida:'08:00'}), /horários/);
  assert.equal(atualizarFicha(motorista,{funcao:'Motorista',entrada:'08:00',almoco:'12:00',retorno:'13:00',saida:'17:00'}).saida,'17:00');
});
test('registro exige colaborador ativo e datas válidas', () => {
  const dados={id:1,tipo:'Folga',data:'2026-12-09'};
  assert.throws(() => validarRegistro([motorista],dados), /não habilitado/);
  const equipe=[{...motorista,setor:true}];
  assert.throws(() => validarRegistro(equipe,{...dados,fim:'2026-12-08'}), /datas/);
  assert.throws(() => validarRegistro(equipe,{...dados,data:'2026-02-30'}), /datas/);
  assert.equal(validarRegistro(equipe,dados).id,1);
});

const base = {chapa:'ABC2',nome:'Teste',loja:'09',funcao:'Auxiliar',cpf:'00000000002',setor:true,ativo:true};
test('loja principal e adicionais devem existir no catálogo', () => {
  assert.throws(() => criarColaborador([], {...base,loja:'99'}, lojas), /loja cadastrada/);
  assert.throws(() => criarColaborador([], {...base,lojasAdicionais:['99']}, lojas), /adicional/);
  assert.deepEqual(criarColaborador([], {...base,lojasAdicionais:['05','09']}, lojas).lojasAdicionais,['05']);
});
test('cadastro ativo exige finalidade; inativo pode não ter', () => {
  assert.throws(() => criarColaborador([], {...base,setor:false}, lojas), /finalidade/);
  const p=criarColaborador([], {...base,setor:false,ativo:false}, lojas);
  assert.equal(possuiFinalidade(p),false);
  assert.throws(() => alterarSituacao(p,true), /finalidade/);
});
test('ajudante ou consulta podem atuar sem vínculo com setor', () => {
  assert.equal(criarColaborador([], {...base,setor:false,ajudante:true,tarifaAjudante:'3,50'}, lojas).ajudante,true);
  assert.equal(criarColaborador([], {...base,setor:false,consulta:true}, lojas).consulta,true);
});
test('inativação preserva identidade e configurações sem apagar registros', () => {
  const p=criarColaborador([], base, lojas);
  const inativo=alterarSituacao(p,false);
  assert.equal(inativo.id,p.id);
  assert.equal(inativo.setor,true);
  assert.equal(inativo.ativo,false);
  assert.equal(alterarSituacao(inativo,true).ativo,true);
  assert.throws(() => salvarCadastro([p],p,{...base,setor:false},lojas),/finalidade/);
});
test('chapa e CPF duplicados são bloqueados e acessos exigem dados próprios', () => {
  const p=criarColaborador([],base,lojas);
  assert.throws(() => criarColaborador([p],{...base,chapa:'ABC3'},lojas),/CPF já cadastrado/);
  assert.throws(() => criarColaborador([], {...base,usuario:true},lojas),/nome de exibição/);
});

test('perfil operacional é explícito, validado no catálogo e independente do cargo', () => {
  const perfis = [{id:'assistente',nome:'Assistente',acoes:['consultar']}];
  const dados = {...base,funcao:'Assistente',usuario:true,nomeExibicao:'Demo',login:'demo',perfilId:'assistente'};
  assert.equal(criarColaborador([],dados,lojas,perfis).perfilId,'assistente');
  assert.throws(() => criarColaborador([], {...dados,perfilId:'admin'},lojas,perfis),/Perfil indisponível/);
  assert.equal(criarColaborador([], {...dados,usuario:false},lojas,perfis).perfilId,'');
  assert.equal(criarColaborador([], {...dados,perfilId:''},lojas,perfis).perfilId,'');
});

test('histórico preserva pessoa, ordenação e datas civis', async () => {
  const { formatarDataFuncional, categoriaRegistro, ordenarHistorico } = await import('../colaboradores/validacoes.mjs');
  const itens = [
    {id:1,data:'2026-12-03',tipo:'Falta justificada'},
    {id:2,data:'2026-12-10',tipo:'Folga'},
    {id:1,data:'2026-12-09',tipo:'Advertência verbal',criadoEm:'2026-12-09T17:00:00Z'},
    {id:1,data:'2026-12-09',tipo:'Atestado',criadoEm:'2026-12-09T18:00:00Z'},
  ];
  assert.deepEqual(ordenarHistorico(itens,1).map(r=>r.tipo),['Atestado','Advertência verbal','Falta justificada']);
  assert.equal(itens[0].tipo,'Falta justificada');
  assert.equal(formatarDataFuncional('2026-12-09'),'09/12/2026');
  assert.equal(formatarDataFuncional(''),'—');
  assert.equal(categoriaRegistro('Folga'),'descanso');
  assert.equal(categoriaRegistro('Advertência verbal'),'disciplinar');
  assert.equal(categoriaRegistro('Atestado'),'afastamento');
});

test('eventos têm título, horários coerentes e compartilhamento explícito', () => {
  const pessoas=[{...motorista,setor:true}];
  const dados={id:1,tipo:'Reunião',data:'2026-12-10',titulo:'Alinhamento',inicioHora:'09:00',fimHora:'10:00'};
  assert.equal(validarRegistro(pessoas,dados).compartilharAgenda,false);
  assert.equal(validarRegistro(pessoas,{...dados,compartilharAgenda:true}).compartilharAgenda,true);
  assert.throws(()=>validarRegistro(pessoas,{...dados,titulo:''}),/título/);
  assert.throws(()=>validarRegistro(pessoas,{...dados,fimHora:'08:00'}),/horários/);
  assert.throws(()=>validarRegistro(pessoas,{...dados,fimHora:''}),/horários/);
  assert.equal(validarRegistro(pessoas,{...dados,tipo:'Atestado',compartilharAgenda:true}).compartilharAgenda,undefined);
});

test('agenda interna projeta somente compromissos permitidos sem observações', async () => {
  const { montarAgenda, intervaloInicial } = await import('../colaboradores/agenda-interna.mjs');
  const pessoas = [{...motorista,setor:true}, {...motorista,id:2,setor:true,loja:'05'}, {...motorista,id:3,setor:true,ativo:false}];
  const itens = [
    {id:1,tipo:'Férias',data:'2026-12-01',fim:'2026-12-12',obs:'privado'},
    {id:1,tipo:'Reunião',data:'2026-12-10',titulo:'Alinhamento',compartilharAgenda:true,obs:'privado'},
    {id:1,tipo:'Reunião',data:'2026-12-11',titulo:'Privado',compartilharAgenda:false},
    {id:1,tipo:'Feedback',data:'2026-12-11',titulo:'Privado',compartilharAgenda:true},
    {id:1,tipo:'Atestado',data:'2026-12-10',compartilharAgenda:true},
    {id:2,tipo:'Folga',data:'2026-12-10'},
    {id:3,tipo:'Folga',data:'2026-12-10'},
  ];
  const f={inicio:'2026-12-09',fim:'2026-12-12'};
  const resultado=montarAgenda(itens,pessoas,f,['09']);
  assert.deepEqual(resultado.map(r=>r.tipo),['Férias','Reunião']);
  assert.ok(resultado.every(r=>!Object.hasOwn(r,'obs')));
  assert.equal(montarAgenda(itens,pessoas,{...f,tipo:'Evento'},['09']).length,1);
  assert.equal(montarAgenda(itens,pessoas,{...f,loja:'05'},['09']).length,0);
  assert.throws(()=>montarAgenda(itens,pessoas,{...f,fim:'2026-12-01'},['09']),/período/);
  assert.deepEqual(intervaloInicial(new Date('2026-12-10T01:00:00Z')),{inicio:'2026-12-09',fim:'2027-01-07'});
  assert.equal(validarRegistro(pessoas,{id:1,tipo:'Feedback',titulo:'Privado',data:'2026-12-10',compartilharAgenda:true}).compartilharAgenda,false);
});

test('grupos de registro preservam os tipos, sem duplicação, e respeitam a aba', async () => {
  const { TIPOS_EVENTO, TIPOS_OCORRENCIA, gruposRegistro } = await import('../colaboradores/validacoes.mjs');
  const tipos = [...TIPOS_EVENTO,...TIPOS_OCORRENCIA,'Férias','Folga'];
  assert.deepEqual(gruposRegistro(tipos).flatMap(g=>g.tipos).sort(),tipos.slice().sort());
  assert.deepEqual(gruposRegistro(['Folga']).flatMap(g=>g.tipos),['Folga']);
});
test('jornada calcula carga líquida, intervalo e período total', async () => {
  const { calcularJornada, formatarDuracaoJornada } = await import('../colaboradores/validacoes.mjs');
  assert.deepEqual(calcularJornada({entrada:'09:00',almoco:'12:00',retorno:'13:00',saida:'18:00'}),{total:540,intervalo:60,liquida:480});
  assert.deepEqual(calcularJornada({entrada:'07:00',saida:'14:20'}),{total:440,intervalo:0,liquida:440});
  assert.equal(calcularJornada({}),null);
  assert.throws(()=>calcularJornada({entrada:'09:00',almoco:'12:00',saida:'18:00'}),/horários/);
  assert.equal(formatarDuracaoJornada(440),'07h20');
});
test('adaptador de moeda converte BRL para formato de gravação', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInThisContext } = await import('node:vm');
  runInThisContext(readFileSync(new URL('../global/js/mascaras.js',import.meta.url),'utf8'));
  const { moedaParaCadastro } = await import('../colaboradores/mascaras-cadastro.mjs');
  assert.equal(moedaParaCadastro('R$ 0,30'),'0.30');
  assert.equal(moedaParaCadastro('R$ 1.234,56'),'1234.56');
  assert.equal(moedaParaCadastro(null),'');
  assert.throws(()=>moedaParaCadastro('abc'),/tarifa/);
});

test('agenda repete um evento sem duplicar o registro funcional',async()=>{
  const { montarAgenda }=await import('../colaboradores/agenda-interna.mjs');
  const pessoas=[{...motorista,setor:true}];
  const registro=validarRegistro(pessoas,{id:1,tipo:'Reunião',titulo:'MCI',data:'2026-12-10',compartilharAgenda:true,frequencia:'semanal',repetirAte:'2026-12-24'});
  const registros=[registro];
  const itens=montarAgenda(registros,pessoas,{inicio:'2026-12-11',fim:'2026-12-31'},['09']);
  assert.deepEqual(itens.map(x=>x.inicio),['2026-12-17','2026-12-24']);
  assert.equal(registros.length,1);
  assert.ok(itens.every(x=>x.recorrencia.includes('Semanalmente')));
});
test('recorrência mensal mantém dia original e usa último dia de mês curto',async()=>{
  const { ocorrenciasNoPeriodo }=await import('../colaboradores/recorrencia.mjs');
  assert.deepEqual(ocorrenciasNoPeriodo({data:'2027-01-31',frequencia:'mensal'},'2027-02-01','2027-04-30').map(x=>x.inicio),['2027-02-28','2027-03-31','2027-04-30']);
  assert.deepEqual(ocorrenciasNoPeriodo({data:'2024-02-29',frequencia:'anual'},'2025-01-01','2025-12-31').map(x=>x.inicio),['2025-02-28']);
  assert.deepEqual(ocorrenciasNoPeriodo({data:'2026-12-10',fim:'2026-12-12',frequencia:'semanal'},'2026-12-18','2026-12-18'),[{inicio:'2026-12-17',fim:'2026-12-19'}]);
  assert.deepEqual(ocorrenciasNoPeriodo({data:'2026-12-10',frequencia:'quinzenal'},'2026-12-10','2026-12-31').map(x=>x.inicio),['2026-12-10','2026-12-25']);
});
test('recorrência privada não vai para agenda e encerramento inválido é bloqueado',()=>{
  const pessoas=[{...motorista,setor:true}];
  const d={id:1,tipo:'Reunião',titulo:'MCI',data:'2026-12-10',frequencia:'diaria',repetirAte:'2026-12-09'};
  assert.throws(()=>validarRegistro(pessoas,{...d,compartilharAgenda:true}),/fim da repetição/);
  assert.equal(validarRegistro(pessoas,{...d,compartilharAgenda:false}).frequencia,'unica');
  assert.equal(validarRegistro(pessoas,{...d,tipo:'Feedback',compartilharAgenda:true}).compartilharAgenda,false);
  assert.equal(validarRegistro(pessoas,{...d,tipo:'Feedback',compartilharAgenda:true}).frequencia,'unica');
});


test('agrupamento visual de ocorrências não concede acesso disciplinar', async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const src=readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8');
 const resultado=runInNewContext(src+"\nJSON.stringify({categoria:portalCategoriaVisualRegistro('disciplinar'),cor:portalCorRegistro('advertencia_verbal'),tipos:portalTiposRegistroAutorizados(['gerenciar_registros_funcionais']).map(t=>t[0]),acao:portalAcaoRegistroReal('advertencia_verbal',false,true)})",{});
 const v=JSON.parse(resultado);assert.equal(v.categoria,'geral');assert.equal(v.cor,'disciplinar');assert.ok(v.tipos.includes('atraso'));assert.ok(!v.tipos.includes('advertencia_verbal'));assert.equal(v.acao,'registrar_advertencias');
});

test('atalho de registros e eventos exige a leitura e a escrita correspondentes', async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const s=readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8');
 const call=(expr)=>JSON.parse(runInNewContext(s+'\nJSON.stringify('+expr+')',{}));
 assert.deepEqual(call("portalModosRegistroRapido(['consultar_agenda'])"),[]);
 assert.deepEqual(call("portalModosRegistroRapido(['gerenciar_eventos','consultar_agenda'])"),['evento']);
 assert.deepEqual(call("portalModosRegistroRapido(['registrar_atestados','consultar_atestados'])"),['registro']);
 assert.deepEqual(call("portalModosRegistroRapido(['gerenciar_eventos','consultar_agenda','gerenciar_registros_funcionais','consultar_registros_funcionais'])"),['registro','evento']);
 assert.deepEqual(call("portalTiposCadastroRapido(['gerenciar_eventos','consultar_agenda','registrar_atestados','consultar_atestados'],'registro').map(t=>t[0])"),['atestado']);
 assert.ok(call("portalTiposCadastroRapido(['gerenciar_eventos','consultar_agenda','registrar_atestados','consultar_atestados'],'evento').every(t=>t[2]==='evento')"));
 assert.deepEqual(call("portalTiposCadastroRapido(['gerenciar_registros_funcionais'],'registro')"),[]);
});
test('atalho do cabeçalho reutiliza RPC de equipe e formulário de registros',async()=>{
 const {readFileSync}=await import('node:fs');
 const h=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const e=readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8');
 const r=readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8');
 assert.match(h,/<h2>Acessos operacionais<\/h2>/);
 assert.match(h,/<h2>Cadastros individuais<\/h2>/);
 assert.match(h,/<h2>Colaboradores do setor<\/h2>/);
 assert.match(h,/hidden id="colRegistroRapidoNovo"/);
 assert.match(e,/atalho\.hidden = painel\.hidden \|\| !modosRapidos\(\)\.length/);
 assert.match(e,/registros\.abrir\(p, modo === 'evento'/);
 assert.match(e,/p\.situacao === 'Ativo' && p\.inicio <= d\.hoje/);
 assert.match(r,/form\.hidden = !criar \|\| !modoCadastroRapido/);
 assert.match(r,/p_pessoa: p\.id, p_dados: payload/);
});


test('pessoas cadastradas: filtros de nome, chapa, loja e cargo e paginação de dez', async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const src=readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8');
 const pessoas=Array.from({length:23},(_,i)=>({id:String(i),nome:i===0?'João Teste':'Pessoa '+i,chapa:String(i).padStart(5,'0'),lojas:i%2?['09']:['05','09'],cargo:i===22?null:i%2?'Motorista':'Ajudante'}));
 const call=(expr)=>JSON.parse(runInNewContext(src+'\nJSON.stringify('+expr+')',{pessoas}));
 assert.equal(call("portalFiltrarPessoasCadastradas(pessoas,'joao','','')").length,1);
 assert.equal(call("portalFiltrarPessoasCadastradas(pessoas,'00001','','')")[0].id,'1');
 assert.equal(call("portalFiltrarPessoasCadastradas(pessoas,'','05','cargo:Ajudante')").length,11);
 assert.equal(call("portalFiltrarPessoasCadastradas(pessoas,'','','sem-cargo')")[0].id,'22');
 assert.deepEqual([0,1,2,99].map(p=>call(`portalPaginaPessoasCadastradas(pessoas,${p}).itens.length`)),[10,10,3,3]);
 assert.equal(call("portalPaginaPessoasCadastradas([],4)").pagina,0);
 assert.equal(call("portalPaginaPessoasCadastradas(pessoas.slice(0,10),1)").pagina,0);
 assert.match(src,/totalPaginavel\(\)/);
 assert.match(src,/\['pessoas','ferias'\]\.includes\(aba\) \? 10 : aba === 'agenda' \? 20 : 15/);
});
