import test from 'node:test';
import assert from 'node:assert/strict';
import { lerConstante, validarMetadado, validarRedirecionamento } from './validar-contratos-publicacao.mjs';

test('constantes aceitam aspas e espaçamento sem alterar valor', () => {
  assert.equal(lerConstante("const VERSAO_PORTAL = 'v1';\n", 'VERSAO_PORTAL'), 'v1');
  assert.equal(lerConstante('const AMBIENTE_PORTAL="desenvolvimento";', 'AMBIENTE_PORTAL'), 'desenvolvimento');
  assert.throws(() => lerConstante('const VERSAO_PORTAL = outra;', 'VERSAO_PORTAL'));
  assert.throws(() => lerConstante("const VERSAO_PORTAL = 'v1';\nconst VERSAO_PORTAL = 'v2';", 'VERSAO_PORTAL'));
});

test('metadados aceitam atributos em qualquer ordem e linhas distintas', () => {
  validarMetadado("<meta content='v1'\n name='portal-versao' />", 'portal-versao', 'v1');
  assert.throws(() => validarMetadado('<meta name="portal-versao" content="v2">', 'portal-versao', 'v1'));
  assert.throws(() => validarMetadado('<meta name="portal-versao" content="v1"><meta name="portal-versao" content="v1">', 'portal-versao', 'v1'));
});

test('rota antiga preserva destino e link alternativo', () => {
  validarRedirecionamento("<meta content='0; url=./motorista/index.html?_portal=v1' http-equiv='refresh' /> <a\n href='./motorista/index.html?_portal=v1'>Abrir</a>");
  assert.throws(() => validarRedirecionamento('<meta http-equiv="refresh" content="0; url=https://example.org"><a href="https://example.org">Abrir</a>'));
  assert.throws(() => validarRedirecionamento('<meta http-equiv="refresh" content="0; url=./motorista/index.html"><a href="./outro.html">Abrir</a>'));
});
