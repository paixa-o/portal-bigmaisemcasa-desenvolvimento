# Preparação integrada de compilação — 11/12/2026

Execução 48743900510 aprovada (346 testes gerais, seis de geradores, identidade, permissões e escopo sintéticos). O levantamento oficial de modelos retornou 6, dos quais 2 efetivamente vinculados e 2 sem vínculo efetivo que coincidem com nomes de cargos. Preservamos a proteção de exclusão oficial até conferência desses casos. Os três grants divergentes também permanecem oficiais: admin_salvar_modelo, autorizar_reset46, editar_dev_trc. Isso é decisão conservadora para ensaio, não aprovação final; pode impedir fluxos novos e exige homologação. As 18 diferenças comuns ficam mapeadas em 14 transformações e 4 preservações.

## Compilação privada conjunta

O novo compositor reúne os 113 itens do delta: 95 novas funções em revisão, 14 reconciliadas e 4 preservadas, mais DDL aditivo, três restrições comuns, uma view com security_invoker e oito gatilhos novos. Usa definições completas dos catálogos privados, não exporta corpos para GitHub. Exige hash e grants dos arquivos e hashes das 120 funções-base no banco, ausência das novas assinaturas, banco local chamado bigmais_ensaio e confirmação de ensaio. Mantém modo de produção desabilitado e retira EXECUTE dos três papéis API em TODAS as funções novas; não é candidato ativável. Compila inicialmente com check_function_bodies=off para registrar assinaturas e resolver referências circulares, depois recria com check_function_bodies=on; isso detecta parte das dependências e sintaxe, não valida toda a execução PL/pgSQL, grants ou segurança de cada RPC. Não instala permissões de produção e termina em ROLLBACK. Não serve para executar no Supabase ativo.

A view é obtida em JSON privado com a consulta:
```sql
BEGIN READ ONLY;
SELECT pg_get_viewdef(c.oid,true) AS def,md5(pg_get_viewdef(c.oid,true)) AS hash,c.reloptions
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='bigmais_exp' AND c.relname='producao_identidades_separacao_v1';
ROLLBACK;
```
Salvar a única linha como objeto JSON (não array). Os catálogos completos são os do dossiê anterior. Executar o gerador exclusivamente em ambiente privado autorizado, com caminhos absolutos para os três JSONs e saída nova:
`node scripts/preparar-ensaio-integral.mjs /privado/oficial.json /privado/dev.json /privado/view.json /privado/ensaio.sql`.

Antes de qualquer execução, é necessário um clone local do oficial, com schemas Auth, roles, extensões, funções, constraints e dados sintéticos ou backup autorizado privado, desconectado dos serviços oficiais. Não executar em projeto hospedado. A validação automatizada desta etapa verifica cobertura do manifesto e recusa de entradas incompletas; não realiza a compilação integral, pois as definições privadas e o clone não estão no runner. A documentação de estrutura anterior continua ensaio separado. A carga inicial de catálogo/cargos também permanece em ensaio separado. Não juntar scripts e publicar manualmente. Antes de liberar será necessário aprovar cada nova RPC, revisar os ramos experimentais restantes (especialmente modo de produção e identidade), grants, gatilhos de sincronização e divergência de loja, testar serviços, backup recuperável e rollback operacional. O prazo não justifica ignorar esses bloqueios.
