import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const novo = vm.createContext({});
vm.runInContext(readFileSync(new URL('../global/js/administracao/cadastros.js', import.meta.url), 'utf8'), novo);
const antigo = vm.createContext({});
// Referência congelada do controlador anterior (d6df59a).
vm.runInContext("function conflitoFuncionarioDev810(){\n const ctx=conta46Ctx;if(!ctx?.importado||ctx.existente||ctx.row)return null;\n const cpf=$('conta50Cpf').value.replace(/\\D/g,''),chapa=$('conta48Chapa').value.trim().toUpperCase();\n const rows=func48Rows.filter(x=>x.entregador_id);\n const cp=cpf.length===11?rows.filter(x=>String(x.cpf||'').replace(/\\D/g,'')===cpf):[];\n const ch=chapa?rows.filter(x=>String(x.chapa||'').trim().toUpperCase()===chapa):[];\n if(cp.length===1&&ch.every(x=>x.entregador_id===cp[0].entregador_id))return {row:cp[0],cpfConfirmado:true};\n if(cp.length||ch.length)return {row:null,cpfConfirmado:false};\n return null;\n}\nfunction podeReconhecerDev17(c,ctx=conta46Ctx){\n const a=c?.row;return !!(ctx?.importado?.conta_existente&&c?.cpfConfirmado&&a?.auth_id&&a.chapa&&String(a.chapa).trim().toUpperCase()===$('conta48Chapa').value.trim().toUpperCase());\n}\nfunction nomeExibicao608(){const n=$('conta46Nome').value.trim().split(/\\s+/).filter(Boolean);return n.length>1?n[0]+' '+n[n.length-1]:n[0]||'';}\nfunction centralLojasTexto(r){if(!r)return 'Sem acesso operacional vinculado.';if(r.perfil==='admin')return 'Acesso global de administrador (todas as lojas).';const ids=[...new Set([r.loja_id,...r.lojas_adicionais].filter(Boolean))],total=acData?.lojas.length||0;const nomes=ids.map(id=>acData?.lojas.find(l=>l.id===id)?.rotulo||'Loja indisponível');return `${r.ativo?'Lojas autorizadas':'Lojas configuradas (conta inativa)'}: ${ids.length} de ${total}${nomes.length?' — '+nomes.join(' · '):''}.`;}\nfunction cadValidate(rows,t){if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||typeof r.nome!=='string'||!/^[a-f0-9]{32}$/.test(r.revisao||'')||(t==='lojas'?typeof r.numero!=='string':(r.chapa!==null&&typeof r.chapa!=='string')))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Resposta de cadastros inválida. Confira o SQL 36.');return rows;}", antigo);
const call = (ctx, nome, ...args) => vm.runInContext(nome, ctx)(...args);
const igual = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const funcionarios = [
  { entregador_id: 'e1', cpf: '123.456.789-01', chapa: ' A01 ', auth_id: 'u1' },
  { entregador_id: 'e2', cpf: '22233344455', chapa: 'B02' },
  { entregador_id: 'e3', cpf: '99988877766', chapa: 'C03', auth_id: 'u3' },
  { cpf: '12345678901', chapa: 'A01', auth_id: 'sem-vinculo' },
];
const cpfs = ['', '12345678901', '123.456.789-01', '22233344455', '99988877766', '123', '00000000000'];
const chapas = ['', 'a01', ' A01 ', 'b02', 'C03', 'D04'];
const ctx = { importado: { conta_existente: true } };

test('conflito cadastral preserva CPF único, chapa divergente e duplicidades', () => {
  antigo.conta46Ctx = ctx;
  for (const rows of [funcionarios, [], [...funcionarios, { entregador_id: 'duplicado', cpf: '12345678901', chapa: 'A01' }]]) {
    antigo.func48Rows = rows;
    for (const cpf of cpfs) for (const chapa of chapas) {
      antigo.$ = (id) => ({ value: id === 'conta50Cpf' ? cpf : chapa });
      igual(call(novo, 'portalConflitoFuncionario', rows, cpf, chapa), call(antigo, 'conflitoFuncionarioDev810'));
    }
  }
});

test('reconhecimento exige conta importada, CPF confirmado e chapa correspondente', () => {
  for (const c of [null, { row: null }, ...funcionarios.flatMap(row => [true, false].map(cpfConfirmado => ({ row, cpfConfirmado })))]) {
    for (const context of [null, {}, { importado: {} }, ctx]) for (const chapa of chapas) {
      antigo.$ = () => ({ value: chapa });
      igual(call(novo, 'portalPodeReconhecerFuncionario', c, context, chapa), call(antigo, 'podeReconhecerDev17', c, context));
    }
  }
});

test('nome de exibição mantém primeiro e último nome', () => {
  for (const nome of ['', '  ', 'Ana', ' João  da Silva ', 'Maria de Fátima', 'Érica']) {
    antigo.$ = () => ({ value: nome });
    igual(call(novo, 'portalNomeExibicaoFuncionario', nome), call(antigo, 'nomeExibicao608'));
  }
});

test('resumo de lojas mantém acesso global, lojas indisponíveis e contas inativas', () => {
  for (const dados of [null, { lojas: [] }, { lojas: [{ id: '1', rotulo: 'Loja 1' }, { id: '2', rotulo: 'Loja 2' }] }]) {
    antigo.acData = dados;
    for (const r of [null, { perfil: 'admin' }, ...[true, false].flatMap(ativo => [
      { ativo, loja_id: '1', lojas_adicionais: ['1', '2', '3'] },
      { ativo, loja_id: null, lojas_adicionais: [] }
    ])]) {
      igual(call(novo, 'portalResumoLojasFuncionario', r, dados), call(antigo, 'centralLojasTexto', r));
    }
  }
});

test('validação de cadastros conserva dados, erros e regras de formato', () => {
  const loja = { id: '1', nome: 'Loja', numero: '1', revisao: 'a'.repeat(32) };
  const func = { id: '2', nome: 'Ana', chapa: null, revisao: 'b'.repeat(32) };
  const resultado = (f) => { try { return { ok: true, valor: f() }; } catch (e) { return { ok: false, erro: e.message }; } };
  for (const rows of [null, {}, [], [null], [loja], [func], [loja, loja], [{ ...loja, numero: 1 }], [{ ...func, chapa: 1 }], [{ ...func, revisao: 'x' }]]) for (const tipo of ['lojas', 'entregadores']) {
    igual(resultado(() => call(novo, 'portalValidarCadastros', rows, tipo)), resultado(() => call(antigo, 'cadValidate', rows, tipo)));
  }
});


test('preenchimento inicial da chapa no cadastro mantém as chapas existentes fixas',()=>{
 const p=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 assert.ok(p.includes("(k === 'chapa' && String(row.chapa ?? '').trim())"));
 assert.ok(p.includes("!!a.entregador_id && !!String(a.chapa ?? '').trim()"));
 assert.ok(p.includes("cadFieldCanEdit(cadTipo, k)"));
});
