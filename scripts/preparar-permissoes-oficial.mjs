// Ensaio parcial: não ativa usuários, não conecta, não publica.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export const contratos=[
  {
    "esquema": "bigmais_exp",
    "nome": "acoes_perfil_base_exp",
    "tipos": "text",
    "hash": "08bb4131066fe45d86d3e141e3242247",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "esquema": "bigmais_exp",
    "nome": "validar_acoes_admin_exp",
    "tipos": "text, text, text[]",
    "hash": "b3613fc0e9175e0873eb235465d0f0f6",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_ativacao50",
    "tipos": "text, text, text, uuid",
    "hash": "4c8f4fce1b36ef762aee7a7058f77205",
    "anon": false,
    "authenticated": false,
    "service": true
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_contexto_acesso",
    "tipos": "",
    "hash": "13f1a07afa8f9e15bfe9e56ffdc69728",
    "anon": false,
    "authenticated": true,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_preparar_funcionario50",
    "tipos": "text, text, text, text[], text, text, text, text, text[], text, text, text, text",
    "hash": "d590bf4051019f26453372821c8c9e06",
    "anon": false,
    "authenticated": true,
    "service": false
  }
];
const alteracoes={
  "acoes_perfil_base_exp": [
    [
      " WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[]",
      " WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] || ARRAY['consultar_separacao_producao','consultar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao','gerenciar_designacoes_producao','conferir_retiradas_producao','importar_pedidos_producao']::text[]\n || ARRAY['cadastrar_colaboradores','consultar_advertencias','consultar_agenda','consultar_atestados','consultar_auditoria_colaboradores','consultar_colaboradores','consultar_ferias_folgas','consultar_jornadas','consultar_registros_funcionais','editar_colaboradores','gerenciar_eventos','gerenciar_ferias_folgas','gerenciar_jornadas','gerenciar_registros_funcionais','inativar_vinculo_colaborador','registrar_advertencias','registrar_atestados','vincular_colaboradores']::text[]"
    ]
  ],
  "validar_acoes_admin_exp": [
    [
      "cardinality(p_acoes) NOT BETWEEN 0 AND 31",
      "cardinality(p_acoes) NOT BETWEEN 0 AND cardinality(v_todas)"
    ],
    [
      "  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja ou dependencias das permissoes invalidas'; END IF;",
      "  OR ('gerenciar_designacoes_producao'=ANY(v_acoes) AND NOT (ARRAY['consultar_separacao_producao','consultar_designacoes_producao']::text[] <@ v_acoes))\n  OR ('conferir_retiradas_producao'=ANY(v_acoes) AND NOT ('consultar_designacoes_producao'=ANY(v_acoes)))\n  OR EXISTS(SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp c WHERE c.codigo=ANY(v_acoes) AND NOT (c.dependencias <@ v_acoes))\n  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja ou dependencias das permissoes invalidas'; END IF;"
    ]
  ],
  "bigmais_exp_contexto_acesso": [
    [
      "WHERE a.auth_id=auth.uid() AND a.ativo;",
      "WHERE a.auth_id=auth.uid() AND a.ativo AND a.tipo_acesso IN ('operacional','admin');"
    ],
    [
      "RETURN jsonb_build_object('nome',",
      "RETURN jsonb_build_object('producao_catalogo','completo-v2','colaboradores_catalogo','unificado-v1','nome',"
    ]
  ],
  "bigmais_exp_ativacao50": [
    [
      "UPDATE bigmais_exp.acessos_auth_exp SET ativo=true WHERE auth_id=v_uid;",
      "UPDATE bigmais_exp.acessos_auth_exp SET ativo=(tipo_acesso IN ('operacional','admin')) WHERE auth_id=v_uid;"
    ]
  ],
  "bigmais_exp_preparar_funcionario50": [
    [
      " IF p_existente IS NOT NULL THEN",
      " IF p_tipo='nenhum' AND p_motorista='' AND p_ajudante='' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Selecione pelo menos uma finalidade: consulta individual, acesso operacional, motorista ou ajudante.'; END IF;\n IF p_existente IS NOT NULL THEN"
    ]
  ]
};
export function adaptar(nome,s){assert.ok(Object.hasOwn(alteracoes,nome));for(const [a,b] of alteracoes[nome]){assert.equal(s.split(a).length,2,'Contrato original divergente: '+nome);s=s.replace(a,()=>b);}return s;}
export function gerar(rows){assert.equal(rows.length,contratos.length);const blocos=contratos.map(c=>{const r=rows.find(x=>x.nome===c.nome&&x.esquema===c.esquema&&x.tipos===c.tipos);assert.ok(r);for(const k of ['hash','anon','authenticated','service'])assert.equal(r[k],c[k]);assert.equal(createHash('md5').update(r.def).digest('hex'),c.hash);const sig=c.esquema+'.'+c.nome+'('+c.tipos+')';return {guard:"IF md5(pg_get_functiondef(to_regprocedure('"+sig+"'))) IS DISTINCT FROM '"+c.hash+"' THEN RAISE EXCEPTION 'Base divergente'; END IF;",sql:[adaptar(c.nome,r.def).trimEnd()+';','REVOKE ALL ON FUNCTION '+sig+' FROM PUBLIC,anon,authenticated,service_role;',...(c.authenticated?['GRANT EXECUTE ON FUNCTION '+sig+' TO authenticated;']:[]),...(c.service?['GRANT EXECUTE ON FUNCTION '+sig+' TO service_role;']:[])]};});return ['-- ENSAIO PARCIAL. NÃO PUBLICAR.','BEGIN;', "DO $guard$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio não confirmado'; END IF;",...blocos.map(x=>x.guard),'END $guard$;',...blocos.flatMap(x=>x.sql),'ROLLBACK;',''].join('\n');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [input,output]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));assert.ok([input,output].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Caminhos privados fora do repositório');writeFileSync(output,gerar(JSON.parse(readFileSync(input,'utf8'))),{flag:'wx',mode:0o600});console.log('Ensaio gerado; sem conexão.');}
