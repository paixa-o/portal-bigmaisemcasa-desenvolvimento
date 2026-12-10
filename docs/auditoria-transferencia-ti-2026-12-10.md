# Auditoria de transferência para TI — 10/12/2026

## Referência e evidências

- Código publicado em DEV: `30a0a746b0d683a4ff72e35652cc08e3051ce8ca`, execução 266 aprovada.
- Branch de auditoria isolada: `auditoria/transferencia-ti-2026-12-10`. Execução 48638324107: 344 testes aprovados, zero falhas, zero ignorados. Não houve deploy nem acesso ao banco.
- Inventário inclui dois arquivos de auditoria adicionados à base: 361 arquivos, 357 de texto, 104 caminhos na lista pública. 32 CSS, 71 SQL, 8 HTML; nenhum erro estrutural. Nenhum erro de sintaxe Node/JSON, de codificação UTF-8 ou de parsing Prettier. Nenhum recurso local ausente ou ID duplicado detectado pela análise lexical.
- 135 arquivos divergentes da configuração Prettier, dos quais 79 fora de docs/supabase/tests/scripts. 39 arquivos com algum desvio de finais de linha/espaços. Quatro grupos candidatos a duplicidade CSS; não remover sem comparar cascata e impressão.
- O controlador central possui 10.245 linhas; index.html 3.392; portal.css 4.099; paineis.css 2.137; departamentos-ui.mjs 1.866. Tamanho não é defeito por si só, mas indica custo de manutenção.

## Escopo da próxima normalização

Somente em branch isolada: formatar JS/MJS, HTML, CSS e JSON atuais mediante debug-check, validação sintática e regressão. Não reescrever SQL histórico nem snapshots de Edge Functions, para preservar hashes e rastreabilidade. Não renomear IDs, rotas, RPCs ou classes por estética. Não remover duplicidades automaticamente. Não publicar a normalização sem revisão e homologação visual.

## Pontos que a futura equipe deverá receber

| Frente | Entregável e critério de aceite | Estado |
| --- | --- | --- |
| Código | Inventário, convenções, formatação, mapa de dependências, responsáveis por domínio | Inventário conferido; normalização em revisão |
| Testes | Suite automatizada e cenários de ponta a ponta por perfil/loja, desktop/celular/coletor | 344 testes aprovados; aceite real pendente |
| Banco | Baseline reproduzível, delta ordenado, grants/RLS, rollback, hashes | Pendente; não reaplicar histórico |
| Serviços | Fonte exata de todas as Edge Functions, parâmetros/retornos, autenticação e implantação | Comparações parciais; atualizar inventário |
| Dados | Backup recuperável, Auth e Storage, restauração isolada, privacidade | Pendente |
| Operação | Runbook de deploy, rollback, incidentes, monitoramento e suporte | Procedimento preliminar; ensaio pendente |
| Governança | Acesso mínimo, responsáveis, revisão de PRs, gestão segura de segredos | Aprovação da equipe responsável pendente |

## Documentos que exigem atualização

- README descrevia como pendente uma formatação integral que já havia passado por ciclos anteriores.
- LEIA-ME.txt descreve a revisão 8/v5.0.9 e comandos de arquivos antigos; manter como registro histórico.
- Rastreabilidade SQL: o JSON de 09/12 inventaria 71 arquivos e 96 migrações, enquanto o texto inicial de 08/12 relata 46 e 72. São recortes temporais diferentes; não apresentar o texto antigo como estado atual.
- Contratos RPC: JSON de 09/12 examina 68 referências, 66 nomes distintos, 0 pendências naquele recorte; não cobre automaticamente todos os módulos novos, argumentos, retornos ou autorização efetiva.
- Auditoria Edge de 08/12 tem 7 funções; candidato de 10/12 registra 8 DEV e 5 oficiais. Reconciliar com o catálogo atual e as fontes efetivamente implantadas.
- Guia técnico deve distinguir funcionalidades reais, protótipos, legado e documentação histórica. Não apresentar proposta inicial como regra atual.

## Limites e liberação

A análise lexical de HTML/links não equivale a validação por navegador, nem a descoberta de imports construídos dinamicamente. Prettier não valida regras de negócio. Os 71 SQL foram inventariados e lidos como texto, não executados ou compilados em PostgreSQL. A evidência de catálogo anterior não certifica o banco atual. Nenhum dado, segredo, senha ou registro pessoal foi coletado. A publicação oficial de domingo, 13/12, continua condicionada aos portões em [candidato-2026-12-10.md](liberacao/candidato-2026-12-10.md). Não autorizar publicação apenas por CI verde.

## Ensaio de normalização e contratos estáticos

Execução 48638704785: 77 fontes formatadas em árvore temporária, 23 inalteradas, uma rejeitada pelo debug-check (global/js/administracao/permissoes.js, preservada). 339/344 testes passaram; cinco falharam em asserções textuais sensíveis a espaços/atributos HTML. Nenhuma normalização foi registrada nessa execução. A revisão seguinte mantém as mesmas condições de negócio e torna essas expressões tolerantes à formatação; exige nova regressão antes de registrar o candidato.

Verificação complementar das referências RPC literais em 11 fontes: 17 nomes novos não constam no inventário de 09/12, nos módulos agenda, colaboradores, jornadas, cargos, funcionários locais e consulta do cliente. Isso é lacuna de documentação e não prova ausência das funções no servidor. Reconciliar argumentos, respostas e autorização por papel/loja no catálogo atualizado.

Os dois repositórios são públicos. Excluir SQL e docs do pacote Pages não os torna privados no GitHub. Fazer revisão de segredos em todo histórico e decidir arquitetura de hospedagem/repositório com a TI. Não mudar visibilidade sem validar hospedagem e autorizações. A página colaboradores/index.html ainda é demonstração isolada; não deve ser confundida com a gestão real nem promovida ao pacote oficial sem decisão explícita. As Edge Functions de produção e acompanhamento têm configuração DEV e exigem pacote oficial próprio.
