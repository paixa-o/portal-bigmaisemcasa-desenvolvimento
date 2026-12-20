import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const txt=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const js=txt('global/js/produtos/gestao-catalogo.js');
const sql=txt('supabase/desenvolvimento/produto-editar-excluir-v1-20261220.sql');
const css=txt('global/css/gestao-produtos.css');
const manual=txt('docs/MANUAL-DO-USUARIO.md');
const pdf=txt('docs/MANUAL-DO-USUARIO.pdf');

test('botões de departamento e cadastro compartilham a mesma linha',()=>{
 assert.match(js,/class="prod-cadastro-acoes"><button type="button" class="sec" id="prodDepartamentoNovoBtn">/);
 assert.match(js,/id="prodDepartamentoNovoBtn"[^>]*>[^<]*<\/button><button type="submit">Cadastrar produto<\/button>/);
 assert.match(css,/#painelProdutos #prodNovo \.prod-cadastro-acoes/);
 assert.match(css,/display:flex;align-items:center;gap:10px/);
});

test('aviso explícito de configuração Argox foi removido do conteúdo de cestas',()=>{
 assert.ok(!js.includes('Argox: no diálogo da impressora, selecione'));
 assert.ok(!js.includes('O navegador não define essa opção automaticamente'));
 assert.ok(js.includes('id="prodArgox"'));
});

test('gestão de produtos é exclusiva do administrador e integrada na consulta',()=>{
 assert.ok(js.includes("const podeEditar=()=>podeLer()&&contexto()?.perfil==='admin'"));
 assert.ok(js.includes("...(podeEditar()?['Ações']:[])"));
 assert.ok(js.includes("const editar=el('button','Editar','sec')"));
 assert.ok(js.includes("const excluir=el('button','Excluir','sec prod-perigo-link')"));
 assert.ok(js.includes('id="prodGestaoProduto"'));
 assert.ok(js.includes('id="prodEditarForm"'));
 assert.ok(js.includes('id="prodExcluirArea"'));
 assert.ok(js.includes('bigmais_exp_produto_detalhar_v1'));
 assert.ok(js.includes('bigmais_exp_produto_atualizar_v1'));
 assert.ok(js.includes('bigmais_exp_produto_excluir_v1'));
 assert.ok(!js.includes("window.open('',"));
});
test('SKU fica fixo, exclusão exige digitar SKU exato e dupla confirmação',()=>{
 assert.ok(js.includes('id="prodEditarSku" readonly'));
 assert.ok(js.includes("sku:atual.sku,ean:$('#prodEditarEan').value"));
 assert.ok(js.includes("trim(campo.value)!==atual.sku"));
 assert.ok(js.includes("confirm('EXCLUSÃO DEFINITIVA do SKU '"));
 assert.ok(js.includes('p_original:atual'));
 assert.ok(js.includes('p_sku_confirmacao:trim(campo.value)'));
 assert.ok(js.includes("setTimeout(()=>{if(form.isConnected&&aba==='consulta')carregar();},0)"));
});
test('operações de gestão no Supabase são protegidas por vínculo e concorrência',()=>{
 for(const proc of ['bigmais_exp_produto_detalhar_v1','bigmais_exp_produto_atualizar_v1',
   'bigmais_exp_produto_excluir_v1','produto_vinculos_de_exclusao_v1'])
   assert.ok(sql.includes(proc));
 for(const table of ['bigmais_exp.cestas_composicoes_v1','bigmais_exp.pedidos_itens',
   'bigmais_exp.producao_grupos_produtos_v1','bigmais_exp.pereciveis_acougue',
   'bigmais_exp.producao_acougue_avulsas','bigmais_exp.producao_acougue_sugestoes'])
   assert.ok(sql.includes(table),'Vínculo não protegido: '+table);
 assert.ok(sql.includes('bigmais_exp.pode_gerenciar_produtos_v1()'));
 assert.ok(sql.includes('auth.uid() IS NULL'));
 assert.ok(sql.includes('v_antes<>p_original'));
 assert.ok(sql.includes("btrim(coalesce(p_sku_confirmacao,'')) IS DISTINCT FROM v_row.sku"));
 assert.ok(sql.includes("v_unidade NOT IN ('UNIDADE','PESO')"));
 assert.ok(sql.includes('EAN já utilizado por outro produto'));
 assert.ok(sql.includes('Exclusão bloqueada: o produto possui vínculos'));
 assert.ok(sql.includes('ON DELETE RESTRICT')||sql.includes('FKs ON DELETE RESTRICT'));
});
test('auditoria é restrita, RLS habilitada e rotinas não expostas ao público',()=>{
 assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));
 assert.ok(sql.includes('REVOKE ALL ON bigmais_exp.produtos_gestao_auditoria_v1 FROM PUBLIC, anon, authenticated'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION bigmais_exp.produto_vinculos_de_exclusao_v1'));
 for(const proc of ['bigmais_exp_produto_detalhar_v1(text)',
   'bigmais_exp_produto_atualizar_v1(text,jsonb,jsonb)',
   'bigmais_exp_produto_excluir_v1(text,jsonb,text)']) {
   assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.'+proc));
   assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.'+proc+' TO authenticated'));
 }
 assert.ok(sql.includes("'EDITAR',v_antes"));
 assert.ok(sql.includes("'EXCLUIR',v_antes,NULL"));
});
test('manual Markdown e PDF permanecem sincronizados para gestão',()=>{
 assert.ok(manual.includes('### Editar ou excluir produtos cadastrados'));
 assert.ok(manual.includes('SKU exato'));
 assert.ok(manual.includes('exclusão é **bloqueada**'));
 assert.ok(pdf.includes('Complemento: editar e excluir produtos'));
 assert.match(pdf,/\/Count 18/);
 assert.ok((pdf.match(/\/Type \/Page \/Parent/g)||[]).length===18);
 const marker=pdf.match(/startxref\n(\d+)\n%%EOF/);
 assert.ok(marker);assert.equal(pdf.slice(Number(marker[1]),Number(marker[1])+5),'xref\n');
});
