# Homologação de escopo e avaliação do endpoint legado

Data: 08/12/2026. Referência: 4b847f1d61faca6ac275e3104212ce640f289cd7. Testes de leitura no DEV, sem retorno de registros operacionais ou dados pessoais.

## Resultados

| Caso | Testes | Aprovados |
| --- | ---: | ---: |
| adicionais_nulas | 9 | 9 |
| adicional | 18 | 18 |
| admin_global | 3 | 3 |
| principal | 9 | 9 |
| sem_escopo | 3 | 3 |
| Total | 42 | 42 |

A regra loja_no_escopo_exp foi comparada com o resultado esperado para as combinações das três lojas cadastradas. A identidade fictícia sem vínculo, sob papel authenticated e com metadados simulando perfil administrativo, continuou sem autorização de consulta, gestão de usuários ou linhas de solicitações. A confirmação de identidade no contexto SQL passou. Não testar com identidade real sem autorização específica. O escopo global do helper não concede privilégios por si só.

## Legado

Na janela padrão de 24 horas do serviço de logs, foram encontrados 1.424 eventos function_edge_logs: 92 com menção textual ao endpoint de autenticação, 1.250 ao de produção e zero ao endpoint legado. A fonte edge_logs não apresentou menções aos endpoints pesquisados e não é usada como evidência de ausência. Contagem de eventos, não requisições únicas. A publicação anterior também aprovou o teste de ausência de referência ao endpoint legado em JS/HTML públicos.

Recomendação: confirmar integrações externas e consumidores ocasionais com o responsável. Somente com autorização e plano de reversão, restringir/desativar em DEV, validar os fluxos especializados e observar a ocorrência de chamadas. Não remover a função de produção nem revogar permissões em massa. A janela observada não prova ausência de dependentes.

## Próximo aceite operacional

A auditoria automatizada sem contas de teste chegou ao limite de evidência útil nesta frente. Para homologação real, utilizar uma conta administrativa de teste e duas contas operacionais de lojas distintas, com permissões mínimas e registros exclusivamente sintéticos. O responsável pode indicar contas de demonstração existentes sem compartilhar senhas. Não usar contas de funcionários reais. Executar os cenários H01-H19 do roteiro integrado e registrar evidências sem dados pessoais.

Para recuperação, é necessário backup autorizado e ambiente isolado. Não criar recursos faturáveis nem restaurar sobre ambientes em uso. Manter publicação oficial bloqueada até aceite.
