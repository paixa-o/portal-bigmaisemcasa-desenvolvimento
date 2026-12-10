'use strict';

// Dados fictícios descartados ao recarregar.
export const people = [
  {
    id: 1,
    chapa: '10001',
    nome: 'Ana Martins',
    loja: '09',
    funcao: 'Auxiliar de e-commerce',
    setor: true,
    motorista: false,
    usuario: false,
    separacao: false,
    ativo: true,
    entrada: '08:00',
    almoco: '12:00',
    retorno: '13:00',
    saida: '17:00',
  },
  {
    id: 2,
    chapa: '10002',
    nome: 'João Silva',
    loja: '09',
    funcao: 'Motorista',
    setor: true,
    motorista: true,
    usuario: false,
    separacao: false,
    ativo: true,
    entrada: '08:00',
    almoco: '12:00',
    retorno: '13:00',
    saida: '17:00',
  },
  {
    id: 3,
    chapa: '10003',
    nome: 'Carlos Lima',
    loja: '05',
    funcao: 'Repositor',
    setor: false,
    motorista: true,
    usuario: false,
    separacao: false,
    ativo: true,
  },
  {
    id: 4,
    chapa: '10004',
    nome: 'Mariana Souza',
    loja: '05',
    funcao: 'Gerente',
    setor: false,
    motorista: false,
    usuario: true,
    separacao: false,
    ativo: true,
  },
  {
    id: 5,
    chapa: '10005',
    nome: 'Pedro Santos',
    loja: '05',
    funcao: 'Separador',
    setor: true,
    motorista: false,
    usuario: true,
    separacao: true,
    ativo: true,
    entrada: '09:00',
    almoco: '12:00',
    retorno: '13:00',
    saida: '18:00',
  },
];
// Identificadores de CPF deliberadamente fictícios, sem dados de pessoas reais.
for (const p of people) {
  p.cpf = String(p.id).padStart(11, '0');
  p.telefone = '';
  p.lojasAdicionais = [];
  p.consulta = false;
  p.ajudante = false;
  p.tarifaMotorista = p.motorista ? '5.00' : '';
  p.tarifaAjudante = '';
  p.nomeExibicao = p.usuario ? p.nome : '';
  p.login = p.usuario ? 'demo' + p.id : '';
}
export const records = [
  { id: 1, tipo: 'Falta justificada', data: '2026-12-03', obs: 'Exemplo fictício' },
  { id: 2, tipo: 'Férias', data: '2026-12-15', fim: '2026-12-29', obs: 'Programadas' },
  { id: 5, tipo: 'Folga', data: '2026-12-12', obs: 'Programada' },
];
