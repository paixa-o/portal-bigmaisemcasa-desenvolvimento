import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/desenvolvimento/paridade-v734-congelar-designacao-origem-dev.sql',import.meta.url),'utf8');
const inicio=sql.indexOf('CREATE OR REPLACE FUNCTION bigmais_exp.producao_reconciliar_origem_v1()');
const fim=sql.indexOf('REVOKE ALL ON FUNCTION',inicio);
test('DEV usa a função de reconciliação inerte da versão oficial',()=>{
 assert(inicio>=0&&fim>inicio);
 const corpo=sql.slice(inicio,fim);
 assert.match(corpo,/RETURN NEW;/);
 assert.doesNotMatch(corpo,/\b(?:INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/i);
 assert.match(sql,/1d69678f3e553afca83590a17c2ce16f/);
 assert.match(sql,/7a2e308e852e5701f65a14b397fa0c52/);
});
test('migração não altera nem recria registros existentes',()=>{
 assert.doesNotMatch(sql,/\bUPDATE\s+bigmais_exp\.producao_designacao_itens\b/i);
 assert.doesNotMatch(sql,/\bDELETE\s+FROM\s+bigmais_exp\.producao_designacao_itens\b/i);
 assert.doesNotMatch(sql,/\bDROP\s+TRIGGER\b/i);
 assert.match(sql,/REVOKE ALL ON FUNCTION/);
});
