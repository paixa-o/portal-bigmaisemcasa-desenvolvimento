# Revisão das funções e serviços oficiais — 10/12/2026

Base: preparação oficial a3c8e9118dd8078efcd27fb975533866453c8bac. Consulta de catálogo em transações READ ONLY/ROLLBACK nos dois projetos. Nenhuma função operacional foi chamada, nenhuma alteração de dados, banco ou serviço foi aplicada.

## Inventário para revisão

O arquivo [inventário das funções](inventario-funcoes-2026-12-10.json) contém as 110 assinaturas, hashes de definição e grants efetivos de catálogo, sem corpos SQL, segredos, dados de usuários ou dados operacionais. 92 novas, 18 comuns divergentes; 58 no esquema public, 52 no esquema interno. Todas as assinaturas comuns mantêm o retorno. 61 SECURITY DEFINER, 37 delas executáveis por authenticated, todas com search_path explícito. Nenhuma das 110 é executável por anon. A busca textual encontrou 22 com indicadores de homologação/piloto/identidade experimental; a busca não é análise semântica nem comprova ausência de outros controles. Não remover esses controles por substituição textual. As contagens referem-se apenas ao delta, não às 212 funções DEV.

Mudanças de grants nas funções comuns: 3. Conferir o manifesto individualmente; não conceder acesso por atacado.

## Sequência de revisão das funções

1. Validar catálogo de ações, perfis e dados existentes antes das duas constraints de ações. Preservar regras de lojas, vínculos, perfis restritos e sessões.
2. Funções auxiliares internas e verificações de sessão/escopo, antes das funções que as invocam. Reconciliar as 18 definições comuns com o oficial, especialmente identidade, login, preparação de funcionário e autorizações.
3. Cargos, cadastros, vínculos, colaboradores, jornada, registros e agenda; revisar SECURITY DEFINER, validação de alvo e permissões; instalar wrappers públicos somente após dependências internas.
4. Produção: visão, funções de contexto e autorização de escrita, importação, designações, coletor e histórico. Separar guardas de lote fictício e piloto dos controles de sessão, loja, elegibilidade, revisão, prova HMAC e integridade. A ordem de dependência SQL real deve ser validada no clone; chamadas em PL/pgSQL não são integralmente representadas por pg_depend.
5. Acompanhamento do cliente: emissão autenticada, consulta via serviço com limitação de requisições, escopo reduzido e respostas sem dados excedentes.
6. Triggers, grants específicos, testes negativos e conferência de contratos. Não promover função legado por nome apenas, nem alterar grants de funções existentes sem justificativa. Validar com a interface oficial ainda disponível durante a transição.

## Revisão do código Edge efetivamente implantado

Foram obtidas as fontes das cinco funções comuns nos dois ambientes e das duas novas no DEV. Nenhuma fonte de servidor ou segredo foi copiado para o repositório público. Todas as cinco comuns diferem, inclusive recuperação v4/v4.

| Serviço | Decisão preliminar | Verificação de aceite |
| --- | --- | --- |
| Autenticação | Preservar oficial v5 como base; tratamento administrativo e origens oficiais diferem de DEV v4. Reconciliar RPC de login. | Login administrador, operacional e individual; bloqueio de sessão inválida, limitação e CORS. |
| Recuperação | Preservar v4 oficial, origens e callback autorizados; validar compatibilidade RPC. | Links corretos, expiração, uso único, identidade e negativa de origem não autorizada. |
| Primeiro acesso | Reconciliar v3 oficial com os fluxos DEV v7 de criação/edição integrada e links, sem perder callback oficial. | Criação, reativação, reemissão, senha inicial, código e sessão, inclusive coletor. |
| Drive | Preservar v5 oficial e verificar contrato com integração documental; não copiar configuração DEV. | Validação de documento, identificação de arquivo e acesso autorizado. |
| Operações do portal | Preservar v4 oficial; DEV v1 tem diferenças de identidade e configuração. | Conclusão de estorno, comprovantes e acesso autorizado, incluindo administrador. |
| Produção/coletor | Preparar versão oficial própria a partir do DEV v17. Origem, identidade, ambiente, guardas de piloto e modo de importação precisam ser reconciliados com SQL. | Autorização por loja/perfil, sessão, prova HMAC, importação idempotente, designação, execução, fila offline. |
| Consulta cliente | Preparar versão oficial própria a partir do DEV v2; confirmar origem, endpoint, limitação e sigilo. | Link individual, consulta resumida, código inválido/expirado, limite 429, ausência de dados excedentes. |
| Serviço legado experimental | Não promover. | Nenhum consumidor no pacote oficial. |

O código DEV de produção verifica JWT/identidade, sessão, modo piloto, lote e prova HMAC. O oficial deve continuar validando identidade pelo servidor e autorizações de escopo; nunca substituir uma regra experimental por acesso irrestrito. A identidade administrativa precisa ser compatível com os controles oficiais sem abrir exceção genérica de email.

## Gate de segurança e reversão

- Backup de banco, Auth, Storage e fontes Edge verificadas e restauráveis; guardar em ambiente privado, não no GitHub público.
- Delta SQL completo ainda não emitido nem ensaiado. O ensaio estrutural anterior é aditivo e deliberadamente termina em ROLLBACK. Não aplicar definições de catálogo DEV em lote.
- Não criar infraestrutura paga sem autorização. Não testar alterações em projetos ativos.
- Testes de acesso por perfil e loja, autorização negativa, recuperação, operações financeiras, consulta pública e coletor físico obrigatórios.
- Não publicar antes de domingo 13/12/2026, com autorização explícita e portões concluídos.
