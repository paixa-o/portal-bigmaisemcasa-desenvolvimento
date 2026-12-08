import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const carregar = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const utilitarios = carregar('../global/js/utilitarios.js');
const modulo = vm.createContext({});
vm.runInContext(utilitarios + '\n' + carregar('../global/js/administracao/filtros.js'), modulo);

// Referência congelada das cinco funções anteriores à extração (commit eb794c4).
const anterior = vm.createContext({});
vm.runInContext(utilitarios + '\n' + "function filtrarFuncDev87(rows,situacao,funcao,busca){const q=portalNormalizarBusca(busca);return rows.filter(x=>(!situacao||x.situacao===situacao)&&(!funcao||(funcao==='Motorista'&&Number(x.motorista)>0)||(funcao==='Ajudante'&&Number(x.ajudante)>0)||(funcao==='Nenhuma'&&!(Number(x.motorista)>0)&&!(Number(x.ajudante)>0)))&&[x.nome,x.chapa,x.login,x.cargo].some(v=>portalNormalizarBusca(v).includes(q)));}\nfunction legadoIndividualDev6(r){return r.tipo_acesso==='individual'&&func48Rows.some(f=>f.auth_id===r.auth_id&&f.entregador_id);}\nfunction perfilNomeDev7(r){return r.perfil==='admin'?'Administrador':r.modelo_nome?`${r.modelo_nome}${r.acoes_extras?.length?' + '+r.acoes_extras.length+' extra(s)':''}${r.modelo_atualizado?' (atualização disponível)':''}`:'Sem perfil vinculado';}\nfunction acFiltered(){const q=portalNormalizarBusca($('acBusca').value),st=$('acStatusDev').value,loja=$('acLojaDev').value;return (acData?.contas||[]).filter(r=>!legadoIndividualDev6(r)&&(!st||String(r.ativo)===st)&&(!loja||r.perfil==='admin'||[r.loja_id,...r.lojas_adicionais].includes(loja))&&[r.nome,(r.login||portalRotuloLogin(r.email)),perfilNomeDev7(r),func48Rows.find(x=>x.auth_id===r.auth_id)?.nome,func48Rows.find(x=>x.auth_id===r.auth_id)?.chapa,func48Rows.find(x=>x.auth_id===r.auth_id)?.cargo].some(x=>portalNormalizarBusca(x).includes(q)));}\nfunction modelFiltered(){const situacao=$('modeloStatusFiltro').value,busca=portalNormalizarBusca($('modeloBuscaFiltro').value);return (modelData?.modelos||[]).filter(r=>(situacao===''||String(r.ativo)===situacao)&&(!busca||portalNormalizarBusca(r.nome).includes(busca)));}", anterior);

const funcionarios = [
  { auth_id: 'a', entregador_id: 'e1', nome: 'João Ávila', chapa: '001', cargo: 'Separador', situacao: 'Ativo', motorista: '2.50', ajudante: 0 },
  { auth_id: 'b', entregador_id: 'e2', nome: 'Maria', chapa: '002', cargo: 'Ajudante', situacao: 'Inativo', motorista: null, ajudante: '1' },
  { auth_id: 'c', nome: 'Ana', login: 'ana', situacao: 'Ativo', motorista: 0, ajudante: 0 },
  { auth_id: 'd', entregador_id: 'e4', nome: 'José', situacao: 'Ativo', motorista: 1, ajudante: 1 },
];
const contas = [
  { auth_id: 'a', nome: 'João', tipo_acesso: 'individual', ativo: true, perfil: 'atendimento', loja_id: '1', lojas_adicionais: [] },
  { auth_id: 'b', nome: 'Maria', ativo: false, perfil: 'atendimento', loja_id: '2', lojas_adicionais: ['1'], modelo_nome: 'Operação', acoes_extras: ['x'], modelo_atualizado: true },
  { auth_id: 'c', nome: 'Ana', tipo_acesso: 'individual', ativo: true, perfil: 'atendimento', loja_id: '1', lojas_adicionais: [], email: 'ana@example.com' },
  { auth_id: 'root', nome: 'Gestor', ativo: true, perfil: 'admin', lojas_adicionais: [], modelo_nome: 'Ignorado' },
  { auth_id: 'd', nome: 'José', ativo: true, perfil: 'financeiro', loja_id: '3', lojas_adicionais: [], modelo_nome: 'Financeiro', acoes_extras: [] },
];
const modelos = [{ nome: 'Operação', ativo: true }, { nome: 'Financeiro', ativo: false }, { nome: 'Gestão', ativo: true }];
const busca = ['', '   ', 'JOÃO', '002', 'separador', 'ana', 'operacao', 'administrador', 'extra', 'inexistente'];
const estados = ['', 'true', 'false'];
const igual = (novo, antigo) => assert.equal(JSON.stringify(novo), JSON.stringify(antigo));
const call = (ctx, nome, ...args) => vm.runInContext(nome, ctx)(...args);

test('filtros funcionais preservam situação, função e busca', () => {
  for (const s of ['', 'Ativo', 'Inativo']) for (const f of ['', 'Motorista', 'Ajudante', 'Nenhuma', 'inválida']) for (const q of busca) {
    igual(call(modulo, 'portalFiltrarFuncionarios', funcionarios, s, f, q), call(anterior, 'filtrarFuncDev87', funcionarios, s, f, q));
  }
});

test('vínculos individuais e rótulos de perfil preservados', () => {
  anterior.func48Rows = funcionarios;
  for (const r of contas) {
    igual(call(modulo, 'portalContaIndividualLegada', r, funcionarios), call(anterior, 'legadoIndividualDev6', r));
    igual(call(modulo, 'portalNomePerfil', r), call(anterior, 'perfilNomeDev7', r));
  }
});

test('contas preservam filtros e ordem, inclusive conta global e conta legada', () => {
  anterior.func48Rows = funcionarios;
  for (const dados of [contas, [], null]) for (const s of estados) for (const l of ['', '1', '2', '3', 'inexistente']) for (const q of busca) {
    anterior.acData = dados === null ? null : { contas: dados };
    anterior.$ = (id) => ({ value: { acBusca: q, acStatusDev: s, acLojaDev: l }[id] });
    igual(call(modulo, 'portalFiltrarContas', dados || [], funcionarios, q, s, l), call(anterior, 'acFiltered'));
  }
});

test('perfis preservam filtros de situação e pesquisa', () => {
  for (const dados of [modelos, [], null]) for (const s of estados) for (const q of busca) {
    anterior.modelData = dados === null ? null : { modelos: dados };
    anterior.$ = (id) => ({ value: { modeloStatusFiltro: s, modeloBuscaFiltro: q }[id] });
    igual(call(modulo, 'portalFiltrarPerfis', dados || [], s, q), call(anterior, 'modelFiltered'));
  }
});
