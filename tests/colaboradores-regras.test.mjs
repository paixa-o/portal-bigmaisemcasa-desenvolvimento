import test from 'node:test';
import assert from 'node:assert/strict';
import { localizarPessoa, criarColaborador, atualizarFicha, validarRegistro } from '../colaboradores/validacoes.mjs';

const motorista = { id: 1, chapa: 'ABC1', nome: 'Pessoa fictícia', loja: '09',
  funcao: 'Motorista', setor: false, motorista: true, usuario: false, separacao: false, ativo: true };
test('chapa normalizada reutiliza cadastro e conflitos bloqueiam criação', () => {
  assert.equal(localizarPessoa([motorista], ' abc1 '), motorista);
  assert.throws(() => localizarPessoa([motorista, {...motorista, id:2}], 'ABC1'), /duplicada/);
  assert.throws(() => criarColaborador([motorista], motorista), /já cadastrada/);
});
test('colaborador novo não recebe acessos', () => {
  const p = criarColaborador([motorista], {chapa:'ABC2', nome:'Teste', loja:'09', funcao:'Auxiliar'});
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
