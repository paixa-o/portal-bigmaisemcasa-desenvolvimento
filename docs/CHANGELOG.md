# Histórico de mudanças documentadas

## Capacidade de etiquetas Argox com até 20 itens — DEV, 21/12/2026
- Impressão Argox passa a escolher o perfil de fonte e espaçamento pela **altura real renderizada no navegador**, em vez de estimar apenas o comprimento das descrições.
- Testes de perfis com fonte entre 10,5 e 9 pt para cestas maiores, reduzindo margens/espaçamentos sem reduzir abaixo de 9 pt; cestas com **20 itens + capa-fardo** podem caber conforme as descrições de cada produto.
- Cabeçalho e resumo mais concisos. A coluna SKU fica mais estreita na composição genérica sem marcas, disponibilizando maior largura para os nomes. Itens com marca conservam coluna SKU completa.
- O último elemento da etiqueta, incluindo observação da capa-fardo, precisa caber dentro das margens medidas; quando não couber, a Argox é bloqueada com orientação para imprimir em A4 ou ajustar descrições. Não há truncamento silencioso.
- O formato, fontes térmicas monocromáticas, uma página por cesta, composição A4 e quantidades permanecem preservados.
- Conferência visual de estresse realizada no Chromium com nomes reais do catálogo, sem criar produtos/cestas de teste ou alterar dados. Homologação física na Argox ainda obrigatória.

## Argox monocromática sem fundo cinza — DEV, 21/12/2026
- Etiquetas de cestas passam a gerar **marcação própria em linhas**, independente da tabela HTML do portal; isso elimina a herança de zebra, cores, sombras e cabeçalhos duplicados observada na impressão física.
- Impressão térmica definida exclusivamente como **preto (#000) sobre branco (#fff)**, removendo gradientes, transparências, filtros, pseudoelementos e efeitos de impressão na composição Argox. Quantidades, SKU, produtos e embalagem permanecem presentes.
- Separadores e rótulos pretos, sem blocos cinza. O modo A4 permanece com sua tabela e todas as regras de lote anteriores.
- Documentação sincronizada no manual Markdown/PDF, ajuda contextual e novidades; nenhum dado do banco, cesta ou pedido foi alterado.
- A correção da apresentação não substitui a configuração física do driver, densidade e limpeza do cabeçote da impressora.

## Etiquetas de balança para produtos por unidade — DEV, 21/12/2026
- O coletor reconhece EAN-13 de balança válido com prefixo `2` e EAN curto para itens designados como **UN**, além de **KG**, somente quando a identificação é inequívoca e o modo real está ativo.
- As consultas de sugestão do backend experimental foram alinhadas (RPC atual e rota legada) com a interface, inclusive leitura offline do catálogo previamente consultado.
- Em **UN**, não usa peso ou preço codificado no campo variável: exige quantidade inteira efetivamente separada; em **KG**, solicita peso líquido real. O botão de quantidade integral permanece disponível para UN.
- Código inválido, sem vínculo ou que identifique mais de um produto não gera baixa automática. Permanecem prioritários SKU/EAN exatos, autenticação, designações independentes e regras existentes.
- O cache do PWA foi versionado para atualizar coletor e app de açougue instalados; nenhuma tabela, pedido, designação ou produto foi alterado.
- Manual Markdown/PDF, ajuda contextual e novidades atualizados para o desenvolvimento.

## Legibilidade das etiquetas Argox — desenvolvimento, 21/12/2026
- Corrigido o risco de **redução dupla**: a saída Argox já utiliza página personalizada de 104,1 × 152,4 mm e agora orienta imprimir **uma página por folha**, **100%**, sem margens (somente se a mídia física tiver essas dimensões).
- Tipografia Argox ampliada (mínimo de 9,5 pt) e cor preta, cabeçalho e SKU reforçados, divisórias com contraste; não gera imagens rasterizadas nem depende de screenshots.
- Composição extensa: estimativa de ocupação impede impressão potencialmente truncada ou ilegível, com orientação para usar A4 em vez de reduzir a fonte.
- A4 permanece com uma folha para o lote, sem alteração em quantidades, SKUs, composições ou dados. Estilos alterados apenas no modo Argox.
- Manual Markdown, ajuda contextual, PDF e novidades alinhados com novo procedimento de teste de impressão física. Ajustes de velocidade, densidade e limpeza continuam no driver/impressora e exigem conferência prática.

## Campo de peso com vírgula móvel nas cestas — DEV, 21/12/2026
- **Produtos > Cestas e etiquetas:** campo de peso unitário passa a reutilizar o formatador de quantidade de **Devolução/Troca** já existente, deslocando a vírgula conforme são digitados números: 1 → 0,001 kg; 12 → 0,012 kg; 150 → 0,150 kg; 1500 → 1,500 kg.
- O peso individual, o total de cada produto e o peso da cesta são recalculados durante a digitação; o formato no banco continua em quilogramas com três casas decimais.
- Não altera a tela de Devolução/Troca, seus contratos ou quantidades por unidade; não altera dados do banco.
- Ajuda contextual, manual Markdown, manual PDF e novidades sincronizados com o comportamento novo; somente desenvolvimento.

## Gestão de cadastro de produtos — DEV, 20/12/2026
- Removido o aviso explicativo sobre duas páginas por folha da área de impressão Argox; as opções de impressão e a orientação no manual permanecem.
- No cadastro individual, os botões **+ Novo departamento** e **Cadastrar produto** agora aparecem na mesma linha, com adaptação a telas menores.
- Produtos > Consultar: nova coluna **Ações** para administradores com **Editar** e **Excluir**. A ficha é aberta dentro do painel, com SKU somente para leitura, EAN, descrição, Unidade/Kg e departamento.
- Edição protegida por snapshot original (evita sobrescrever alterações de outra sessão), validação de dados e de EAN duplicado, sem mudar SKU nem ID.
- Exclusão definitiva somente quando não houver vínculos conhecidos com pedidos, cestas, açougue ou grupos de produção. Digitar o SKU exato e confirmar são obrigatórios. O banco mantém as proteções por chaves estrangeiras.
- Alterações e exclusões registradas em tabela experimental de auditoria com controles de acesso e RLS; apenas administradores autorizados podem usar as novas RPCs.
- Manual Markdown, ajuda contextual, novidades e manual PDF (18 páginas) atualizados. Nenhum produto real foi modificado no desenvolvimento durante a implementação.

## Peso em gramas, seleção de unidades e departamentos — DEV, 20/12/2026
- O editor de peso das cestas interpreta a digitação apenas com algarismos como gramas: **150 → 0,150 kg**, 1000 → 1,000 kg. A digitação com separador continua aceita (ex.: 1,500). O cálculo é convertido para quilogramas e continua respeitando três casas decimais.
- O cadastro individual de produtos agora usa seleção **Unidade** e **Kg**, preservando no banco as categorias **UNIDADE** e **PESO**. A importação CSV aceita esses códigos e seus rótulos correspondentes, sem criar uma terceira unidade.
- Departamentos deixam de depender de texto livre na tela: o administrador escolhe entre valores do cadastro real ou cria um novo pela própria página. O novo departamento é registrado em tabela experimental protegida e aparece nos filtros mesmo sem produtos, sem alterar os produtos legados.
- Manual Markdown e PDF sincronizados; PDF integral revisado em tabelas, hierarquia, quebra de páginas, exemplos e terminologia, incluindo ilustração da máscara de peso e do formulário de cadastro.
- Supabase e GitHub alterados apenas em desenvolvimento, sem dados fictícios. Testes físicos e testes reais com login permanecem necessários.

## Refinamento do manual, A4 e cestas — desenvolvimento, 20/12/2026
- Manual completo em PDF reconstruído com tabelas verdadeiras em colunas, células quebrando linhas, cabeçalhos e paginação legível; a seção de erros comuns deixa de aparecer como texto separado por barras.
- A4 representa um lote de N cestas em **uma folha**: informa total de cestas, volumes e peso do lote; mostra quantidades por cesta e totais multiplicados. Argox continua uma página lógica por cesta.
- Impressão genérica deixa SKU em branco; nenhum traço é colocado na coluna quando não existe código.
- A linha **Capa Fardo** é mantida como embalagem para montagem, mas excluída da contagem de itens diferentes e volumes na tela, nos alertas e nas impressões. O cadastro original permanece intacto.
- Campos de peso: clique seleciona o valor, digitação decimal com vírgula sem máscara automática, até três casas decimais, alinhamento numérico e peso zero com placeholder.
- Na tela inicial, o botão Ajuda / Manual adota o mesmo acabamento neutro dos botões Novidades e Meu perfil; módulos de cabeçalho vermelho conservam estilo próprio.
- Alterações apenas no DEV; testes de impressão e uso real da Argox ainda devem ser conferidos no equipamento.

## Ajustes de impressão, participantes e manual PDF — DEV, 20/12/2026
- Etiquetas: saída compacta na Argox em páginas de referência 104,1 × 152,4 mm, com orientação de duas páginas por folha no driver. A4 abre somente o diálogo de impressão, sem nova guia.
- Impressão com composição genérica sem marca **ou** com SKUs comerciais conferidos, em ordem alfabética. Os SKUs comerciais continuam temporários e não são registrados na composição.
- Cadastro: EAN numérico preservando zeros iniciais, quantidade e volumes inteiros, peso individual em kg com três casas decimais e alerta quando quantidade/volumes não corresponderem à descrição nominal da cesta.
- Agenda: seleção compacta e pesquisável de participantes (até 30), também durante a criação do evento. Gravação de novo evento e participantes em transação única com regras existentes de loja/permissão.
- Colaboradores > Agenda agora também abre Detalhes, preservando a edição autorizada.
- Produtos: removido segundo botão de ajuda; resta o Ajuda/Manual do cabeçalho.
- Manual: arquivo PDF completo com 15 páginas e cinco ilustrações vetoriais de exemplo, servido no portal. Conteúdo-fonte segue documentado em Markdown no GitHub; PDF incluído na publicação por lista explícita de arquivos.
- Nenhuma alteração no portal oficial. Validação física Argox e homologação de criação de eventos com usuários reais permanecem necessárias.

## Correções de Produtos, filtros, Argox e Manual — DEV, 20/12/2026
- Busca de produtos por nome, SKU ou EAN, filtros reais de departamento e unidade, ordenação alfabética por descrição e paginação de 25 registros na nova RPC v2 do Supabase experimental.
- Busca de cestas por nome ou SKU com seleção explícita do produto composto; sem confundir produtos comuns com cestas e sem criar registros de exemplo.
- Correção da requisição inválida que produzia HTTP 400 quando o modo SKU/EAN/descrição estava selecionado sem termo; mensagens mais específicas para erros de validação.
- Impressão de Argox com uma página por cesta, apresentando em cada etiqueta o modelo da cesta, quantidade, SKU e descrição dos itens em ordem alfabética. Marcas continuam somente na memória durante a impressão.
- Campo de quantidade de etiquetas compacto, filtros responsivos e Ajuda/Manual com contraste adequado tanto no cabeçalho branco inicial quanto no vermelho dos módulos.
- Manual interno e documento do GitHub atualizados; nenhuma alteração no banco oficial ou portal ativo. Tamanho final da mídia Argox ainda deve ser testado no equipamento físico.

## Ajuste de navegação de Produtos — desenvolvimento, 20/12/2026
- Substituído o modal independente de Produtos por um painel nativo do portal, no mesmo padrão de Agenda, Produção e Colaboradores.
- A área mantém as abas Consultar, Cadastrar/importar e Cestas e etiquetas. O cartão da tela inicial e a navegação superior abrem o mesmo painel; ← Início retorna à tela principal.
- Preservados os contratos do banco experimental, as autorizações já existentes, a consulta paginada, as composições genéricas e a impressão A4/Argox. Nenhuma migração ou alteração de produto, cesta ou pedido.
- O link de impressão de volumes enviado pela operação é uma referência de modelo; a etiqueta de cesta continua sem informações pessoais de clientes. O formato físico da mídia Argox segue pendente de confirmação no equipamento.
- Documentação, ajuda contextual, cache e testes de regressão da navegação atualizados. Somente DEV; nada alterado no portal oficial.

## Publicação para testes reais no desenvolvimento — 20/12/2026 (não publicada no oficial)
- Janela **Produtos**, com catálogo paginado, cadastro individual e importação CSV com conferência prévia. Inclusões restritas à autorização administrativa; os registros anteriores não são sobrescritos.
- Cestas com composição genérica sem marcas, quantidades, peso individual, volumes, totais e versionamento isolado do sistema de pedidos.
- A4 genérico ou com SKUs conferidos e etiquetas Argox ordenadas alfabeticamente, em quantidade equivalente ao número de cestas. Formato Argox inicial sujeito à definição da mídia.
- Agenda com detalhes e associação de participantes adicionais ao evento, preservando o responsável principal e regras atuais de autorização e edição.
- Classificação de férias e folgas por proximidade, quebra de textos longos no histórico de jornadas e nas tabelas.
- Ajuda contextual sob demanda e novidades específicas por página; entradas independentes ampliadas no acesso rápido.
- Migrações aplicadas SOMENTE em Supabase DEV (lnvasplogizmwksncqhs): catalogo_cestas_v1_dev_20261220 e agenda_participantes_v1_dev_20261220.
- Sem criação de produtos, cestas ou eventos fictícios; sem edição de pedidos, designações e registros existentes. GitHub oficial e Supabase oficial inalterados.
- **Publicado no DEV:** a candidata foi integrada à branch publicada `develop-v5.0.8` e validada pelo GitHub Pages com sucesso. PR #7 mesclado. Testes estáticos e CI aprovados; permanecem pendentes testes práticos em contas autorizadas, celulares e impressora Argox. Nada foi promovido ao portal oficial.

## Ativação Admin da consulta diária v4 — 19/12/2026
- Separação e Mapas passam a consultar apenas o período escolhido para Admin, reduzindo os itens comerciais carregados quando não se utiliza o histórico.
- Designações, Relatórios e todas as operações administrativas de gravação continuam usando os contratos anteriores completos; a consulta v4 mantém diagnósticos, colaboradores e habilitações.
- Em caso de falha da v4, a leitura volta automaticamente à v1 com parâmetros compatíveis.
- Manual de treinamento, catálogo técnico e auditoria atualizados, com novos testes de leitura, autorização e fallback.
- A medição de volume de resposta no PostgreSQL não equivale a um teste de latência do navegador; seguem pendentes ensaios físicos por perfil, datas e lojas.


## Preparação da leitura administrativa v4 — 19/12/2026 (sem mudança no portal)
- Criada candidata de leitura Admin que conserva o contrato de gestão e extrai apenas os itens comerciais de Hoje/Amanhã junto a designações ainda abertas.
- Preservadas v1, v2, v3, operações de gravação e acesso a designações antigas. O teste SQL foi executado em transação com `ROLLBACK`, sem alterar a base.
- Acrescentados scripts de verificação de perfil Admin, lojas 8/9 e bloqueio de execução direta de RPC privilegiada, além de testes Node.
- **Sem uso pela interface ou Edge nesta etapa.** Antes de ativar, é obrigatória comparação em uso real, com perfis e dispositivos autorizados.


## Produção: integração delegada da consulta v3 — 19/12/2026
- A leitura delegada em Separação/Mapas consulta Hoje por padrão e Amanhã quando selecionado, usando uma nova requisição após a mudança de dia.
- Admin, Designações, Relatórios, gestão do açougue e coletor mantêm as consultas anteriores; designações, permissões, pedidos e ações de gravação não foram modificados.
- Adicionada validação estrita de área, período e sessão ao endpoint v3 da Produção. As URLs antigas e a consulta v2 permanecem disponíveis para retorno.
- O manual e o catálogo técnico foram revisados, com testes regressivos e roteiro de reversão. A confirmação de velocidade, seleção e apresentação no equipamento depende de homologação funcional em sessão autorizada.


## Consulta operacional v3 instalada em modo sombra — 19/12/2026 (sem alteração na tela)
- Preparado contrato aditivo `bigmais_exp_producao_consulta_operacional_v3` para Separação e Mapas com período exato Hoje/Amanhã e conservação de designações ainda não finalizadas.
- A RPC v2 permanece como leitura histórica; nenhuma mutação de pedidos, designações ou escopo por loja foi realizada.
- Verificações transacionais com rollback aprovaram contrato, limites de loja para Admin e delegado e segurança de execução da candidata.
- A v3 foi instalada e verificada na migração `20261219154235_producao_consulta_operacional_shadow_v3_20261219`, mas ainda **não** é consumida pela Edge Function ou frontend. Os testes agregados de sessão e lojas passaram; o volume da resposta de exemplo caiu de 2.271.424 bytes (913 itens) para 27.152 bytes (17 itens), sem prova de ganho de latência. Impacto na experiência do usuário e latência real: **nenhum ganho anunciado** até homologação.


## Auditoria de carga e documentação obrigatória — 19/12/2026 (sem alteração funcional)
- **Diagnóstico do banco:** script somente leitura para medir itens da janela Hoje/Amanhã e vínculos de designação históricos; sem excluir ou modificar pedidos, itens e designações.
- **Achado prioritário:** 913 itens vinculados a designações antigas ainda entram na pré-seleção em dia sem pedidos comerciais; 896 pertencem a designações com `finalizado_em` preenchido. Separar consultas operacionais e históricas é pré-requisito para evitar regressões.
- **Documentação e CI:** reforçada obrigação de atualizar manual para funcionalidades novas e justificar explicitamente no PR correções/refatorações operacionais sem impacto para usuários. Criados teste unitário da política e guia técnico de otimização segura.
- **Não alterado:** RPCs, Edge Functions, filtros da tela, PWA, autenticação, regras por loja, Supabase e histórico. **Nenhum ganho de latência anunciado ou medido com pedidos reais nesta etapa.**


## Continuidade da auditoria e rotas públicas — 19/12/2026 (candidata, após domínio próprio)
- **Coletor:** corrige a whitelist de callback do primeiro acesso quando acessado pelo domínio próprio, preservando as origens anteriores e o fluxo de código único.
- **PWA:** atualiza somente os identificadores do código e do cache estático do coletor/tablet afetado; fila de ações offline não é apagada por esta mudança.
- **Compartilhamento:** QR Codes e URLs exibidas para coletor e Consulta de Separação passam a apontar diretamente a `portalbigmaisemcasa.com.br`.
- **Produção:** confirmado diretamente nas RPCs atuais o filtro comercial Hoje/Amanhã (fuso `America/Sao_Paulo`) e a exceção de designações ativas; sem mudança no SQL ou nas regras já acordadas.
- **Documentação e CI:** manual atualizado, catálogo de entradas ampliado, novos testes automatizados e inventário de riscos. Sem exclusão de páginas, alterações em contas, lojas ou permissões.


## Revisão de manutenção e manual — 19/12/2026 (hotfix da 7.3.4, sem migração)
- **Produção > Pedidos:** **Limpar filtros** agora volta para o dia atual no horário de Brasília. Antes apagava as datas e poderia pesquisar todos os períodos sem intenção. Pesquisa histórica continua possível mediante preenchimento explícito.
- **Janela de Separação:** mantém **Hoje** como padrão e **Amanhã** opcional; a RPC já restringe itens comerciais a hoje/amanhã e preserva designações existentes. **Não** altera coletor, tablet, regras de sugestão, importação nem tabelas.
- **Manual de uso:** ampliado por guias e tarefas para treinamento, incluindo exemplos de DEV/TRC, estorno, entregas/RH, colaboradores, Produção, açougue, coletor, Consulta de separação, horas e administração.
- **Manutenção:** adicionado catálogo de arquivos e fluxos, auditoria com prioridades e workflow para validação em PR/main. Política exige revisão do manual em toda mudança funcional visível, mesmo quando classificada como correção.
- **Cache:** atualizadas apenas as referências do painel Pedidos e do orquestrador principal para carregar o ajuste.
- **Verificação:** suíte automatizada e testes de regressão do novo filtro; confirmar em navegador autorizado após implantação. Sem exclusão de documentos ou alteração do banco.


## Hotfix de autorização da edição DEV/TRC — 17/12/2026
- **Diagnóstico confirmado:** a função pública `bigmais_exp_editar_solicitacao_dev813` tem execução autorizada para `authenticated`, mas chama a função interna `bigmais_exp_editar_dev_trc`, cujo `EXECUTE` estava revogado para essa função invocadora. A tentativa falhava com `42501` mesmo em perfil Admin.
- **Correção no banco:** conceder apenas `EXECUTE` à role técnica `authenticated` na função interna. A `anon` e o `PUBLIC` continuam sem execução; não se alteram permissões de negócio, perfil, loja, SQL das funções, registros de solicitações ou estornos.
- **Proteções mantidas:** `auth.uid()` ativo, `pode_exp` por operação/loja, status `Em andamento`, ausência de estorno vinculado, revisão otimista e validação dos campos na própria função interna.
- **Rastreio:** `supabase/solicitacoes/hotfix-grant-edicao-dev-trc-v734.sql`. A correção do formulário anterior continua preservada.
- **Verificação:** confirmar permissões técnicas após a migração e realizar teste de gravação apenas com usuário autorizado; uma consulta ao banco sem nova edição não deve alterar o protocolo DEV-261217-0020.


## Correção de edição DEV/TRC — 17/12/2026 (hotfix da v7.3.4)
- **Coleta x entrega em loja:** a validação de endereço deixa de bloquear a edição só porque a consulta de CEP está em andamento. A consulta externa continua auxiliar; CEP, UF e campos obrigatórios seguem validados.
- **Salvamento:** a interface confere a modalidade, endereço e revisão por uma releitura autorizada após a escrita. Uma resposta inconclusiva não dispara nova gravação automática.
- **Falhas:** mensagens orientam o campo incorreto ou o bloqueio; os dados preenchidos são preservados para conferência. Erros de conflito/desfecho incerto exigem reabertura antes de reenviar.
- **Escopo:** mudanças apenas nos formulários, transporte de erros, validação de CEP, orquestrador de Solicitações e cache dos scripts; sem migração ou alteração de registros de pedidos/estornos/designações.
- **Validação:** regressões automatizadas específicas de edição de DEV/TRC e demais testes de código; confirmação operacional em perfil autorizado após publicação.


## Ajuste da Consulta de separação — 17/12/2026 (página independente da v7.3.4)
- **Itens UN:** passa a mostrar **PARCIAL** quando a quantidade encontrada for maior que zero e inferior à designada, com as quantidades **Encontrado** e **Faltam**.
- **Itens KG:** continuam com as indicações anteriores; não foi criada parcialidade por peso.
- **Sugestões:** preservadas todas as sugestões que a API já fornece, inclusive vencidas, sem indicação de vencimento ou decisão ao separador.
- **Pedidos:** consulta continua exclusivamente para a data vigente, conforme fuso `America/Sao_Paulo`.
- **Alcance:** alteração restrita à apresentação da página de Consulta de separação, sem migração ou alteração de dados/Supabase. Atualizado o cache do script de `v=2` para `v=3`.
- **Validação:** testes automatizados de status, apresentação e regras mantidas, mais suíte geral antes da publicação.


## 7.3.4 — reorganização técnica, 17/12/2026
- **Entregas/RH:** separação dos cálculos locais, filtros, conferência e geração do Excel para `global/js/entregas/relatorios.js`. O orquestrador principal permanece responsável por sessão, permissões, consulta e abertura de arquivos.
- **Sem mudança no uso:** os menus, os procedimentos e os relatórios gerados devem permanecer iguais. O manual operacional não muda por se tratar exclusivamente de reorganização de código.
- **Testes:** 58 casos automatizados aprovados, incluindo comparação direta com o código oficial 7.3.3: valores, filtros, agrupamentos e bytes do Excel idênticos, além de ordem dos scripts e regressões das demais áreas.
- **Reversão:** recuperar o bloco original de `portal-supabase.js` e remover a inclusão isolada do módulo no HTML; não há migração de banco.



## 7.3.3 — 17/12/2026
**Produção:** consulta operacional restrita aos pedidos de hoje e amanhã, pelo fuso de Brasília. Itens vinculados a designações ativas continuam disponíveis mesmo fora desse período; itens não designados de pedidos antigos não são carregados no conjunto operacional.

- **Interface:** Hoje por padrão; Amanhã ao selecionar. Os filtros antigos continuam nas guias de histórico de designações/relatórios.
- **Banco:** pré-seleção materializada de itens relevantes antes do cálculo das informações de separação, sem modificar registros.
- **Integridade:** histórico das 52 designações existentes preservado na validação. Nenhum pedido foi excluído.
- **Segurança:** permissões de loja e perfil mantidas.
- **Testes:** testes de regressão do GitHub e teste transacional das três RPCs com reversão integral.
- **Migração:** `v733_producao_janela_hoje_amanha_operacional_20261217`.
- **Reversão:** `supabase/producao/reverter-janela-hoje-amanha-v733.sql`.
- **Observação:** aplicativo do coletor, tablet do açougue, consultas históricas comerciais e Solicitações não receberam alterações de código nesta versão.

## 7.3.2 — 17/12/2026
Padronização do link de Consulta de separação e correções de permissão para eventos próprios e eventos compartilhados entre colaboradores das lojas autorizadas, sem liberar registros funcionais indevidos.

## 7.3.1 — 17/12/2026
Otimizações iniciais da gestão do açougue, proteção de novos envios contra edição posterior dos pedidos e encerramento automático de sugestões pendentes após duas horas. Preservação de histórico existente.

## Antes desta linha de base
A história completa de alterações e reversões permanece no registro de commits do GitHub e nas migrações aplicadas do Supabase. Os números anteriores não devem ser inferidos apenas pelos arquivos que ficaram na branch principal.
