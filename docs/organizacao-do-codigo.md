# Organização do código — etapa inicial

Reorganização exclusivamente estrutural no ambiente de desenvolvimento. Os nomes dos arquivos representam responsabilidades, não números de versões. A ordem de carregamento dos estilos e a lógica existente são preservadas. Histórico de versões permanece no Git.

## Mapa de migração

| Caminho anterior | Caminho atual |
| --- | --- |
| `global/css/acabamento-dev.css` | `global/css/identidade-visual.css` |
| `global/css/administracao-original-dev3.css` | `global/css/administracao.css` |
| `global/css/fidelidade-dev4.css` | `global/css/acoes-solicitacoes.css` |
| `global/css/fidelidade-dev5.css` | `global/css/menus-acoes.css` |
| `global/css/impressao-dev6.css` | `global/css/impressao.css` |
| `global/css/painel-dev.css` | `global/css/paineis.css` |
| `global/css/portal-supabase.css` | `global/css/portal.css` |
| `global/css/relatorios-original-dev2.css` | `global/css/relatorios-entregas.css` |
| `global/css/revisao-dev2.css` | `global/css/formularios-e-relatorios.css` |
| `global/css/revisao-dev6.css` | `global/css/tabelas-e-protocolos.css` |
| `global/css/revisao-dev7.css` | `global/css/janelas-e-tabelas.css` |
| `global/css/revisao-dev8.css` | `global/css/documentos-e-dialogos.css` |
| `global/css/rodapes-modais-dev23.css` | `global/css/estrutura-modais.css` |
| `global/css/correcao-mobile-solicitacoes.css` | `global/css/solicitacoes-responsivo.css` |
| `global/js/operacional-dev8.js` | `global/js/documentos-operacionais.js` |
| `global/js/paginacao-dev.js` | `global/js/paginacao.js` |
| `solicitacoes/comunicacoes-dev.js` | `solicitacoes/comunicacoes.js` |
| `solicitacoes/consulta-dev.css` | `solicitacoes/consulta.css` |

Os documentos históricos mantêm seus nomes e referências originais como registro de decisões da época. As URLs públicas de entrada, IDs do DOM, classes CSS e interfaces de banco não foram alterados.

## Próximas etapas

- Completar a formatação de JavaScript e HTML com ferramenta sintática, revisar diferenças e executar regressão. A formatação conservadora inicial dos 28 CSS já foi concluída.
- Separar os estilos centrais por responsabilidade sem alterar a cascata; remover duplicidades somente com regressão visual.
- Extrair módulos do controlador central, por domínio, com interfaces explícitas e testes.
- Inventariar migrations e funções do Supabase, distinguindo arquivos atuais, backups e rascunhos. Não reaplicar scripts antigos automaticamente.
- Documentar instalação, autorização, ambientes, testes, publicação, rollback e passagem de manutenção.

## Validação desta etapa

Os 28 arquivos CSS foram processados por um formatador conservador que mantém o conteúdo interno de seletores, valores, strings e comentários. Foram verificadas a idempotência e a igualdade dos caracteres não brancos. Essas verificações não substituem comparação visual em navegador. A formatação completa por Prettier e a modularização do JavaScript/HTML permanecem pendentes. O formatador e as configurações são ferramentas de manutenção, não recursos públicos.

## Segunda etapa — formatação sintática

GitHub Actions 48167080821: 22 fontes aprovadas por Prettier debug-check, Node --check (JavaScript), repetição da formatação e testes do coletor. Seis arquivos reservados por contratos textuais do workflow; portal-supabase.js rejeitado pelo debug-check, mantido sem alterações. O relatório está em `relatorio-formatacao-fontes.json`. Integração seletiva dos arquivos aprovados; sem mudança de lógica ou de banco. A homologação visual permanece necessária.

## Terceira etapa — HTML e contratos de publicação

GitHub Actions 48167821356: cinco arquivos adicionais formatados e aprovados; 22 já formatados e inalterados. Validação de constantes, metadados e rota antiga do motorista não depende mais de aspas, ordem de atributos ou indentação. Testes unitários do validador e do coletor aprovados. Permanecem pendentes index.html (fechamento inválido de elementos vazios) e portal-supabase.js (divergência AST). Não forçar formatação de arquivos rejeitados. Total acumulado: 27 de 29 fontes aprovadas.

## Quarta etapa — HTML principal

GitHub Actions 48169143216: index.html aprovado pelo Prettier debug-check após remoção de sete fechamentos inválidos de elementos vazios e correção do aninhamento de entCompForm. Conferência adicional: 745 ocorrências de IDs, 23 formulários, 23 referências de recursos na mesma ordem, 26 corpos e 26 rodapés preservados. Total acumulado: 28 de 29 fontes. O controlador central continua sem formatação por divergência AST; nenhuma alteração de lógica ou banco nesta etapa. Validar visualmente, em particular a janela de competências de entregas.

## Consolidação estrutural

Consultar [arquitetura e manutenção](arquitetura-manutencao.md), [inventário estrutural](inventario-estrutura.md) e [consolidação CSS](consolidacao-css.md). A documentação permanece em evolução até a homologação integrada e a verificação do banco.
