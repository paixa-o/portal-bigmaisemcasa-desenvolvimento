import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

// Referências do candidato integral aprovado no diagnóstico 48181698619.
// Atualizar conscientemente se uma dessas funções for modificada.
const referencias = {
  "page": "ab15643a3fa8309f1901dc5696292bc8c15cf4430a0c2782a64a829b061e3ed1",
  "runQuery": "e59bc70fd499105f5ce914ee8bc5f9c206b8698d330f5a8676e92c58d62c724e",
  "minPage": "ae315b3ebb1d5e740c3cc01c2c1856220c2ef0e961310cba773155a9c5b0e2ac",
  "entQuery": "e05cdbeffc598ce557376f0fc82fc5eda8f5cda3d5c248185b055fb3a54cc694",
  "refreshAfterWrite": "0b1021855eebf90735728a5e0afae0349c1cabc5afd637c4fad1f579b583f652",
  "updateNewFields": "34a0061db0eef99d10d5777ea9a85363d3e1182e8c9abc18bb418ab60373475a"
};
const source = readFileSync(new URL('../global/js/portal-supabase.js', import.meta.url), 'utf8');
test('controlador completo possui sintaxe JavaScript válida', () => {
  new vm.Script(source);
});
test('seis fluxos formatados preservam a referência integral aprovada', () => {
  for (const [nome, hash] of Object.entries(referencias)) {
    const re = new RegExp('^(?:async )?function ' + nome + '\\(', 'm');
    const match = re.exec(source);
    assert.ok(match, nome);
    const fim = source.indexOf('\n}', match.index);
    assert.ok(fim > match.index, nome);
    const atual = source.slice(match.index, fim + 2);
    assert.equal(createHash('sha256').update(atual).digest('hex'), hash, nome);
  }
});


test('menu inicial conserva os elementos em sincronizações sem alteração de acesso', () => {
  const inicio = source.indexOf('let assinaturaHome54 = null;');
  const fim = source.indexOf("\n$('tabHome54').addEventListener", inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const elemento = () => ({
    dataset: {}, children: [], disabled: false,
    append(...els) { this.children.push(...els); },
    addEventListener() {},
    replaceChildren() { this.children = []; },
    get childElementCount() { return this.children.length; },
    querySelectorAll() { return this.children.filter(x => x.className === 'card-modulo' && x.type === 'button'); },
  });
  const root = elemento(), usuario = elemento();
  let sincronizacoesAgenda = 0;
  const ctx = vm.createContext({
    $: id => id === 'homeCards54' ? root : usuario,
    document: { createElement: elemento, querySelector: () => ({ href: '/horas' }) },
    email: 'teste', busy: false, permissions: {}, minDisponivel48: false,
    temAcao: () => true, acAdmin: () => true, cadAdmin: () => true,
    producaoAbasPermitidas: () => [],
    previaAgendaHome: { sync() { sincronizacoesAgenda++; } },
  });
  vm.runInContext(source.slice(inicio,fim),ctx);
  vm.runInContext('renderHome54()',ctx);
  const primeiro = root.children[0];
  ctx.busy = true;
  vm.runInContext('renderHome54()',ctx);
  assert.equal(root.children[0], primeiro);
  assert.equal(primeiro.disabled,true);
  ctx.busy = false;
  vm.runInContext('renderHome54()',ctx);
  assert.equal(root.children[0],primeiro);
  assert.equal(primeiro.disabled,false);
  const col = root.children.at(-1);
  col.dataset.carregando='true';
  vm.runInContext('renderHome54()',ctx);
  assert.equal(col.disabled,true);
  ctx.temAcao = () => false;
  vm.runInContext('renderHome54()',ctx);
  assert.notEqual(root.children[0],primeiro);
  assert.ok(root.children.length > 0);
  assert.ok(!root.children.some(x => x.children?.some(y => y.textContent === 'Coletor')));
  assert.equal(sincronizacoesAgenda, 5);
});

test('consultas administrativas iniciam acessos e cargos sem espera serial', async () => {
  const inicio = source.indexOf('async function acLoadBaseDev3(');
  const fim = source.indexOf('\nfunction cadPermissionDeps',inicio);
  assert.ok(inicio >= 0 && fim > inicio);
  const el = {value:''};
  let resolverBase, resolverCargos;
  const chamadas=[];
  const ctx=vm.createContext({
    busy:false,token:'sessao',acPage:0,acData:null,
    $:()=>el,acAdmin:()=>true,acRender(){},acIndicadoresDev(){},acMessage(){},setBusy(){},acValidate:x=>x,
    post:()=>{chamadas.push('base');return new Promise(r=>resolverBase=r);},
    gestaoCargos:{carregar(){chamadas.push('cargos');return new Promise(r=>resolverCargos=r);},limpar(){chamadas.push('limpar');}},
  });
  vm.runInContext(source.slice(inicio,fim),ctx);
  const resultado=vm.runInContext('acLoadBaseDev3(true)',ctx);
  assert.deepEqual(chamadas,['base','cargos']);
  resolverBase({data:{lojas:[],pendentes:[]}});
  resolverCargos([]);
  assert.equal(await resultado,true);
});


test('administração local usa permissões existentes e limita a resposta às lojas autorizadas', () => {
  const ctx=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/funcionarios-locais.js',import.meta.url),'utf8'),ctx);
  const permitir=vm.runInContext('portalPodeAdministrarFuncionarioLocal',ctx);
  const validar=vm.runInContext('portalValidarFuncionariosLocais',ctx);
  const contexto={perfil:'atendimento',escopo_global:false,acoes:['consultar_usuarios','editar_usuarios'],lojas:[{id:'9'}]};
  assert.equal(permitir('sessao',contexto),true);
  assert.equal(permitir('sessao',{...contexto,acoes:['consultar_usuarios']}),false);
  assert.equal(permitir('sessao',{...contexto,escopo_global:true}),false);
  assert.equal(permitir('',contexto),false);
  const cargo={id:'11111111-1111-1111-1111-111111111111',nome:'Teste',descricao:'',ativo:true};
  const pessoa={id:'p',nome:'Exemplo',chapa:'001',cargo:'Teste',cargo_id:cargo.id,telefone:'',situacao:'Ativo',lojas:['9'],revisao:'a'.repeat(32)};
  const resposta={pessoas:[pessoa],cargos:[cargo],limite:250};
  assert.equal(validar(resposta,contexto.lojas),resposta);
  assert.equal(validar({...resposta,pessoas:[{...pessoa,chapa:null}]},contexto.lojas).pessoas[0].chapa,null);
  assert.throws(()=>validar({...resposta,pessoas:[{...pessoa,lojas:['9','5']}]},contexto.lojas),/inválida/);
  assert.throws(()=>validar({...resposta,pessoas:[{...pessoa,cpf:'teste'}]},contexto.lojas),/inválida/);
});


test('equipe real rejeita lojas externas, candidatos delegados e dados sensíveis',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
  const validar=vm.runInContext('portalValidarEquipeColaboradores',ctx);
  const contexto={perfil:'atendimento',lojas:[{id:'9',rotulo:'Loja 9'}]};
  const pessoa={id:'p',nome:'Exemplo',cargo:'Teste',loja:'9',situacao:'Ativo',inicio:'2026-12-09',fim:null,revisao:null,historico:[]};
  const resposta={limite:250,hoje:'2026-12-09',lojas:contexto.lojas,pode_vincular:false,equipe:[pessoa],candidatos:[],cargos:[]};
  assert.equal(validar(resposta,contexto),resposta);
  assert.throws(()=>validar({...resposta,equipe:[{...pessoa,loja:'5'}]},contexto),/inválida/);
  assert.throws(()=>validar({...resposta,equipe:[{...pessoa,cpf:'teste'}]},contexto),/inválida/);
  assert.throws(()=>validar({...resposta,pode_vincular:true},contexto),/inválida/);
  assert.throws(()=>validar({...resposta,candidatos:[{}]},contexto),/inválida/);
  const admin={...contexto,perfil:'admin'};
  const candidato={id:'x',nome:'Exemplo',chapa:null,cargo:'Teste',lojas:['9'],revisao:'a'.repeat(32)};
  const equipeAdmin=[{...pessoa,revisao:'b'.repeat(32)}];
  assert.equal(validar({...resposta,equipe:equipeAdmin,pode_vincular:true,candidatos:[candidato]},admin).candidatos.length,1);
  assert.throws(()=>validar({...resposta,equipe:equipeAdmin},contexto),/inválida/);
  assert.throws(()=>validar({...resposta,equipe:[{...pessoa,historico:[{inicio:'2026-12-09',fim:'2026-12-09',encerrado_em:'2026-12-09T12:00:00Z'}]}]},contexto),/inválida/);
  assert.throws(()=>validar({...resposta,equipe:equipeAdmin,pode_vincular:true,candidatos:[{...candidato,id:'p'}]},admin),/inválida/);
});


test('cadastro setorial usa apenas dados funcionais normalizados e catálogo autorizado',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
  const preparar=vm.runInContext('portalPrepararColaboradorSetorial',ctx);
  const dados={pode_vincular:true,cargos:[{id:'cargo'}],lojas:[{id:'9'}]};
  const campos={nome:' Exemplo ',chapa:' ab123 ',cpf:'900.000.000-00',telefone:'(33) 99999-9999',cargo:'cargo',loja:'9'};
  assert.deepEqual(JSON.parse(JSON.stringify(preparar(campos,dados))),{p_nome:'Exemplo',p_chapa:'AB123',p_cpf:'90000000000',p_telefone:'33999999999',p_cargo:'cargo',p_loja:'9'});
  assert.throws(()=>preparar({...campos,loja:'5'},dados),/autorizada/);
  assert.throws(()=>preparar({...campos,cargo:'outro'},dados),/autorizada/);
  assert.throws(()=>preparar({...campos,cpf:'123'},dados),/Confira/);
  assert.throws(()=>preparar(campos,{...dados,pode_vincular:false}),/autorizada/);
});


test('jornada real calcula minutos líquidos e rejeita horários diurnos inválidos',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/jornadas-colaboradores.js',import.meta.url),'utf8'),ctx);
  const minutos=vm.runInContext('portalMinutosJornada',ctx);
  const validar=vm.runInContext('portalValidarJornadaReal',ctx);
  const dia={dia:1,entrada:'08:00',almoco:'12:00',retorno:'13:00',saida:'17:00'};
  assert.equal(minutos(dia),480);
  assert.equal(minutos({...dia,almoco:null,retorno:null}),540);
  assert.throws(()=>minutos({...dia,saida:'07:00'}),/horários/);
  assert.throws(()=>minutos({...dia,retorno:null}),/horários/);
  const pessoa={id:'p',loja:'9'},d={pessoa:'p',loja:'9',hoje:'2026-12-09',inicio_minimo:'2026-12-09',pode_editar:true,revisao:'a'.repeat(32),versoes:[{inicio:'2026-12-09',fim:null,ciclo_atual:true,criado_em:'2026-12-09T12:00:00Z',minutos:480,dias:[dia]}]};
  assert.equal(validar(d,pessoa),d);
  assert.throws(()=>validar({...d,loja:'5'},pessoa),/inválida/);
  assert.throws(()=>validar({...d,versoes:[{...d.versoes[0],minutos:481}]},pessoa),/inválido/);
});


test('registros reais separam categorias e não compartilham feedback',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8'),ctx);
 const preparar=vm.runInContext('portalPrepararRegistroReal',ctx);
 const d={vigente:true,inicio_vinculo:'2026-12-10',acoes:['gerenciar_eventos','gerenciar_registros_funcionais']};
 const campos={tipo:'reuniao',data_inicio:'2026-12-10',titulo:'MCI',compartilhar_agenda:true,frequencia:'semanal',repetir_ate:'2026-12-24'};
 assert.equal(preparar(campos,d).frequencia,'semanal');
 assert.equal(preparar({...campos,tipo:'feedback'},d).compartilhar_agenda,false);
 assert.throws(()=>preparar({...campos,tipo:'atestado'},d),/não autorizada/);
 assert.throws(()=>preparar({...campos,repetir_ate:'2026-12-09'},d),/frequência/);
 assert.throws(()=>preparar({...campos,observacao:'privada'},{...d,acoes:['gerenciar_eventos']}),/privada/);
 const validar=vm.runInContext('portalValidarRegistrosReais',ctx);
 const p={id:'p',loja:'9'},r={id:'r',tipo:'reuniao',data_inicio:'2026-12-10',data_fim:null,compartilhar_agenda:true,frequencia:'semanal',criado_em:'2026-12-10T12:00:00Z',observacao:null};
 const resposta={pessoa:'p',loja:'9',hoje:'2026-12-10',inicio_vinculo:'2026-12-10',vigente:true,acoes:['consultar_agenda'],registros:[r]};
 assert.equal(validar(resposta,p),resposta);
 assert.throws(()=>validar({...resposta,registros:[{...r,observacao:'privada'}]},p),/inválida/);
 assert.throws(()=>validar({...resposta,registros:[{...r,tipo:'atestado'}]},p),/inválida/);
});


test('agenda real valida período, loja e projeção sem campos privados',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const periodo=vm.runInContext('portalPeriodoAgendaReal',ctx);
 const filtrar=vm.runInContext('portalValidarFiltroAgenda',ctx);
 const validar=vm.runInContext('portalValidarAgendaReal',ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(periodo(new Date('2026-12-10T01:00:00Z')))),{inicio:'2026-12-09',fim:'2027-01-07'});
 const c={lojas:[{id:'9',rotulo:'Loja 9'}]},f=filtrar({inicio:'2026-12-10',fim:'2026-12-31',loja:'9',categoria:'todos'},c);
 assert.throws(()=>filtrar({inicio:'2026-12-10',fim:'2028-01-01',loja:'9',categoria:'todos'},c),/Confira/);
 assert.throws(()=>filtrar({inicio:'2026-12-10',fim:'2026-12-31',loja:'5',categoria:'todos'},c),/Confira/);
 const i={registro:'r',nome:'Exemplo',loja:'9',categoria:'evento',tipo:'reuniao',titulo:'MCI',inicio:'2026-12-10',fim:'2026-12-10',hora_inicio:'08:00',hora_fim:'09:00',frequencia:'semanal',repetir_ate:null,pode_editar:false,revisao:null};
 const d={inicio:f.p_inicio,fim:f.p_fim,hoje:f.p_inicio,lojas:c.lojas,itens:[i]};
 assert.equal(validar(d,f,c),d);
 assert.throws(()=>validar({...d,itens:[{...i,observacao:'privada'}]},f,c),/inválida/);
 assert.throws(()=>validar({...d,itens:[{...i,loja:'5'}]},f,c),/inválida/);
 assert.throws(()=>validar({...d,itens:[{...i,tipo:'feedback'}]},f,c),/inválida/);
});


test('agenda diferencia escopo de edição e cancelamento sem enviar detalhes privados',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const preparar=vm.runInContext('portalPrepararAlteracaoAgenda',ctx);
 const i={registro:'r',revisao:'a',inicio:'2026-12-10',fim:'2026-12-10',categoria:'evento',pode_editar:true,frequencia:'semanal'};
 const campos={acao:'editar',escopo:'ocorrencia',titulo:' MCI ',hora_inicio:'10:00',hora_fim:'11:00'};
 assert.equal(preparar(i,campos).p_titulo,'MCI');
 assert.equal(preparar(i,{...campos,acao:'cancelar',escopo:'serie'}).p_titulo,null);
 assert.equal(preparar(i,{...campos,acao:'cancelar',escopo:'serie'}).p_hora_inicio,null);
 assert.throws(()=>preparar({...i,frequencia:'unica'},{...campos,escopo:'serie'}),/não autorizada/);
 assert.throws(()=>preparar({...i,pode_editar:false},campos),/não autorizada/);
 assert.throws(()=>preparar(i,{...campos,hora_fim:'09:00'}),/horários/);
});


test('cargos inativos só aparecem como manutenção do cargo atual',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/cargos-funcionais.js',import.meta.url),'utf8'),ctx);
 const selecionar=vm.runInContext('portalCargosSelecionaveis',ctx);
 const cargos=[{nome:'A',ativo:true},{nome:'B',ativo:false},{nome:'C',ativo:false}];
 assert.deepEqual(Array.from(selecionar(cargos),c=>c.nome),['A']);
 assert.deepEqual(Array.from(selecionar(cargos,'B'),c=>c.nome),['A','B']);
 assert.deepEqual(Array.from(selecionar(cargos,'A'),c=>c.nome),['A']);
});

test('prévia da agenda respeita autorização, limita ocorrências e ignora resposta de sessão encerrada', async () => {
  const elemento = () => ({
    hidden:true, children:[], textContent:'', dataset:{},
    replaceChildren(){this.children=[];},
    append(...els){this.children.push(...els);},
    setAttribute(nome, valor){this[nome]=String(valor);},
    addEventListener(){}
  });
  const els=Object.fromEntries(['homeAgendaPrevia','homeAgendaLista','homeAgendaMsg','homeAgendaAbrir'].map(id=>[id,elemento()]));
  class DataFixa extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-13T12:00:00Z'])); }
  }
  const ctx=vm.createContext({Date:DataFixa,document:{getElementById:id=>els[id],createElement:elemento}});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
  const criar=vm.runInContext('portalCriarPreviaAgenda',ctx);
  let autorizado=false, token='sessao', chamadas=0, resolver;
  const contexto={perfil:'atendimento',acoes:['consultar_agenda'],lojas:[{id:'9',rotulo:'Loja 9'}]};
  let filtro;
  const previa=criar({sessao:()=>token,contexto:()=>contexto,podeAcessar:()=>autorizado,abrir(){},
    post:(_path,f)=>{chamadas++;filtro=f;return new Promise(r=>resolver=r);}});
  await previa.sync();
  assert.equal(chamadas,0);
  autorizado=true;
  await previa.sync({adiar:true});
  assert.equal(chamadas,0);
  const consulta=previa.sync();
  await previa.sync();
  assert.equal(chamadas,1);
  const item={registro:'r',nome:'Exemplo',loja:'9',categoria:'evento',tipo:'reuniao',titulo:'MCI',
    inicio:filtro.p_inicio,fim:filtro.p_inicio,hora_inicio:'08:00',hora_fim:'09:00',
    frequencia:'semanal',repetir_ate:null,pode_editar:false,revisao:null};
  const resposta={inicio:filtro.p_inicio,fim:filtro.p_fim,hoje:filtro.p_inicio,lojas:contexto.lojas,
    itens:Array.from({length:7},(_,i)=>i===0
      ? {...item,registro:'google:teste',titulo:'Compromisso · Google Agenda',tipo:'compromisso',pessoa_externa:'p1',frequencia:'unica'}
      : {...item,registro:String(i)})};
  resolver({data:resposta});
  await consulta;
  assert.equal(els.homeAgendaLista.children.length,5);
  assert.ok(els.homeAgendaLista.children.every(el=>el.dataset.corRegistro==='evento'));
  const [dataEvento, detalhe] = els.homeAgendaLista.children[0].children;
  assert.equal(dataEvento.className,'home-agenda-data');
  assert.equal(dataEvento.children[0].textContent,'13');
  assert.equal(dataEvento.children[1].textContent,'DEZ');
  assert.equal(dataEvento['aria-label'],'13/12/2026');
  assert.equal(detalhe.children[0].textContent,'Compromisso');
  assert.equal(detalhe.children[1].textContent,'08:00 às 09:00');
  assert.equal(detalhe.children[2].textContent,'Exemplo · Loja 9');
  assert.equal(detalhe.children[3].textContent,'Google Agenda');
  assert.equal(els.homeAgendaLista.children[1].children[1].children.length,3);
  await previa.sync({adiar:true});
  assert.equal(chamadas,1);
  assert.equal(els.homeAgendaLista.children.length,5);
  contexto.lojas=[{id:'8',rotulo:'Loja 8'}];
  await previa.sync({adiar:true});
  assert.equal(chamadas,1);
  assert.equal(els.homeAgendaLista.children.length,0);
  previa.limpar();
  const atrasada=previa.sync();
  autorizado=false;token='';await previa.sync();
  resolver({data:resposta});await atrasada;
  assert.equal(els.homeAgendaLista.children.length,0);
  assert.equal(els.homeAgendaPrevia.hidden,true);
});


test('contagem de cargos preserva pessoas inativas e não duplica atuações',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/cargos-funcionais.js',import.meta.url),'utf8'),ctx);
 const contar=vm.runInContext('portalContarVinculosCargo',ctx);
 const cargo={id:'a',nome:'Motorista'};
 assert.equal(contar([{entregador_id:'1',cargo_id:'a',situacao:'Inativo'},{entregador_id:'1',cargo_id:'a'},{entregador_id:'2',cargo:'Motorista'},{entregador_id:'3',cargo_id:'b',cargo:'Motorista'},{cargo:'Motorista'}],cargo),2);
 assert.equal(contar([],cargo),0);
});

test('calendário mensal cobre meses curtos, virada do ano e ocorrências de vários dias',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const mes=vm.runInContext('portalMesAgenda',ctx), dia=vm.runInContext('portalOcorrenciasDia',ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(mes('2026-12-10',1))),{inicio:'2027-01-01',fim:'2027-01-31'});
 assert.equal(mes('2028-02-10').fim,'2028-02-29');
 assert.equal(dia([{inicio:'2026-12-01',fim:'2026-12-12'},{inicio:'2026-12-11',fim:'2026-12-11'}],'2026-12-10').length,1);
});
test('categorias de registro preservam permissões de cada tipo',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8'),ctx);
 const tipos=vm.runInContext('portalTiposRegistroAutorizados',ctx);
 assert.equal(tipos(['gerenciar_eventos']).length,6);
 assert.deepEqual(Array.from(tipos(['registrar_atestados']),t=>t[0]),['atestado']);
 assert.equal(tipos([]).length,0);
});

test('prévia diária considera eventos de vários dias e mantém limites de período',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const dia=vm.runInContext('portalOcorrenciasDia',ctx);
 const itens=[{inicio:'2026-12-08',fim:'2026-12-12'},{inicio:'2026-12-11',fim:'2026-12-11'}];
 assert.equal(dia(itens,'2026-12-10').length,1);
 assert.equal(dia(itens,'2026-12-11').length,2);
 assert.equal(dia(itens,'2026-12-13').length,0);
});

test('edição de registro exige revisão e permissões de leitura e escrita da categoria',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/registros-colaboradores.js',import.meta.url),'utf8'),ctx);
 const pode=vm.runInContext('portalPodeAlterarRegistroReal',ctx);
 const r={tipo:'atestado',compartilhar_agenda:false,pode_alterar:true,revisao:'12345678-1234-1234-1234-123456789012'};
 const d={acoes:['consultar_atestados','registrar_atestados']};
 assert.equal(pode(r,d),true);
 assert.equal(pode(r,{acoes:['consultar_atestados']}),false);
 assert.equal(pode({...r,pode_alterar:false},d),false);
 assert.equal(pode({...r,revisao:null},d),false);
});

test('atalho de novo evento não troca módulo e equipe utiliza projeção real',()=>{
 const js=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 const inicio=js.indexOf('function abrirNovoEventoRapido()');const fim=js.indexOf("function ",inicio+12);const bloco=js.slice(inicio, fim<0?inicio+500:fim);
 assert.match(bloco,/gestaoEquipeColaboradores\.abrirNovoEvento\(\)/);assert.doesNotMatch(bloco,/setModule\('colaboradores'\)/);
});

test('cópia de jornada exclui origem e respeita o grupo de destino',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/jornadas-colaboradores.js',import.meta.url),'utf8'),ctx);
 const destinos=vm.runInContext('portalDestinosCopiaJornada',ctx);
 assert.deepEqual(Array.from(destinos(1,'uteis',[])),[2,3,4,5]);
 assert.deepEqual(Array.from(destinos(3,'marcados',[1,3,6])),[1,6]);
 assert.deepEqual(Array.from(destinos(7,'todos',[])),[1,2,3,4,5,6]);
 assert.deepEqual(Array.from(destinos(2,'2',[])),[]);
});
test('ficha integrada preserva o contêiner e não abre diálogos filhos para consulta',()=>{
 const js=readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8');
 assert.match(js,/jornadas\.abrir\(\s*fichaPessoa,\s*\$\('colFichaJornada'\),\s*ficha\s*\)/);
 assert.match(js,/registros\.abrir\(\s*fichaPessoa,\s*categoria,\s*false,\s*\$\('colFichaRegistros'\),\s*ficha\s*\)/);
 assert.doesNotMatch(js,/fecharFicha\(\);\s*(?:jornadas|registros)\.abrir/);
});

test('seletor de estorno preserva contexto ao abrir formulário filho',()=>{
 const js=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 const s=js.slice(js.indexOf('function voltarEstornoDev6()'),js.indexOf("$('estForm').addEventListener('submit'"));
 assert.match(s,/clearEstSession\(\)/);assert.doesNotMatch(s,/abrirSeletorEstDev6\(\)/);
 const p=js.slice(js.indexOf('async function consultaEstDev6()'),js.indexOf("$('escolherEstFecharDev6').onclick"));
 assert.match(p,/askEst\(r, true\)/);assert.doesNotMatch(p,/escolherEstDev6'\)\.close\(\)/);
});

test('resumo distingue jornada vigente de programada e de vínculo encerrado',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
 const vigente=vm.runInContext('portalJornadaVigenteResumo',ctx),tempo=vm.runInContext('portalTempoVinculoResumo',ctx);
 const p={situacao:'Ativo',inicio:'2026-01-10',fim:null};
 const d={hoje:'2026-12-10',versoes:[{ciclo_atual:true,inicio:'2027-01-01',fim:null},{ciclo_atual:true,inicio:'2026-01-10',fim:'2026-12-31'},{ciclo_atual:false,inicio:'2026-12-01',fim:null}]};
 assert.equal(vigente(p,d).inicio,'2026-01-10');
 assert.equal(vigente({...p,fim:'2026-12-10'},d),null);
 assert.equal(tempo(p,d.hoje),'11 meses');
 assert.equal(tempo({...p,inicio:'2026-12-09'},d.hoje),'1 dia');
});
test('resumo relaciona compromissos por ID autorizado e ciclo atual, não por nome',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
 const selecionar=vm.runInContext('portalCompromissosResumo',ctx);
 const regs=[{id:'a',ciclo_atual:true,compartilhar_agenda:true},{id:'b',ciclo_atual:false,compartilhar_agenda:true},{id:'c',ciclo_atual:true,compartilhar_agenda:false}];
 const base={categoria:'evento',loja:'9',inicio:'2026-12-10',hora_inicio:'09:00'};
 const itens=[{...base,registro:'a'},{...base,registro:'b'},{...base,registro:'c'},{...base,registro:'d'},{...base,registro:'a',loja:'8'}];
 assert.deepEqual(Array.from(selecionar({loja:'9'},regs,itens),i=>i.registro),['a']);
});
test('resumo de descansos ignora datas passadas e ciclos anteriores',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
 const descanso=vm.runInContext('portalDescansoResumo',ctx);
 const regs=[{tipo:'ferias',ciclo_atual:true,data_inicio:'2026-12-01',data_fim:'2026-12-09'},{tipo:'ferias',ciclo_atual:false,data_inicio:'2026-12-10'},{tipo:'ferias',ciclo_atual:true,data_inicio:'2026-12-12'}];
 assert.equal(descanso(regs,'ferias','2026-12-10').data_inicio,'2026-12-12');
});

test('agenda da equipe permanece na aba e reaproveita editor autorizado',()=>{
 const js=readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8');
 const a=readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8');
 const inicio=js.indexOf('function selecionarAba(k, retomar = null)');
 assert.ok(inicio>=0);
 const bloco=js.slice(inicio,js.indexOf('function render()',inicio));
 assert.doesNotMatch(bloco,/abrirAgenda\?\./);
 assert.match(bloco,/consultarAgendaLista\(\)/);
 assert.match(js,/portalTabelaAgendaReal\(/);
 assert.match(a,/origemExterna\s*\?\s*origemExterna\.valida\(\)/);
 assert.match(a,/origem\.atualizar\(falha\)/);
});

test('seletor de entregadores pesquisa nome e chapa, ordena e preserva seleção',()=>{
 const inicio=source.indexOf('function portalOpcoesHistoricoEntregas('),fim=source.indexOf('\nfunction podeAbrirHistDev2()',inicio);
 const ctx=vm.createContext({portalNormalizarBusca:v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()});
 vm.runInContext(source.slice(inicio,fim),ctx);
 const opcoes=vm.runInContext('portalOpcoesHistoricoEntregas',ctx);
 const pessoas=new Map([['b','João Silva · 002'],['a','Álvaro Souza · 001']]);
 assert.deepEqual(Array.from(opcoes(pessoas,'alvaro',''),x=>x[0]),['a']);
 assert.deepEqual(Array.from(opcoes(pessoas,'002',''),x=>x[0]),['b']);
 assert.deepEqual(Array.from(opcoes(pessoas,'João Silva · 002','b'),x=>x[0]),['a','b']);
 assert.equal(opcoes(pessoas,'inexistente','').length,0);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.doesNotMatch(html,/list="entPessoasDev2"/);
 assert.match(html,/<[a-z][\w-]*\b(?=[^>]*\bid\s*=\s*["']entPessoasDev2["'])(?=[^>]*\brole\s*=\s*["']listbox["'])[^>]*>/i);
});
test('prévia móvel consulta somente a aba visível e desktop preserva os dois blocos',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const planejar=vm.runInContext('portalDemandasPreviaHome',ctx);
 const valores=(...args)=>JSON.parse(JSON.stringify(planejar(...args)));
 assert.deepEqual(valores(true,true,true,'agenda'),{agenda:true,solicitacoes:false});
 assert.deepEqual(valores(true,true,true,'solicitacoes'),{agenda:false,solicitacoes:true});
 assert.deepEqual(valores(true,true,false,'agenda'),{agenda:true,solicitacoes:true});
 assert.deepEqual(valores(false,true,true,'solicitacoes'),{agenda:false,solicitacoes:true});
 assert.deepEqual(valores(false,false,false,'agenda'),{agenda:false,solicitacoes:false});
});


test('prévia de solicitações adiada invalida resposta de escopo anterior',async()=>{
 const el=()=>({hidden:true,children:[],dataset:{},textContent:'',replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);},addEventListener(){}});
 const els=Object.fromEntries(['homeSolicitacoesBloco','homeSolicitacoesLista','homeSolicitacoesMsg','homeSolicitacoesAbrir'].map(id=>[id,el()]));
 const ctx=vm.createContext({document:{getElementById:id=>els[id],createElement:el},portalValidarHistoricoSolicitacoes(){}});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const criar=vm.runInContext('portalCriarPreviaSolicitacoes',ctx);
 const c={perfil:'atendimento',acoes:['consultar'],lojas:[{id:'9'}]};let token='sessao',autorizado=true,chamadas=0,pendentes=[];
 const previa=criar({sessao:()=>token,contexto:()=>c,podeAcessar:()=>autorizado,abrir(){},post(){chamadas++;return new Promise(r=>pendentes.push(r));}});
 await previa.sync({adiar:true});assert.equal(chamadas,0);
 const consulta=previa.sync();assert.equal(chamadas,2);
 await previa.sync();assert.equal(chamadas,2);
 c.lojas=[{id:'8'}];await previa.sync({adiar:true});assert.equal(chamadas,2);
 for(const r of pendentes.splice(0))r({data:{registros:[{status:'Em andamento',protocolo:'DEV-FICTICIO'}]}});
 await consulta;assert.equal(els.homeSolicitacoesLista.children.length,0);
 const segunda=previa.sync();assert.equal(chamadas,4);
 autorizado=false;token='';await previa.sync({adiar:true});
 for(const r of pendentes.splice(0))r({data:{registros:[]}});await segunda;
 assert.equal(els.homeSolicitacoesBloco.hidden,true);assert.equal(els.homeSolicitacoesLista.children.length,0);
});


test('rota é consultada em lote e não modifica filtros ou status principal',()=>{
 const trecho=source.slice(source.indexOf('async function page('),source.indexOf('async function registrarMotoristaRota('));
 assert.match(trecho,/bigmais_exp_motorista_rota_lista_v1/);
 assert.match(trecho,/r\.motorista_em_rota = rotas\[r\.protocolo\]/);
 assert.match(trecho,/portalAplicarFiltrosSolicitacoes/);
});

test('acesso ao coletor fica em Produção e não na home',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const producao=html.slice(html.indexOf('id="painelProducao"'),html.indexOf('id="painelColetorDev"'));
  assert.match(producao,/id="producaoColetorAcesso"/);
  assert.match(html,/src="coletor\/acesso-qr\.svg(?:\?v=\d+)?"/);
  assert.match(html,/href="\.\/coletor\/index\.html" target="_blank" rel="noopener noreferrer"/);
  const home=source.slice(source.indexOf('function renderHome54()'),source.indexOf("$('tabHome54').addEventListener",source.indexOf('function renderHome54()')));
  assert.doesNotMatch(home,/Minhas separações por produto|coletor\/index\.html/);
  assert.match(source,/if \(!token \|\| busy \|\| \$\('painelProducao'\)\.hidden \|\| !producaoAbasPermitidas\(\)\.length\) return;/);
});

test('pacote público inclui QR Code do coletor e verifica imagens locais',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/publicar-desenvolvimento-v5.yml',import.meta.url),'utf8');
 const qr=readFileSync(new URL('../coletor/acesso-qr.svg',import.meta.url),'utf8');
 assert.match(workflow,/^\s+coletor\/acesso-qr\.svg$/m);
 assert.match(workflow,/test -s _site\/coletor\/acesso-qr\.svg/);
 assert.match(qr,/<svg\b/);
 assert.match(qr,/https:\/\/paixa-o\.github\.io\/portal-bigmaisemcasa-desenvolvimento\/coletor\/index\.html/);
});

for (const integrado of [false,true]) test('jornada 42h: '+(integrado?'integrada':'independente'),()=>{
  const ids=new Map();const el=id=>{if(!ids.has(id))ids.set(id,{value:'',textContent:'',innerHTML:'',className:'',style:{},classList:{add(){},remove(){}}});return ids.get(id);};
  const root={querySelector:s=>el(s.slice(1)),querySelectorAll:()=>[]};
  const ctx=vm.createContext({document:{getElementById:id=>id==='painelHorasIntegrado'?root:el(id),querySelectorAll:()=>[],readyState:'loading',addEventListener(){}},window:{}});
  vm.runInContext(readFileSync(new URL(integrado?'../horas/integrado.js':'../horas/horas.js',import.meta.url),'utf8'),ctx);
  const run=()=>vm.runInContext(integrado?'window.bigmaisHorasIntegrado.abrir()':'calcularHoras()',ctx);
  el('hora-entrada').value='07:00';el('hora-saida-almoco').value='11:30';el('hora-volta-almoco').value='13:00';
  run();assert.equal(el('kpi-saida-normal').textContent,'16:54');assert.equal(el('kpi-saida-maxima').textContent,'18:30');assert.equal(el('kpi-almoco').textContent,'01h30');
  assert.match(el('corpo-tabela-faixas-horas').innerHTML,/10h00/);assert.match(el('corpo-tabela-faixas-horas').innerHTML,/\+01h36/);
  el('hora-saida-real').value='18:30';run();assert.equal(el('kpi-saldo-extra').textContent,'+01h36');assert.match(el('kpi-saldo-status').textContent,/Válida/);
  el('hora-saida-real').value='18:31';run();assert.equal(el('kpi-saldo-extra').textContent,'+01h37');assert.match(el('kpi-saldo-status').textContent,/Excedeu 00h01/);
  el('hora-volta-almoco').value='12:30';run();assert.match(el('kpi-almoco-status').textContent,/Abaixo do padrão/);
  if(integrado){vm.runInContext('window.bigmaisHorasIntegrado.reset()',ctx);assert.equal(el('hora-volta-almoco').value,'13:00');}
});

test('feriados legais nacionais e de Valadares: fixos, móveis, virada do ano e filtro',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
 const feriados=vm.runInContext('portalFeriadosValadares',ctx);
 for(const [ano,paixao,corpus] of [[2026,'04-03','06-04'],[2027,'03-26','05-27'],[2028,'04-14','06-15']]){
  const itens=feriados(ano+'-01-01',ano+'-12-31');
  assert.equal(itens.length,13);assert.equal(new Set(itens.map(i=>i.inicio)).size,13);
  for(const md of ['01-01','01-30',paixao,'04-21','05-01',corpus,'06-13','09-07','10-12','11-02','11-15','11-20','12-25'])assert.ok(itens.some(i=>i.inicio===ano+'-'+md),md);
  assert.ok(itens.every(i=>!i.pode_editar&&i.revisao===null&&i.categoria==='feriado'));
 }
 assert.equal(feriados('2026-12-24','2027-01-02').length,2);
 assert.equal(feriados('2026-02-16','2026-02-18').length,0);
 const contexto={lojas:[{id:'9',rotulo:'Loja 9'}]};
 const f={p_inicio:'2027-01-01',p_fim:'2027-01-31',p_loja:'9',p_categoria:'feriado'};
 const d={inicio:f.p_inicio,fim:f.p_fim,hoje:f.p_inicio,lojas:contexto.lojas,itens:[]};
 const mostrar=vm.runInContext('portalAgendaExibicao',ctx);
 assert.equal(mostrar(d,f,contexto).itens.length,2);
 assert.equal(mostrar(d,{...f,p_categoria:'folga'},contexto).itens.length,0);
 assert.equal(d.itens.length,0);
 assert.throws(()=>mostrar({...d,lojas:[{id:'5',rotulo:'Loja 5'}]},f,contexto),/inválida/);
});

test('calendário destaca exclusivamente o dia atual sem alterar a seleção ou os feriados',()=>{
  const elemento=()=>({
    children:[],textContent:'',atributos:{},classes:new Set(),
    append(...itens){this.children.push(...itens);},
    setAttribute(k,v){this.atributos[k]=v;},
    classList:{add(){}}
  });
  const botao=()=>{
    const b=elemento();
    b.classList.add=(k)=>b.classes.add(k);
    return b;
  };
  const ctx=vm.createContext({document:{createElement:elemento}});
  vm.runInContext(readFileSync(new URL('../global/js/administracao/agenda-real.js',import.meta.url),'utf8'),ctx);
  const cabecalho=vm.runInContext('portalCabecalhoDiaAgenda',ctx);
  const hoje=botao(),outro=botao();
  hoje.classList.add('agenda-dia-feriado');
  hoje.setAttribute('aria-pressed','false');
  cabecalho(hoje,'2026-12-25','2026-12-25');
  cabecalho(outro,'2026-12-26','2026-12-25');
  assert.ok(hoje.classes.has('agenda-dia-hoje'));
  assert.ok(hoje.classes.has('agenda-dia-feriado'));
  assert.equal(hoje.atributos['aria-current'],'date');
  assert.equal(hoje.atributos['aria-pressed'],'false');
  assert.equal(hoje.children[0].textContent,'25');
  assert.equal(hoje.children[0].children[0].textContent,'Hoje');
  assert.equal(outro.children[0].textContent,'26');
  assert.equal(outro.children[0].children.length,0);
  assert.ok(!outro.classes.has('agenda-dia-hoje'));
  assert.equal(outro.atributos['aria-current'],undefined);
});


test('classificação efetiva distingue acesso desativado, individual, operacional e admin sem perder atuação',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../global/js/administracao/equipe-colaboradores.js',import.meta.url),'utf8'),ctx);
 const fn=vm.runInContext('portalFinalidadesEfetivas',ctx);
 const p={finalidades:['setor','consulta','motorista','separacao']};
 assert.deepEqual(Array.from(fn({...p,tipo_acesso_efetivo:'sem_acesso'})),['setor','motorista','sem_acesso']);
 assert.deepEqual(Array.from(fn({...p,tipo_acesso_efetivo:'individual'})),['setor','motorista','separacao','consulta']);
 assert.deepEqual(Array.from(fn({...p,tipo_acesso_efetivo:'operacional'})),['setor','motorista','separacao','usuario']);
 assert.deepEqual(Array.from(fn({...p,tipo_acesso_efetivo:'admin'})),['setor','motorista','separacao','admin']);
 assert.deepEqual(Array.from(fn(p)),p.finalidades);
});
