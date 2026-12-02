# Varredura de equivalência — Portal Bigmais em Casa

**Referência:** ZIP original `portal-bigmaisemcasa.zip`, v4.0.3, e capturas fornecidas da produção. **Base de trabalho:** v4.3.34 DEV. **Candidato local:** v4.3.35. Não é liberação para produção.

## Método e causa das diferenças

Inventário estático de 29 arquivos HTML, CSS e JavaScript do original (19.140 linhas), comparação dos módulos e inspeção das rotinas relevantes de formulário, tabela, autenticação e cadastro. As imagens fornecidas serviram para orientar densidade, disposição e hierarquia. Não foi feita uma auditoria linha a linha de todas as funções, nem comparação pixel a pixel de todas as telas. Nenhum dado pessoal das imagens foi usado nos testes.

O CSS original está distribuído entre arquivos globais, arquivos locais e blocos `<style>` dentro dos HTML. Alguns arquivos CSS locais estão vazios porque os estilos residem no HTML. A refatoração criou elementos e classes diferentes, de modo que copiar apenas folhas externas não reproduz o layout. Exemplo encontrado: `.visual-original-dev .admin-original-dev` procura descendente, mas ambas as classes estão no mesmo elemento `body`; corrigido para `.visual-original-dev.admin-original-dev`. As restrições da API DEV também impediram a ligação de alguns campos e funções originais. O código de produção não deve ser copiado integralmente: ele contém fluxos de autenticação e transporte antigos.

## Inventário de origem

| Arquivo | Linhas | CSS interno (linhas) | CSS externo / scripts referenciados no HTML |
|---|---:|---:|---|
| `admin/admin.js` | 1412 | — | — |
| `admin/estilo.css` | 263 | — | — |
| `admin/usuarios.html` | 524 | — | `../global/estilo.css`, `estilo.css`, `../global/config.js`, `../global/auth.js`, `admin.js` |
| `entregas/entregas.js` | 2383 | 135 | — |
| `entregas/estilo.css` | 0 | — | — |
| `entregas/index.html` | 1303 | 384 | `../global/estilo.css`, `../global/config.js`, `../global/auth.js`, `cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js`, `entregas.js` |
| `entregas/motorista/index.html` | 309 | 143 | `../../global/estilo.css`, `../../global/config.js`, `./motorista.js` |
| `entregas/motorista/motorista.js` | 293 | — | — |
| `entregas/sw.js` | 11 | — | — |
| `global/auth.js` | 902 | — | — |
| `global/base.css` | 247 | — | — |
| `global/config.js` | 144 | — | — |
| `global/estilo.css` | 1238 | — | — |
| `global/painel.js` | 2354 | — | — |
| `home.html` | 248 | 154 | `global/config.js`, `global/auth.js` |
| `horas/estilo.css` | 359 | — | — |
| `horas/horas.js` | 446 | — | — |
| `horas/index.html` | 270 | — | `../global/estilo.css`, `estilo.css`, `../global/config.js`, `../global/auth.js`, `horas.js` |
| `index.html` | 671 | 259 | `global/config.js`, `global/auth.js` |
| `producao/index.html` | 0 | — | — |
| `producao/producao.js` | 0 | — | — |
| `solicitacoes/devolucao/devolucao.js` | 805 | — | — |
| `solicitacoes/devolucao/index.html` | 453 | — | `../../global/estilo.css`, `../../global/config.js`, `../../global/auth.js`, `devolucao.js` |
| `solicitacoes/estilo.css` | 0 | — | — |
| `solicitacoes/estorno/estorno.js` | 801 | — | — |
| `solicitacoes/estorno/index.html` | 501 | — | `../../global/estilo.css`, `../../global/config.js`, `../../global/auth.js`, `estorno.js` |
| `solicitacoes/index.html` | 793 | — | `../global/estilo.css`, `../global/config.js`, `../global/auth.js`, `painel.js` |
| `solicitacoes/painel.js` | 2320 | — | — |
| `sw.js` | 90 | — | — |

## Matriz funcional e visual

| Módulo / recurso | Fonte original | Situação no candidato / pendência |
|---|---|---|
| Login, primeiro acesso, reset | `index.html`, `global/auth.js`, `global/base.css` | Login seguro e fila DEV mantidos. Não restaurar seletor público de contas ou credenciais antigas. Comparação visual integral e política definitiva de senha pendentes. |
| Menu inicial | `home.html` (CSS interno) | Layout original já usado como referência; navegação em memória v4.3.34 mantida; cartão Produção não libera módulo inexistente. |
| Central | `solicitacoes/index.html`, `solicitacoes/painel.js`, `global/estilo.css` | Quatro indicadores, andamento incluindo financeiro, colunas na ordem original; resumo contagem/compra inteira/valor; badges de loja, vínculos, tipo e status; atalhos compactos; ordenação original por data, status e sequência. Busca por protocolo e pedido somente (dados pessoais indisponíveis). Paginação de 10 mantida em vez de Ver mais. |
| Quantidade | `solicitacoes/devolucao/devolucao.js`, `formatarQuantidadeModal` | Recuperado deslocamento de três casas para Kg e inteiro para Un, incluindo edição dos itens e Enter para adicionar. Limites da API preservados. |
| CPF | `mascaraCPF`, `validarCPFReal`, `verificarCampoCPF` em DEV/TRC e EST; `validarCPFEntrega` | Máscara e cálculo de dígitos verificadores existentes no código compartilhado, testados; não ligados aos campos pessoais fictícios fixos. Não equivale a verificação de identidade ou situação cadastral. |
| Telefone | `mascaraTelefone`, `validarTelefoneReal`, `verificarCampoTelefone`, `mascaraTelefoneEntrega` | Máscara e validação de formato compartilhadas testadas. Campos reais bloqueados pelo contrato DEV; sem verificação de titularidade. |
| CEP | `mascaraCEP`, `verificarCampoCEP` (consulta ViaCEP e preenchimento de rua/bairro/cidade/UF) | Máscara e validação local recuperadas, busca real não reativada; a política de conexão e os campos DEV fixos impedem a integração atual. |
| Pesquisa de produto | `buscarProdutoNoCacheLocal`, `validarEAN`, `validarSKU` | Busca autenticada atual mantida. Enter recuperado, catálogo autorizado. Cache/autocomplete original e validações específicas de código ainda não integralmente recuperados; não restringir SKU sem conferir catálogo. |
| Dados do cliente e coleta | `solicitacoes/devolucao/index.html`, CSS interno e `global/estilo.css` | Produtos abaixo de dados da solicitação (preferência expressa), compra inteira desmarcada, blocos lado a lado e endereço horizontal. Dados reais, motivo e observações livres e preenchimento CEP pendentes. |
| Estorno | `solicitacoes/estorno/index.html`, `estorno.js`, `mascaraMoeda` | Dados fiscais em 3 colunas, pedido não pago, máscara em reais, valor integral, botão de novo estorno com seleção local de devolução elegível. Não restaura estorno independente nem movimentação real. Regras de negócio definitivas e campos reais pendentes. |
| Canhotos/comunicações | `solicitacoes/painel.js` | Canhoto em duas vias, atalhos e prévias mantidos; somente simulação, sem envio real. |
| Administração | `admin/usuarios.html`, `admin/estilo.css`, `admin/admin.js` | Seções, filtros, etiquetas de lojas/perfis, ações compactas e fila em tabela. Máscara CNPJ recuperada no código comum, não ligada ao campo real. Modal de cadastro/edição, ação direta de inativação, seletor de lojas e CNPJ/endereço completo não integralmente equivalentes. |
| Entregas | `entregas/index.html` (CSS interno), `entregas/entregas.js` | Painel integrado, lançamento por Enter e foco na busca mantidos; tarifa com máscara BRL, cadastro compacto, função/situação em etiquetas. Telefone/CPF reais e ação direta de inativação não recuperados. Relatórios PDF/Excel DEV mantidos. |
| Motorista | `entregas/motorista/index.html`, `motorista.js`, manifest e SW | Autenticação individual, histórico e instalação PWA preservados. Comparação visual e instalação no dispositivo real ainda pendentes. |
| Cálculo de horas | `horas/horas.js`, `horas/estilo.css` | Ambos idênticos em bytes ao original; navegação segura mantida. |
| Produção | `producao/index.html`, `producao/producao.js` | Arquivos originais vazios; não há implementação a restaurar neste ZIP. |

## Segurança e decisões de integração

Não alterar Apps Script nesta revisão. O servidor DEV ainda exige identidade/endereço fictícios, campos de telefone/CPF e CNPJ vazios em cadastros aplicáveis, valores financeiros de teste e permissões por loja. Por isso não se pode liberar apenas o HTML para coletar dados reais: é necessário revisar o contrato, validação e retenção no servidor, e usar dados sintéticos em homologação. As máscaras não substituem validação do servidor. Preservados CSP, escopo de sessão, lista de arquivos públicos e bloqueio de envios externos. A navegação em memória e os mecanismos de gravação da v4.3.34 foram preservados. Nenhum teste de latência real foi executado; a primeira consulta não foi otimizada nesta revisão.

## Evidências executadas

- 223 verificações JavaScript em 12 grupos e 13 verificações Python de infraestrutura (236 no total).
- Chromium offline com API simulada: resumo de 20 produtos e acesso à descrição completa em detalhes; peso 750 → 0,750 e 1250 → 1,250, payload de criação, nenhuma segunda consulta no salvamento simulado; estorno com máscara monetária e atalho integral; administração; tarifa de entregador 425 → R$ 4,25, atualização do seletor; modal a 390 px sem overflow horizontal.
- Não testados: gravação real na API, CEP remoto, CPF/telefone nos formulários reais, navegadores/dispositivos da equipe, migração, impressão física ou comparação visual completa.

## Critério para encerrar a consolidação

Revisar as pendências acima em conjunto, manter o HTML/CSS original como referência de cada seção (inclusive estilos inline), homologar com registros sintéticos, medir API implantada e validar com o usuário antes de produção. Não considerar contagem de testes como garantia de equivalência visual ou operacional.
