# Arquitetura e manutenção do Portal Bigmais em Casa

## Escopo e ambientes

O portal é uma aplicação web estática publicada pelo GitHub Pages, com serviços de autenticação, dados e operações no Supabase. A manutenção atual acontece no repositório `portal-bigmaisemcasa-desenvolvimento`, branch `develop-v5.0.8`. O repositório de produção é separado. Não publicar em produção sem autorização e homologação. O nome histórico da branch não é a versão da interface.

## Mapa de responsabilidades

| Área | Arquivos principais | Responsabilidade |
| --- | --- | --- |
| Entrada principal | index.html | Estrutura dos formulários, diálogos e painéis; ordem de scripts e estilos |
| Coordenação | global/js/portal-supabase.js | Estado da interface, sessão, chamadas remotas, eventos e fluxos ainda não extraídos |
| Infraestrutura | global/js/utilitarios.js, politica-sessao.js, servico-supabase.js, eventos-atualizacao.js | Utilitários, política de sessão, transporte e notificações privadas |
| Administração | global/js/administracao/ | Permissões, filtros, cadastros e formulários de acesso |
| Solicitações | solicitacoes/ | Regras operacionais, formulários, consultas, operações, comprovantes e comunicações |
| Entregas | entregas/ | Regras de lançamentos, consultas, competências e relatórios |
| Consulta pública dos entregadores | entregas/motorista/index.html e entregas/motorista.html | Entrada individual e compatibilidade com URL histórica |
| Horas | horas/ | Página independente e integração no portal |
| Produção e coletor | producao/, coletor/ | Importação, separação, designações, mapas, relatórios e operação offline |
| Documentos | global/js/documentos-operacionais.js | Funções compartilhadas de documentos |
| Estilos | global/css/, CSS dos módulos | Apresentação, responsividade, impressão e identidade visual |
| Banco e funções | supabase/, docs/sql/, docs/edge/ | Scripts e referências de implementação; não fazem parte do site público |

Os módulos clássicos são carregados antes do controlador pela ordem de index.html. Módulos .mjs da produção são importados dinamicamente. Manter dependências explícitas nos adaptadores. Permissões no navegador controlam a interface, não substituem a autorização do servidor.

## Desenvolvimento e publicação

1. Usar Node.js 22 ou superior. Executar npm test na raiz.
2. Executar npm run audit:estrutura para revisar inventário e possíveis duplicidades CSS.
3. Para mudanças de estilo, preservar a ordem e os atributos media das folhas; testar as telas e impressão.
4. Para um novo recurso público, atualizar a lista explícita do workflow de desenvolvimento e o HTML ou importador responsável. Atualizar a chave de cache quando necessário.
5. Fazer commit pequeno e identificável na branch de desenvolvimento. O GitHub Actions testa, valida os recursos públicos e publica a versão DEV.
6. Conferir o resultado do workflow e homologar em navegador antes de promover a versão. Os testes unitários não equivalem a uma homologação real.

## Recuperação

Em regressão, registrar o commit e o sintoma, identificar a última versão aprovada e preferir um commit de reversão na branch de desenvolvimento. Conferir novamente testes e publicação. Reverter arquivos do site não reverte alterações de banco; scripts SQL exigem plano próprio, backup e validação. Não reaplicar backups ou rascunhos indiscriminadamente.

## Homologação mínima

- Login, recuperação, primeiro acesso, expiração de sessão, usuário inativo e escopo por loja.
- Administração: cadastrar, editar, vincular, inativar e reativar funcionários; perfis herdados e extras.
- Solicitações: devolução, troca, estorno, cancelamento, reabertura, conferência, comprovantes, impressão e comunicação manual.
- Entregas: motorista/ajudante, tarifa histórica, lançamento, edição, exclusão, competência fechada e relatórios de RH.
- Produção: importação, separação por departamento, designações, mapas, relatório e coletor offline.
- Horas e consulta individual: acesso em dispositivos móveis, períodos, autenticação e URL antiga.
- Segurança: revisar RLS, grants, funções privilegiadas, armazenamento e isolamento DEV/produção usando ambiente de teste, sem expor chaves ou dados reais.

## Pendências conhecidas

Formatação integral aprovada e modularização estrutural concluída nas frentes administrativas, sessão, transporte, solicitações e entregas. A coordenação de estado, eventos e gravação permanece intencionalmente no controlador. Consolidação CSS aprovada em CI, com homologação visual pendente. Rastreabilidade SQL por hashes registrada em [rastreabilidade SQL DEV](rastreabilidade-sql-dev.md), sem certificar o estado atual ou a instalação reproduzível. Revisão integrada e auditoria de segurança pendentes. Consultar [inventário estrutural](inventario-estrutura.md), [auditoria inicial](auditoria-banco-dev.md) e [grants](auditoria-grants-dev.md).

## Evidências complementares

[Guia de transferência](guia-transferencia-ti.md) e [contratos RPC DEV](contratos-rpc-dev.md) reúnem os procedimentos e a verificação estática da interface com o banco. A homologação permanece aberta.

A etapa de homologação é acompanhada pelo [roteiro integrado](homologacao-integrada.md) e pelas [evidências de segurança DEV](homologacao-seguranca-dev.md).
