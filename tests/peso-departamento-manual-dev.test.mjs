import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const codigo=file('global/js/produtos/gestao-catalogo.js');
const sql=file('supabase/desenvolvimento/catalogo-departamentos-v1-20261220.sql');
const ajuda=file('global/js/ajuda-contextual.js');
const manual=file('docs/MANUAL-DO-USUARIO.md');
const pdf=file('docs/MANUAL-DO-USUARIO.pdf');

test('peso sem vírgula é interpretado como gramas e com vírgula como kg',()=>{
 const m=codigo.match(/const pesoDigitadoKg=texto=>\{[\s\S]*?\n  \};/);
 assert.ok(m,'Função pesoDigitadoKg não localizada');
 const peso=new Function('trim',m[0]+';return pesoDigitadoKg;')(
   v=>String(v??'').trim()
 );
 assert.equal(peso('150'),0.15);
 assert.equal(peso('350'),0.35);
 assert.equal(peso('1000'),1);
 assert.equal(peso('1500'),1.5);
 assert.equal(peso('0,150'),0.15);
 assert.equal(peso('1,500'),1.5);
 assert.equal(peso('0.350'),0.35);
 assert.ok(Number.isNaN(peso('cesta')));
 assert.ok(Number.isNaN(peso('-5')));
 assert.ok(codigo.includes('x[c]=calculado'));
 assert.ok(codigo.includes("input.value=valor===0?'':pt(valor)"));
});
test('cadastro mantém UNIDADE e PESO com seleção e permite criar departamento',()=>{
 assert.ok(codigo.includes('id="prodUnidadeCadastro"'));
 assert.ok(codigo.includes('value="UNIDADE">Unidade'));
 assert.ok(codigo.includes('value="PESO">Kg'));
 assert.ok(codigo.includes('id="prodDepartamentoCadastro"'));
 assert.ok(codigo.includes('id="prodDepartamentoNovoBtn"'));
 assert.ok(codigo.includes("bigmais_exp_catalogo_departamento_criar_v1"));
 assert.ok(codigo.includes("bigmais_exp_catalogo_filtros_v1"));
 assert.ok(codigo.includes("u==='KG'||u==='PESO'"));
 assert.ok(codigo.includes("u==='UN'||u==='UNIDADE'"));
});
test('novo departamento só é gravado em DEV com autorização admin e RLS',()=>{
 assert.match(sql,/CREATE TABLE IF NOT EXISTS bigmais_exp\.catalogo_departamentos_v1/);
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/);
 assert.match(sql,/REVOKE ALL ON bigmais_exp\.catalogo_departamentos_v1 FROM PUBLIC,anon,authenticated/);
 assert.match(sql,/pode_gerenciar_produtos_v1/);
 assert.match(sql,/auth\.uid\(\) IS NULL/);
 assert.match(sql,/ON CONFLICT \(nome\) DO NOTHING/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.bigmais_exp_catalogo_departamento_criar_v1/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.bigmais_exp_catalogo_departamento_criar_v1\(text\) TO authenticated/);
 assert.match(sql,/UNION\s+SELECT nome FROM bigmais_exp\.catalogo_departamentos_v1/);
 assert.match(sql,/jsonb_build_array\('UNIDADE','PESO'\)/);
});
test('ajuda e manuais informam regra de conversão de peso e seleção',()=>{
 assert.ok(ajuda.includes('a vírgula acompanha a digitação'));
 assert.ok(manual.includes('150'));
 assert.ok(manual.includes('Adicionar departamento'));
 assert.ok(manual.includes('UNIDADE'));
 assert.ok(manual.includes('PESO'));
 assert.ok(pdf.includes('0,150'));
 assert.ok(pdf.includes('Departamento'));
 const tag=pdf.match(/startxref\n(\d+)\n%%EOF/);
 assert.ok(tag);assert.equal(pdf.slice(Number(tag[1]),Number(tag[1])+5),'xref\n');
 const pages=(pdf.match(/\/Type \/Page \/Parent/g)||[]).length;
 assert.ok(pages>=15&&pages<=35,'Manual paginado integral, sem páginas excessivas');
});
