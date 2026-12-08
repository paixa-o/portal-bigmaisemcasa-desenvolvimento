# Homologação prática — preparação e autorização DEV

Data: 08/12/2026. Referência: 99bc91ad3fa86cbb0145a9699bbc7f234eb1d041. Publicação 48190331444 aprovada.

## Evidências obtidas

- Dois pedidos e três itens em duas lojas, correspondentes aos pares de hashes fictícios autorizados na homologação original. Consulta agregada, sem dados pessoais.
- Quatro RPCs de produção (painel, departamentos, coletor, histórico de lotes) recusaram identidade e sessão fictícias inexistentes, com SQLSTATE 42501. Transação READ ONLY e ROLLBACK.
- A função atual do painel contém referência à massa adicional 999999990. A migração producao_massa_coletor_dev_v1 (20261208115509) é uma referência posterior relevante. A comparação histórica anterior do painel não equivale à definição atual integral.
- A busca por logins iniciados por demo, teste ou homologacao, seguidos de separador ou fim de texto, não encontrou registros. Isso não prova inexistência de contas de demonstração com outros nomes.
- Nenhuma branch isolada do projeto foi encontrada na listagem. Não criar recurso faturável ou restaurar em ambiente existente sem autorização.

## Primeira rodada de aceite no navegador

Utilizar somente o portal de desenvolvimento e contas explicitamente designadas para homologação. Não compartilhar senhas, tokens ou links de redefinição. O responsável efetua o login no próprio navegador.

| Ordem | Perfil | Verificação | Evidência esperada |
|---|---|---|---|
| 1 | Administrador de teste | Abrir painel; conferir módulos, lojas, usuários e filtros | Tela sem erro, menus esperados |
| 2 | Operacional A | Consultar registros sintéticos de sua loja; verificar tentativa de selecionar outra loja não vinculada | Visibilidade restrita |
| 3 | Operacional B | Repetir para uma segunda loja | Visibilidade restrita em sentido inverso |
| 4 | Administrador de teste | Abrir produção e consultar os pedidos fictícios autorizados | Dados, itens, departamentos e relatório |
| 5 | Separador de teste | Conferir exclusivamente designações próprias; testar execução sobre itens reservados à homologação | Isolamento e estado coerente |
| 6 | Entregador de teste | Consultar período e lançamentos exclusivamente sintéticos | Resultado e cálculo coerentes |
| 7 | Responsável técnico | Conferir documentos, impressão, recuperação, sessão, horas, coletor offline e demais H01-H19 | Evidências conforme roteiro integrado |

Não gravar antes de identificar claramente os registros de teste e seu estado. Não utilizar cadastro real como atalho, nem executar scripts históricos de teste que selecionam sessões de administradores existentes automaticamente. Não alterar a senha de contas existentes. Se não houver contas de demonstração, autorizar expressamente criação pelo fluxo normal do DEV e definir perfis/lojas.

## Bloqueios

O acesso disponível neste chat não permite interagir com o navegador autenticado nem estabelecer sessão de homologação válida por conta própria. A etapa funcional depende de contas de teste identificadas pelo responsável, sem envio de credenciais. Recuperação exige ambiente isolado e backup autorizado. Endpoint legado continua ativo até confirmação de consumidores externos. Não promover para produção.

[Retornar ao roteiro completo](homologacao-integrada.md).
