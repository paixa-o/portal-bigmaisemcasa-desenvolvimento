# Dossiê integrado do delta de funções — 11/12/2026

Catálogo confirmado em modo somente leitura: 120 funções no oficial, 215 no DEV (incluindo as três internas de acompanhamento), 95 novas e 18 comuns divergentes, 113 no delta. O [manifesto](manifesto-delta-funcoes-2026-12-11.json) inclui as assinaturas, hashes de definição e permissões dos dois catálogos e referências textuais entre funções do delta. Dependências em PL/pgSQL, views, triggers, chamadas dinâmicas e SQL não qualificado não são cobertas integralmente; não usar essa lista como ordem executável. Não contém corpos de funções, credenciais ou dados.

| Grupo | Funções no delta |
| --- | ---: |
| acompanhamento | 5 |
| permissoes | 12 |
| colaboradores | 51 |
| identidade | 16 |
| producao | 28 |
| solicitacoes | 1 |

Preparação: ensaio-isolado: 5; revisao-pendente: 92; fixture-finalidade: 3; adaptacao-parcial: 13. Esses estados representam escopo de preparação, não aceite integrado; nenhuma função foi instalada no oficial. As 18 comuns exigem reconciliação de diferenças e preservação dos hotfixes. O modo real/piloto, catálogo de permissões, cargos/vínculos, regras de identidade, visão, grants e triggers permanecem bloqueios.

## Dossiê privado

O gerador scripts/preparar-dossie-delta.mjs recebe dois JSONs privados exportados do catálogo, exige os hashes e grants de todas as 335 entradas (120+215), separa por módulo e inclui lado a lado a definição oficial e DEV, mais o candidato parcial quando já preparado. Não escreve SQL executável, não conecta, não publica e não aprova as definições ainda pendentes. Saída .txt em pasta nova privada. Não armazenar exportações ou dossiê no GitHub, no chat ou em pasta sincronizada publicamente.

Exportar a consulta abaixo em JSON nos dois ambientes por meio de cliente autorizado, mantendo os arquivos privados. A consulta é apenas leitura, sem acesso às linhas de negócio. Não é backup.

```sql
BEGIN READ ONLY; SELECT n.nspname AS esquema,p.proname AS nome,oidvectortypes(p.proargtypes) AS tipos,pg_get_function_result(p.oid) AS retorno,pg_get_functiondef(p.oid) AS def,md5(pg_get_functiondef(p.oid)) AS hash,p.prosecdef AS definer,has_function_privilege('anon',p.oid,'EXECUTE') AS anon,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated,has_function_privilege('service_role',p.oid,'EXECUTE') AS service FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname IN ('bigmais_exp','bigmais_consulta_privada') OR (n.nspname='public' AND p.proname LIKE 'bigmais_exp_%')) AND p.prokind='f' ORDER BY 1,2,3; ROLLBACK;
```

Executar localmente: node scripts/preparar-dossie-delta.mjs /caminho/privado/oficial.json /caminho/privado/dev.json /caminho/privado/dossie

O dossiê ainda precisa ser revisado antes de produzir migração executável. Não trocar o banco oficial por DEV nem conceder automaticamente permissões. A confirmação de backup recuperável, o ensaio integral e autorização expressa de domingo continuam obrigatórios.
