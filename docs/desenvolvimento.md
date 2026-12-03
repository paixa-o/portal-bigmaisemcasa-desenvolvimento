# Desenvolvimento e testes

## Padrão para novos módulos

Comece com `nome-modulo/index.html`, `estilo.css` e `nome-modulo.js`. Use arquivos globais apenas para recursos compartilhados e evite duplicar regras. Divida scripts por responsabilidade quando necessário. Registre cada arquivo novo na lista explícita `scripts/publicacao-dev.txt`, confira os diretórios aceitos por `scripts/validar-projeto.py` e revise a lista do SW e as permissões. Não autorize scripts legados.

Preserve nomes de funções e contratos de dados durante refatorações. Não misture mudanças de regra de negócio com simples reorganização. Não crie dependências desnecessárias.

## Validação

Com Python 3.12 e Node.js 22 (ou versões compatíveis) instalados:

```bash
python3 scripts/validar-projeto.py
```

O mesmo teste roda no GitHub Actions, sem acesso à API. Verifica sintaxe JS (inclusive scripts embutidos), JSON conhecidos, referências locais estáticas, manifestos e dimensões dos PNG, entradas do pré-cache e igualdade das versões. Verifica ausência de `sync-bigmais.yml` no desenvolvimento. Não analisa todos os seletores CSS, rotas dinâmicas criadas por JS, bibliotecas externas, regras de negócio ou segurança da API.

## Testes manuais após cada publicação

- Versão exibida, console e carregamento das páginas.
- Login, sessão, permissões e logout.
- Entregas: filtros, comissões, relatórios e motorista.
- Solicitações: indicadores, menus, edição sem salvar, formulários, geração de textos e impressão.
- PWA: manifesto, instalação/atualização, cache e telas estáticas offline.
- Interface em computador e celular.

Não grave dados reais nem envie mensagens de teste enquanto não existir uma API isolada. Um servidor HTTP local não isola a API. Não use Clear site data em uma origem compartilhada sem entender o impacto.

## Etapa 10.9: transição isolada

A versão v4.3.2 é deliberadamente intermediária: login, consultas, gravações e consulta mobile ficam indisponíveis. `URL_API_PLANILHA` fica vazia, `portalFetchApi` rejeita todas as chamadas e `connect-src 'none'` bloqueia conexões, inclusive ViaCEP. Não habilitar antes da integração com a API DEV e revisão do contrato. O cálculo de horas é local. Chaves `bigmais-dev:` não migram nem removem valores antigos. Mesmo domínio não é uma barreira de segurança; abas/PWAs antigos podem conter código e dados antigos. Atualizar apenas o DEV, fechar abas DEV antigas e confirmar a versão. Nunca limpar armazenamento da origem compartilhada.

## 10.10A — Autenticação DEV

O transporte `global/js/auth-dev.js` usa somente a URL DEV e permite quatro ações. O transporte legado continua bloqueado. A sessão nova usa `sessionStorage` e não habilita módulos antigos. Use um perfil de navegador separado da produção: caminhos diferentes na mesma origem não são uma fronteira de segurança. A API DEV exige a propriedade `DEV_AUTH_WEB_V1=habilitado` e a versão 10.10A do Apps Script. Nunca publique dados reais, segredos ou senhas. Execute `node scripts/testar-isolamento-dev.js` para testes sem rede.

### 10.10B1 — Administração inicial (v4.3.4)

A página `admin/usuarios.html` foi substituída por uma interface DEV sem cache cadastral. Consulta e emissão de códigos usam `devAuthPost` e as rotas `listarUsuarios` e `emitirCodigoAcesso`, exclusivas de Admin no servidor. As contas permanecem limitadas às quatro fictícias. Perfis e lojas aparecem somente para consulta. Não há criação/edição/exclusão nem liberação de outros módulos. A propriedade `DEV_ADMIN_WEB_V1=habilitado` habilita essas duas rotas, desde que `DEV_AUTH_WEB_V1` também esteja habilitada. Remover a primeira propriedade bloqueia a administração sem desligar o login. Não armazenar nem compartilhar códigos temporários; o portal oculta o código ao trocar de aba, ao expirar ou ao sair da página. O antigo transporte continua bloqueado. Testar em perfil de navegador separado da produção.

### 10.10B2 — v4.3.5
A edição administrativa depende de DEV_ADMIN_ESCRITA_V1=habilitado no Apps Script DEV. As contas iniciais e os perfis e lojas preservados são somente leitura. Crie apenas cadastros DEV Teste; não use dados reais. Excluir perfil/loja depende de vínculos; usuários são inativados.

### v4.3.6 — desempenho P1

A Administração abre com uma chamada `listarUsuarios`, que autentica e autoriza no servidor. Nenhum cache de sessão ou permissão foi acrescentado. Tempos exibidos na tela são de ponta a ponta para cada consulta ou gravação bem-sucedida; o tempo da gravação não inclui a recarga subsequente. Compare cinco consultas usando o mesmo navegador e conexão. O backend mantém locks, PBKDF2 e auditoria; a leitura de cadastros evita buscas redundantes e cada plano administrativo carrega apenas as abas necessárias.

## 10.10C1 — Solicitações DEV

Consulta e criação fictícia DEV/TRC pela API DEV com `DEV_SOL_WEB_V1=habilitado`. Pedido DEV-TESTE- seguido de dígitos; cliente fixo no servidor; entrega em loja. Compra inteira ou até cinco itens verificados no catálogo. Nenhuma comunicação externa. Formulários legados e outras operações continuam bloqueados. Sem cache de autorização ou catálogo no navegador.

## 10.10C2 — Edição e status DEV

`DEV_SOL_STATUS_V1=habilitado` requer também as propriedades de autenticação e Solicitações C1. Apenas DEV/TRC fictícias. Edição de registros em andamento, conferência com até cinco itens, cancelamento com motivo de teste, reabertura de concluídas ou canceladas. Cada gravação valida a impressão digital do registro dentro do lock; se mudou, consultar novamente. Não é um contador monotônico de revisão. Estornos e WhatsApp permanecem bloqueados. Nenhum cache persistente.

### 10.10C3 (v4.3.9)
Estornos fictícios por DEV_EST_WEB_V1=habilitado, dependente das habilitações C1/C2. Financeiro e conclusão de EST reservados a Admin. Sem pagamentos ou envio externo; comprovante local sem validade.

### 10.10C4 — Comunicações (v4.3.10)
Prévia local dos modelos de WhatsApp e e-mail financeiro usando registros fictícios já retornados pela consulta autorizada. Sem destinatários, links de envio, persistência ou atualização de WhatsAppEnviado. A cópia explícita pode deixar texto na área de transferência. Fechar, recarregar ou ocultar a aba limpa a prévia. API C3 e propriedades permanecem inalteradas. Para produção, revisar modelos originais, destinatários, dados mínimos, confirmação manual de envio e auditoria. Testes: `node scripts/testar-comunicacoes-dev.js` e `node scripts/testar-isolamento-dev.js`.

## 10.10D1 — Cadastro de entregadores (v4.3.11)

Instalar a API DEV D1 antes do portal. Habilitar `DEV_ENT_WEB_V1` com valor `habilitado` após testes. Cadastro global exclusivo de Admin. Chapa `DEV` + seis dígitos; nome `DEV Teste ...`; CPF e telefone vazios. Não usar dados reais. A revisão de conteúdo é obrigatória na edição. Sem lançamentos ou consulta mobile. Para desabilitar, remover apenas a propriedade D1.

## 10.10D2 — Lançamentos (v4.3.12)

Habilitar `DEV_LANC_WEB_V1=habilitado` após testes (depende de D1 e autenticação). Apenas registros fictícios com ID LANC-DEV. Admin realiza primeiro lançamento por entregador/loja; operador autorizado só lança para vínculos existentes. Editar/excluir exige Admin e revisão; loja imutável e tarifa histórica mantida se não mudar entregador. Exclusão definitiva apenas em DEV. Sem pagamentos, relatório completo ou aplicativo mobile. Remover propriedade D2 para desabilitar.

## 10.10D3 — Histórico e relatórios (v4.3.13)

Mantém API D2 e propriedades existentes. Em Entregas, filtros por período inclusivo, loja, função, chapa e busca; ordem e paginação de 25. Sem período inicial obrigatório; botão Este mês seleciona o primeiro dia até hoje. Totalizadores e relatório consideram todos os registros filtrados, não só a página. Valores históricos somados em centavos; quantidades de motorista e ajudante separadas (não deduplicam entregas físicas). Resumo agrupa por chapa, nome e função históricos; dias são datas distintas com lançamento. Imprimir/Salvar PDF usa diálogo do navegador, sem gerar arquivo no servidor ou enviar informações. Relatório fictício sem validade financeira; arquivos salvos pelo usuário ficam no dispositivo. Atualização e troca de aba limpam dados e prévia; filtros podem ser preservados em atualização explícita na mesma sessão. Nenhuma nova chamada para filtrar ou gerar relatório. Testes: `node scripts/testar-relatorios-dev.js`, `node scripts/testar-interface-relatorios-dev.js` (DOM simulado) e `node scripts/testar-isolamento-dev.js`. A paginação não altera o volume da consulta D2.

## 10.10E — Motoristas (v4.3.14)

Instalar API E e habilitar DEV_MOT_WEB_V1=habilitado (depende de D1/D2 e autenticação). Admin emite código de uso único de 30 minutos, invalidando senha e sessão anteriores; entregue privadamente. Motorista define senha de no mínimo 15 caracteres, entra com chapa DEV e consulta até 366 dias inclusivos. Uma sessão por chapa, até 8 horas, em memória; recarregar exige login. Inativar pelo painel remove credencial; reativação exige código novo. A consulta é somente leitura e retorna apenas registros próprios válidos. Credenciais derivadas PBKDF2 e hashes de código/sessão ficam em propriedades privadas DEV; sem senha/token em texto claro. Limite global de autenticação compartilhado com o portal. Não usar edição manual das linhas de cadastro; para produção revisar persistência, capacidade, auditoria e ciclo de sessão. Remover a propriedade E bloqueia rotas, mas não apaga contas. Sem pagamentos.

## 10.12A — v4.3.15

Primeira fase da restauração visual: `global/css/painel-dev.css` é carregado somente em tela nos cinco painéis integrados. As interfaces antigas não são reativadas. O aplicativo mantém sessão em memória e acesso individual. Nenhuma mudança no Apps Script; backend permanece 10.10E.

## 10.12B — v4.3.16

Recupera os recursos da central original de Solicitações: indicadores sobre todos os registros autorizados, filtros combinados por loja/tipo/status, busca por protocolo ou pedido, paginação de dez registros e detalhes textuais locais. Não consulta dados adicionais. Atualização e ocultação limpam filtros e detalhes; indicadores não representam o filtro atual. A consulta inicial ainda transfere todos os registros autorizados. Mantém formulários fictícios, bloqueios legados, envios externos desabilitados e API 10.10E. Ainda não restaura integralmente os formulários de produção.

## 10.12C — v4.3.17

Recupera organização dos formulários originais de devolução/troca e estorno sem reativar páginas legadas. Atalhos distintos de modalidade, resumo de protocolo/data/solicitante definidos pelo servidor, tabela de até cinco produtos, Enter para pesquisar e adicionar (não salvar), invalidação de produto ao alterar a busca, limpeza de rascunho com confirmação e prévia de estorno em centavos. Mantém cliente fictício, entrega em loja, motivos predefinidos, API 10.10E e ausência de envio externo. Dados reais, endereço de coleta, observações livres e formulário original integral ainda não liberados. Testar com `node scripts/testar-formularios-dev.js` (DOM simulado); validação real no navegador pendente.

## Desempenho P3 — v4.3.18

Atualizar primeiro Apps Script DEV. Diagnóstico conserva `otimizacao: P2` por compatibilidade e acrescenta `otimizacaoConsultas: P3`. Sessão validada em quatro leituras de blocos; cabeçalhos literais validados pelo leitor P2. Consultas puras usam o mesmo script lock sem flush de gravações; todas as mutações mantêm lock/flush anterior. Sem cache persistente, sem mudança do custo PBKDF2, sem novas rotas. Dados iniciais e paginação continuam como antes; paginação no servidor e retenção de sessões exigem revisão de arquitetura e testes de volume antes da produção. Medir consultas no Google real: primeira separada, cinco repetições, mediana e média.

## 10.13A — Proteção das criações e publicação
A API exige `chaveOperacao` aleatória em `criar` (DEV/TRC). O navegador tenta no máximo uma repetição automática da mesma operação em caso de falha de transporte ou resultado indeterminado. Não reutilize chave para uma criação nova. Se o resultado continuar indeterminado, confira o pedido na lista antes de criar outra solicitação; recarregar ou fechar a aba perde a chave em memória. Outros fluxos não são repetidos automaticamente. O servidor mantém a chave, o autor e o hash do conteúdo no JSON da própria linha, sob lock. A lista de publicação é explícita; formulários antigos são substituídos por atalhos seguros; códigos legados permanecem no repositório, não no artefato Pages.


## 10.13B — Manutenção DEV (v4.3.20)

Rotina exclusiva do editor/acionador do Apps Script. Execute `conferirManutencaoDesenvolvimento` e `preverManutencaoDesenvolvimento` antes de habilitar qualquer remoção. A propriedade `DEV_MANUTENCAO_V1=habilitado` autoriza a limpeza; ausente ou pausado não altera dados. Retenção provisória de 30 dias após expiração e eventual revogação/uso. Apenas Sessoes e CodigosAcesso; 100 linhas e 10 grupos por aba por execução. Registros irregulares, fórmulas e duplicidades ficam para revisão. Auditoria não é expurgada. Não apagar ou restaurar sessões antigas sem revogá-las. Fazer backup privado previamente, não compartilhar hashes nem segredos. Acionador diário opcional criado manualmente no editor, durante período ocioso. A rotina pode ser pausada removendo a propriedade ou trocando o valor para `pausado` e removendo o acionador. Sem alterações na API operacional ou layout.


## 10.13C — Infraestrutura (v4.3.21)

O workflow DEV executa os seis grupos de regressão JavaScript e os testes de infraestrutura antes da publicação. O artefato deve conter exatamente a lista autorizada e conteúdo idêntico ao fonte. Nenhuma mudança no Apps Script. Consulte docs/infraestrutura-dev.md para configurar uma origem HTTPS distinta e revisar acessos. A conferência de hostnames é local e não valida DNS, TLS, redirecionamentos, cookies ou implantação real. Até confirmar a separação, manter perfis separados e somente dados fictícios.

## 10.14A1 — Coleta e observações (v4.3.22)

A API DEV aceita somente opções explícitas de cenário e mapeia o endereço e as observações sintéticas no servidor. O portal habilita a seção com `coletaTesteLiberada: true`; não envia CPF, telefone, endereço livre nem observação livre. A idempotência preserva o hash padrão antigo e inclui os cenários adicionais. A edição por cliente antigo não pode apagar um cenário novo. Os campos reais e os fluxos externos continuam pendentes, assim como a restauração integral da estética e a separação definitiva das origens.

## 10.14A2 — Fluxo financeiro e comunicações DEV (v4.3.23)

Instalar primeiro o Apps Script 10.14A2. A consulta projeta `fluxoFinanceiroTeste: 10.14A2` e `acoesEstorno` por registro. Somente rascunhos podem ser editados; Admin encaminha para revisão simulada e conclui ou cancela. Estornos concluídos não reabrem; cancelados só reabrem quando a devolução permanece concluída e não existe outro estorno ativo vinculado. A validação ocorre no servidor sob lock e no planejador interno. API anterior não libera edição/status de EST na nova interface. Prévia de coleta não promete agendamento real e e-mail indica explicitamente a etapa simulada. Nenhuma comunicação ou movimentação real. Integração ERP, conciliação, regras de reversão, fechamento de comissões, dados reais e isolamento definitivo de origens ainda pendentes. A estética original será recuperada em etapa específica antes da homologação.


## 10.14B — v4.3.24: identidade visual original

Os painéis de Administração, Solicitações, Entregadores, Lançamentos e Minhas Entregas recuperam o cabeçalho com marca e subtítulo, cores e componentes do portal original (`global/estilo.css` do ZIP de referência). A camada compartilhada `global/css/painel-dev.css` aplica as regras apenas à tela. Os cartões do motorista preservam data, loja, função, quantidade, tarifa e comissão. Login e menu inicial já mantinham os estilos originais e não foram alterados. O HTML preserva IDs, controles de formulários e política CSP; os scripts mantêm a autorização e transporte seguro. Publicação e cache continuam restritos à lista DEV.

Ainda não é uma réplica integral: menus de ações, janelas modais, formulários separados, campos e relatórios operacionais ainda restritos não foram reativados. Aprovar aparência e funcionamento na implantação antes de homologar. Não modificar Apps Script ou produção.


## 10.14B2 — v4.3.25: menus e janelas operacionais

A central recupera menus de ações por registro (expansíveis na própria linha, para não recortar ações na tabela) e modais nativos. Escape encerra o rascunho quando não há operação pendente. Ao ocultar a página, os modais fecham e dados são limpos. O comprovante permanece na seção imprimível. Nenhuma nova rota, persistência ou alteração do Apps Script. Os formulários legados continuam desativados; campos reais, comunicações efetivas, regras financeiras definitivas e separação de origens continuam pendentes.


## 10.14C1 — Relatório mensal RH (v4.3.26)

Instalar `LancamentosWeb.gs` e `TestesLancamentosWeb.gs` primeiro. `conferirLancamentosWebDesenvolvimento` espera 39 verificações, incluindo diagnóstico. Não há nova rota nem propriedade. A projeção de autor e observação ocorre apenas nos lançamentos fictícios já autorizados por loja. O relatório mensal usa toda a lista autorizada carregada, não os filtros do histórico. Excel OOXML local sem biblioteca externa, duas abas originais, CPF vazio, tarifas variáveis identificadas no resumo e valores históricos no diário. O total geral não soma quantidades de motoristas e ajudantes como entregas únicas. Aviso DEV no nome, nas linhas e no e-mail. A prévia é limpa ao fechar ou ocultar a página, mas arquivos baixados e texto copiado permanecem no dispositivo. Não enviar, não pagar. Fechamento de competência, CPF real, regras financeiras e validação no Excel real pendentes.


## 10.14C2 — Canhotos (v4.3.27)

Instalar `SolicitacoesWeb.gs` e `TestesSolicitacoesWeb.gs` para projetar EAN histórico autorizado, sem leituras adicionais. `conferirSolicitacoesWebDesenvolvimento` espera 32 verificações. Ações > Comprovante / canhoto teste em DEV/TRC fictícias reconhecidas, em andamento ou concluídas. Modelo A4 em duas vias, termos e campos de assinatura sem validade operacional, cliente e coleta fixos. Comprovante simples preservado para estornos e canceladas. Quantidades de conclusão são as armazenadas após conferência. Impressão local, sem nova rota ou envio. Limpeza ao fechar/ocultar; antes de imprimir verifica sessão atual. PDFs e papéis gerados permanecem no dispositivo. Não reativa rotas legadas. Dados reais e demais campos operacionais permanecem pendentes.

## 10.14C3A — Cadastros e PWA (v4.3.28)

Filtros locais, paginação de 20 registros e indicadores totais na Administração. Seleção de entregadores por função/nome/chapa no lançamento somente entre os retornados para a loja. Link do aplicativo e botão de instalação com fallback pelo menu do navegador. Sessões e credenciais não são alteradas. Fila de redefinição pública e vínculo explícito por loja permanecem pendentes. Teste: `node scripts/testar-cadastros-dev.js`.

## 10.14C3B — Redefinições (v4.3.29)

Ativar `DEV_RESET_FILA_V1=habilitado` somente no Apps Script DEV após testes. A fila usa `SolicitacoesResetSenha`; não modifica credenciais. Um pedido pendente por conta; intervalo mínimo de 24 horas a partir do pedido anterior e limite global próprio de 10 solicitações por minuto. A resposta pública não confirma existência, elegibilidade ou registro. Consultar fila manualmente na Administração. Verificar titular por canal confiável antes de emitir código na rota existente; marcar Atendida significa atendimento declarado, não senha alterada. Recusada encerra sem alteração de conta. Não enviar dados ou códigos pelo chat. A fila dos motoristas permanece separada. Revisar proteção contra automação, tempos de resposta e retenção antes de produção.

## 10.14D1 — Comunicações simuladas

`DEV_COM_TESTE_V1=habilitado` libera a confirmação manual de teste. Requer sessão, loja autorizada, revisão atual, registro fictício e canal elegível. Copiar/abrir prévia não grava nada; o campo `comunicacoesTeste` no JSON é separado de `WhatsAppEnviado`. A edição ou alteração de status invalida a confirmação; a auditoria é preservada. Sem envio externo ou dados reais.

## Consolidação v4.3.31

Veja `LEIA-ME-CONSOLIDACAO.txt` e `docs/homologacao-consolidada.md`. Atualização direta da v4.3.29, sem instalar a v4.3.30 separadamente. Somente dados fictícios.


### v4.3.34 — Navegação retida no DEV
O home hospeda somente rotas locais autorizadas em quadros descartáveis, sem persistir dados de negócio. A sessão é revalidada a cada cinco minutos enquanto visível e todas as telas são removidas no logout, falha de revalidação, expiração ou mudança de autorização. Cada API mantém as verificações existentes. Abertura direta fora do home conserva a política anterior. A retenção pode mostrar dados desatualizados até atualização manual ou gravação; revisar antes de aceitar dados reais. O cadastro de entregadores integrado é carregado sob demanda e somente para Admin. Os testes locais não confirmam a latência do servidor nem a política real de frames no GitHub Pages.


## v4.3.35 — Revisão de equivalência

Candidato de interface sobre v4.3.34, sem alteração no Apps Script. Consulte [a varredura de equivalência](revisao-equivalencia-v4.3.35.md) para a matriz de funções originais, evidências e pendências.


### v4.3.36 — Revisão operacional
Consulte `docs/revisao-operacional-v4.3.36.md`. A consulta por nome e chapa é exclusiva de simulação, não autenticação para produção.

## v4.3.37 — revisão de interface

Administração: os seis fluxos de cadastro/edição reutilizam o editor e o contrato da API em um diálogo nativo. Fechar não grava; durante gravação bloqueia fechamento manual. Código temporário em diálogo, sem persistência. Cores semânticas e espaçamentos ajustados em Solicitações, Entregas e Minhas Entregas. Pacote cumulativo da v4.3.35. Se a API da v4.3.36 não foi instalada, a consulta fictícia por nome/chapa exige os três arquivos correspondentes e a propriedade opt-in. Não liberar em produção. Campos pessoais/CEP, estética integral, migração e desempenho real ainda não homologados.


### v4.3.38

A partir da v4.3.37, substitua Senhas.gs e DesempenhoAgilidadeDev.gs apenas no projeto DEV. A propriedade opcional DEV_SENHA_CURTA_V1=habilitado permite mínimo de 6 caracteres, somente quando os identificadores do banco de desenvolvimento correspondem aos esperados. Sem essa propriedade, o mínimo continua em 12. O servidor mantém a decisão final; PBKDF2, limite de tentativas, códigos e permissões não foram alterados. Não use senha de produção nem dados reais. Remover a propriedade bloqueia senhas menores que 12; em caso de reversão, redefina-as antes.

O cabeçalho de Entregas abre o cadastro de novo entregador; o link no histórico continua levando à lista para edição. Na primeira abertura do cadastro pode haver uma consulta autorizada; nas seguintes, reutiliza a lista quando disponível. Lojas na Administração agora são marcadas sem Ctrl. Os campos de documentos e CEP continuam limitados à base fictícia; não adicionar informações pessoais. O canhoto mantém duas metades de aproximadamente 138 mm em A4, com margem de 10 mm e linha central tracejada. Até cinco produtos por par de vias; descrições muito longas podem exigir folhas adicionais. Para imprimir desative cabeçalho/rodapé do navegador.

Verificações locais: 239 testes JS, 13 de infraestrutura, 12 asserções de política/hash (incluindo vetor de 4096 iterações e duas execuções de conferirAgilidadeDev), renderização offline de modais e impressão de 1 e 20 produtos. O teste de derivação integral de 600000 iterações excedeu o tempo local e não foi concluído; algoritmo e iterações mantidos. Sem acesso à API implantada.
