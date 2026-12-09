# Gestão de colaboradores — proposta de desenvolvimento

## Identidade e vínculos

Uma pessoa possui uma identidade funcional estável. O cadastro existente deve ser reutilizado; não criar uma segunda pessoa para cada atuação. A referência canônica deverá ser confirmada no esquema atual antes de qualquer migração, inclusive para contas sem entregador_id. Nome sozinho nunca identifica uma pessoa. Conferir chapa e, quando disponível e autorizado, CPF; conflitos exigem revisão humana. Preservar IDs e históricos existentes.

Vínculo com o setor Bigmais em Casa é explícito e independente de motorista, ajudante, conta operacional e separação. Não inferir vínculo por acesso, tarifa, loja ou função. Pessoas existentes começam com vínculo não classificado até confirmação administrativa. Cadastro novo de colaborador não concede acessos, não cria senha e não exige tarifa de entrega. Desativar vínculo setorial não revoga automaticamente acessos ou registros históricos; alterações de acesso seguem suas regras próprias.

## Interface

Página completa Gestão de colaboradores: indicadores, filtros por loja, função e situação; abas Colaboradores, Ocorrências, Férias e Folgas. Ao cadastrar, procurar pessoa existente por chapa antes de oferecer novo cadastro. Mostrar vínculos atuais e permitir vincular ao setor sem modificar permissões. Ficha: dados funcionais, jornada (entrada, início e fim de almoço, saída, dias de trabalho), ocorrências, férias, folgas, acessos e histórico.

## Segurança e implementação

Dados funcionais e ocorrências devem ficar fora do pacote público. Autorização no servidor, escopo por loja, permissões específicas para consulta, edição, ocorrências disciplinares e atestados; auditoria de autor, data/hora e alterações. Não armazenar diagnóstico como padrão. Sem anexos públicos. Não utilizar localStorage para dados reais. Preservar os contratos atuais de entregas, autenticação e coletor. Nenhuma alteração na produção.

## Homologação

1. Pessoa exclusivamente colaboradora não recebe acesso.
2. Motorista de outro setor não aparece na gestão de colaboradores.
3. Usuário externo ao setor não aparece na gestão de colaboradores.
4. Motorista ou usuário existente pode ser vinculado sem novo cadastro, mantendo IDs, acessos e histórico.
5. Desvinculação setorial preserva histórico e não altera permissões automaticamente.
6. Conflito de identidade bloqueia novo cadastro e exige revisão.
7. Acesso não autorizado aos registros funcionais é negado pelo servidor.

Status: proposta funcional; sem migração, integração ou publicação de interface nesta etapa.

## Complemento — finalidade obrigatória e cadastro unificado

- Uma pessoa ativa deve possuir pelo menos uma finalidade: integrar a equipe, acesso operacional, consulta individual, motorista, ajudante ou separação. A retirada da última finalidade exige inativação conjunta. Não inferir vínculo pelo cargo profissional.
- Diferenciar inativação geral (suspender todas as atuações, preservar dados e histórico) de desvinculação do setor (preservar demais atuações). A reativação exige finalidade válida.
- Reaproveitar catálogo autorizado de lojas e campos da administração de usuários. No protótipo, somente catálogo de lojas é transferido temporariamente pela sessão, consumido uma vez, sem dados pessoais. Acesso direto/recarregamento usa catálogo fictício explicitamente identificado. Nenhum perfil, tarifa, conta ou cadastro real é alterado. CPF e telefone de teste não devem ser reais.
- Na integração definitiva, usar o serviço de cadastro unificado existente, reforçar restrições e transações no servidor e validar autorização/escopo. Não criar uma segunda API de identidade. Ainda não implementado.

## Perfis de permissões e apresentação

Cargo profissional e finalidades não concedem permissões administrativas. Na prévia, ao abrir pelo menu, a seleção usa o catálogo de modelos ativos e concedíveis retornado pelo serviço de usuários, somente ID, nome e rótulos das ações. O perfil selecionado é apenas simulado; sem perfil, nenhuma permissão operacional é prevista. O acesso direto usa um exemplo fictício identificado. Na integração definitiva, reutilizar a validação de modelo, revisão e ações adicionais do cadastro de usuários, com autorização e escopo no servidor. Nunca confiar no catálogo transitório do navegador para conceder privilégios.

## Agenda operacional futura — requisito registrado

A tela inicial poderá apresentar agenda diária, semanal e mensal e uma lista de pendências, sem substituir o menu de módulos. A agenda deve ser uma projeção de registros existentes: férias e folgas do módulo de colaboradores, solicitações não concluídas ou canceladas, e futuramente outras demandas autorizadas. Não duplicar registros nem inventar prazos; solicitações sem prazo aparecem em pendências, não como compromisso com data arbitrária. Eventos por período usam datas inicial e final, distinguindo data de retorno quando definida; horários e datas de registro são campos diferentes. Cada item precisa de origem, identificador estável, loja, tipo, situação, data/período e link de navegação para o módulo original. Filtragem por loja, categoria e período, atualização automática conforme a fonte muda, e autorização no servidor por usuário/loja. A agenda inicial não deve revelar atestados, advertências ou observações sensíveis a quem não possui permissão; exibir apenas informações mínimas necessárias. Implantar após integração e homologação das fontes reais. Nenhum calendário, notificação ou API foi criado nesta etapa.

## Registros e eventos — expansão funcional

A ficha usa nomenclatura neutra e recebe reuniões, alinhamentos, treinamentos, feedbacks, reconhecimentos, compromissos, demandas e acompanhamentos, além dos registros anteriores. Eventos possuem título, datas, horários opcionais em par e indicação voluntária de publicação na futura agenda do setor (desmarcada por padrão). Na prévia a indicação é somente local e não transmite nada; registros disciplinares e atestados não oferecem essa opção. Na integração definitiva, separar autorização de registros restritos e eventos compartilháveis; versionar estrutura de eventos com identificação própria, auditoria, cancelamento e participação de múltiplas pessoas sem duplicar eventos. Não foi alterado o esquema experimental existente nesta rodada.

### Integração externa proposta — Google Agenda

Preferir agenda secundária dedicada ao setor, criada na conta pessoal ou institucional, compartilhada privadamente com uma identidade de integração de leitura. Nunca tornar pública nem fornecer credenciais ao frontend GitHub Pages. Usar backend Supabase para leitura autenticada da API Calendar; armazenar segredos somente no servidor; restringir ao ID da agenda autorizada. Sincronização inicial e incremental, tratamento de cancelamentos, recorrências, fuso America/Sao_Paulo, revogação de acesso, logs sem conteúdo sensível e deduplicação por ID da agenda e evento. Importar apenas campos necessários e ignorar detalhes privados/ocupados. Cada evento externo deverá ter escopo de lojas e visibilidade definida por administrador, não inferidos de texto. A associação a colaboradores deverá ser explícita, usando identificação interna. Inicialmente somente leitura Google → portal; não sincronizar alterações do portal de volta sem aprovação futura. Não ler agenda pessoal principal ou Google Tasks por padrão. Nenhuma conta conectada, integração OAuth ou rotina de sincronização criada nesta etapa.

### Decisão de escopo — agenda exclusivamente interna

Integração externa com Google Agenda adiada por decisão do responsável. Não criar credenciais, conexões, rotinas ou dependências externas. A aba Agenda da prévia de colaboradores projeta férias, folgas e eventos explicitamente compartilhados, filtra por intervalo (inclusive eventos que atravessam a data inicial), loja e categoria e permite abrir a ficha. Não copia registros nem mostra observações. Por proteção de dados funcionais, feedbacks e acompanhamentos individuais permanecem restritos à ficha, assim como atestados e registros disciplinares. O catálogo de lojas no navegador serve apenas para demonstração, não substitui autorização no servidor. A futura agenda da tela inicial deverá consumir projeções autorizadas do backend, incluindo pendências de solicitações; nenhuma conexão entre módulos reais foi habilitada nesta etapa.

## Usabilidade — agrupamento, máscaras e jornada

Categorias de registros filtram os tipos disponíveis sem excluir tipos existentes. CPF, telefone e tarifas reutilizam os formatadores compartilhados do portal; moeda é digitada com centavos móveis, exibida em BRL e convertida para valor decimal na validação. Chapa preserva zeros à esquerda e letras aceitas pela regra atual; datas e horários usam campos nativos. Jornada diária líquida = saída menos entrada menos intervalo, com indicação separada do tempo de almoço e período total. Horários incompletos ou inválidos não produzem totais; continua restrita a jornadas diurnas nesta versão. Nenhuma alteração de dados reais.

## Catálogo de cargos funcionais — DEV

Catálogo central com UUID estável, nome único sem distinção de maiúsculas, descrição livre, revisão e datas. Nomes existentes foram reaproveitados sem inventar descrições. Todos os 36 registros funcionais existentes foram vinculados no experimental. Renomear atualiza a representação textual dos registros vinculados na mesma transação e conserva aliases históricos para clientes anteriores. A edição é restrita ao administrador principal e registrada em auditoria. Cargos não concedem permissões; modelos de acesso, autenticação, atuações, tarifas e registros históricos de usuários importados permanecem intactos. Ainda não há bloqueio definitivo de cargos desconhecidos em rotas legadas, nem inativação de cargos nesta etapa; não há exclusão. Contas futuras sem vínculo funcional e demais rotas legadas devem ser revisadas antes de tornar o identificador obrigatório. O catálogo é administrado no módulo Usuários e reutilizado no seletor de colaboradores por transferência temporária de metadados, sem credenciais. A prévia de colaboradores continua fictícia; novos cargos reais são criados na administração, e o catálogo é recarregado ao abrir o módulo pelo menu. Não alterado o ambiente oficial. Teste transacional de renomeação, revisão antiga e ausência de autorização executado com rollback.

## Autorização funcional por loja — primeira etapa aplicada no DEV

O catálogo legado contém 39 ações e continua intacto. A migração `autorizacao-loja-v1.sql` acrescenta 18 ações funcionais em catálogo interno, com dependências explícitas e classificação de sensibilidade; as concessões por conta, loja e ação começam vazias. Esta é uma camada transitória de compatibilidade, não uma segunda administração de usuários. A futura interface unificada de perfis e concessões deverá apresentar ambos os catálogos de forma coerente. Não se acrescentam ações às listas legadas antes da atualização conjunta de contratos, validação e UI.

A política interna exige sessão existente não vencida segundo auth.sessions, identidade e conta ativa, tipo operacional ou administrador principal protegido, loja válida e ação conhecida. Para operação delegada, exige vínculo funcional ativo, loja funcional e escopo autorizado simultaneamente, concessão explícita e suas dependências na mesma loja. Acesso individual não habilita gestão. A consulta à agenda não implica acesso à ficha ou registros sensíveis. Inativar vínculo setorial não inativa a identidade geral, tarifas, separação ou outros acessos. Gestão de cargos continua protegida por regra existente. Não existe endpoint público novo; tabelas e funções internas têm privilégios diretos revogados. Nenhuma concessão permanente foi realizada.

### Validação

- 18 ações novas, 39 legadas, zero concessões iniciais e zero dependências inexistentes.
- RLS nas duas tabelas, sem privilégios diretos de leitura/escrita para anon, authenticated e service_role.
- Ensaio SQL em transação revertida, 16 verificações: administrador e loja/ação inválidas; ausência de concessão; concessão local e isolamento de loja; dependências de atestados; ausência de acesso a advertências; conta individual, inativa, identidade ausente e desconhecida; sessão existente, desconhecida e malformada. Sem teste de JWT real ou API pública, sem alteração permanente de concessões.
- A função interna de política não deve ser exposta nem usada sem a verificação de sessão. A futura RPC deverá validar loja de todos os registros, categorias e alvo, inclusive transferências e histórico; evitar acesso a dados pessoais desnecessários. Não considerar a função isolada garantia de segurança dos fluxos ainda não implementados.

### Ordem de continuidade

1. Implementar administração das concessões no servidor com revisão concorrente, auditoria, revogação ao perder vínculo/loja e proteção de contas superiores; não reativar concessões antigas silenciosamente após nova habilitação. Inicialmente somente administrador principal concede permissões funcionais. Depois integrar perfis e interface de escopo por loja sem alterar a semântica atual de perfis.
2. Implementar consultas e mutações funcionais com projeções distintas para jornadas, férias/folgas, eventos, ocorrências e registros sensíveis. Validar finalidade obrigatória do cadastro ativo com integração de todas as atuações; não impor restrição retroativa sem levantamento. Preservar vínculo único.
3. Revisar administração local de funcionários, com interseção e proteção do escopo completo do alvo, impedindo alteração de outras lojas ou contas superiores. Operações globais (fechamento de competências e cadastro geral de lojas) permanecem como estão até validação de regras.
4. Revisar perfis ativos e propor permissões de produção sem atribuir automaticamente. Implementar modelo de perfil sugerido por cargo, sem conceder acesso automático; tratar inativação de cargos, histórico e consulta independente.
5. Homologar com contas de demonstração de duas lojas, revogação, operações cruzadas, API, coletor, consulta individual e navegação. Integrar agenda inicial somente depois das fontes e autorizações. Sem Google Agenda.

## Administração das concessões — DEV

Migração `admin-concessoes-v1.sql` aplicada. Duas RPCs autenticadas permitem ao administrador principal consultar e substituir o conjunto de ações de uma conta operacional em uma loja elegível: `bigmais_exp_colaboradores_admin_listar_v1` e `bigmais_exp_colaboradores_admin_salvar_v1`. As funções privilegiadas internas verificam sessão e administrador principal; wrappers públicos são invoker. Sem acesso anônimo, sem acesso direto às tabelas. A gravação usa revisão UUID por conta, validação de catálogo e dependências, bloqueios de registros e transação. Ações de outras lojas ficam intactas. Cada concessão ou revogação gera auditoria com alvo, ação, loja, autor (quando identificado) e data/hora. Triggers removem concessões incompatíveis com alteração de loja, conta inativa, tipo de acesso ou vínculo funcional, e revogam todas ao trocar a identidade vinculada. Retorno da loja ou reativação não restaura concessões antigas. Nenhuma nova concessão permanente; permissões legadas e modelos preservados.

Ensaios SQL revertidos: 11 verificações de catálogo, concessão local, ação efetiva, loja externa, dependências, acesso individual, revisão obsoleta, revogação de vínculo, reativação, auditoria e sessão inválida; mais 3 verificações de remoção e retorno de loja e inativação de conta. Após rollback, zero concessões e zero eventos de auditoria de teste. Confirmado bloqueio de execução anônima, de revogação interna e leitura direta da auditoria. Ainda faltam testes de chamada REST com JWT real, concorrência simultânea, integração da UI e operações de colaboradores. A auditoria é armazenada, mas ainda não há tela de consulta. Nenhuma alteração em produção.

Catálogo de cargos conferido: 9 cargos e 36 pessoas vinculadas, nenhum cadastro funcional sem cargo. Nomes legados preservados e descrições não inventadas; não converter automaticamente modelos de permissões em cargos. Integração dos demais cadastros e novas funções seguirá com catálogo único.

## Interface administrativa das concessões por loja

A administração de usuários oferece o botão Configurar permissões por loja na edição de acesso operacional de conta elegível, dentro da ficha ou do editor de acesso existente. Somente o administrador principal pode abrir. Alterações pendentes na ficha devem ser salvas antes. A janela usa catálogo e lojas retornados pelo servidor e grava uma loja de cada vez; troca de loja e fechamento pedem confirmação se houver rascunho. Dependências são adicionadas ou removidas no rascunho, e o servidor valida novamente. Erro ou gravação incerta exige atualização antes de nova tentativa. Fechar a ficha ou encerrar sessão limpa a janela. Ações legadas e perfis existentes não são alterados. Testes de contrato, dependências e elegibilidade adicionados. Ainda não há aplicação de perfil em lote ou edição simultânea de várias lojas; o módulo funcional continua demonstrativo, sem leitura de registros reais. Homologação no navegador pendente.

## Sugestões de permissões funcionais por perfil — DEV

A gestão de perfis ativos passa a oferecer Colaboradores e agenda, restrito ao administrador principal. O modelo guarda sugestões por ID do perfil, com revisão independente, data, autor e auditoria; nenhuma concessão é gerada ao salvar. O cadastro de acesso operacional permite acrescentar as sugestões do perfil ativo efetivamente vinculado e atualizado ao rascunho da loja escolhida, preservando permissões existentes. Não aplica automaticamente, não revoga automaticamente e não propaga alterações de sugestões às contas. A gravação continua explícita, uma loja por vez, pela RPC de concessões. O catálogo e as dependências são validados no servidor e no cliente. Perfil inativo ou desatualizado não oferece sugestões; excluir perfil remove sua configuração sugerida. O legado de 39 permissões permanece intacto. Ensaios SQL revertidos validaram catálogo, dependências, gravação e revisão, ausência de concessão automática, revisão obsoleta do perfil e sessão inválida. Ainda faltam homologação REST e navegador, atribuição em lote e operações reais de colaboradores. Nenhuma sugestão foi preenchida por padrão.

## Correção de escopo — decisão do responsável (09/12/2026)

**Esta decisão substitui as seções anteriores de concessões e sugestões por loja.** O perfil e as permissões efetivas da conta definem as ações autorizadas; o cadastro de lojas habilitadas define a abrangência. O mesmo conjunto de ações vale em todas as lojas autorizadas. Não existe matriz ação × loja, configuração paralela nem sugestão funcional separada por perfil. A validação de ambas as condições será obrigatória no servidor, inclusive para operações que atingem vários vínculos. A administração global protegida mantém a regra atual.

A migração `simplificar-escopo-v1.sql` remove as tabelas de concessões por loja, suas revisões e auditoria específica, modelos sugeridos, RPCs e gatilhos redundantes, após confirmar em transação que não existem concessões, sugestões ou eventos de auditoria persistidos. As migrações anteriores são mantidas exclusivamente como histórico e não representam o estado vigente. O catálogo preparatório de 18 ações funcionais e a política interna de sessão são preservados. A política passa a verificar as ações da própria conta, suas dependências, o vínculo funcional e as lojas já habilitadas. As 39 ações existentes, os 11 perfis, as quatro contas, o catálogo de cargos e os demais dados não são alterados. As 18 ações ainda precisam ser integradas ao catálogo único e aos contratos existentes; até lá não são concedidas a contas operacionais. Não expor dados reais de colaboradores antes dessa integração.

Interface e testes redundantes removidos, restabelecendo os arquivos imediatamente anteriores a essa funcionalidade, sem reverter as demais entregas. Verificações SQL: escopo principal, bloqueio externo, autorização adicional simulada, administrador principal, bloqueio de ação funcional não concedida, ação e loja inexistentes. A configuração das permissões operacionais existentes continua exatamente como antes. Próximo passo: integrar as novas ações ao mesmo cadastro de perfis e permissões, revisar a administração local com validação de todas as lojas afetadas e preservar a finalidade única do cadastro.

## Catálogo único — compatibilidade de interface (09/12/2026)

Publicação 212 validou a remoção do modelo redundante. A extensão do catálogo único é preparada nos mesmos formulários de conta existente, perfil personalizado e nova conta, nos grupos Colaboradores e Agenda. O cliente somente inclui as 18 ações quando o contexto autenticado retorna `colaboradores_catalogo: 'unificado-v1'`; sem esse marcador mantém o catálogo anterior. As dependências seguem o catálogo preparatório e nenhum acesso é concedido pelo frontend. Alteração de versão do catálogo exige nova sessão.

Levantamento de bloqueios reais: as constraints `acessos_auth_exp_acoes_check` e `exp54_modelo_acoes_ck` limitam 39 ações; `acoes_perfil_base_exp` enumera as 39, `validar_acoes_admin_exp` também limita 39, o contexto atual só anuncia o catálogo de produção e a Edge implantada `bigmais-primeiro-acesso` v6 limita o array a 31 ações. Antes da ativação do contrato: revisar demais endpoints e consumidores, adaptar a Edge e as validações de servidor, testar compatibilidade da versão publicada e só então ampliar o catálogo administrativo em transação, sem atribuição automática a contas operacionais. Não alterar diretamente as permissões dos perfis existentes. Nenhum dado real de colaboradores será exposto por essa etapa. A política de loja continua aquela do cadastro único; não reintroduzir configuração ação × loja.

## Catálogo único — ativação no servidor experimental (09/12/2026)

Publicação 213 aprovada. A Edge existente bigmais-primeiro-acesso foi atualizada da versão 6 para 7 exclusivamente no DEV, com mudança de limite de 31 para 57 ações. Mantidas autenticação própria, validação de origem, RPCs, limites de corpo e verify_jwt anterior. Fonte implantada conferida exatamente e preservada em `docs/edge/bigmais-primeiro-acesso-dev22/index.ts`; versão anterior mantida para histórico. Hash da implantação: ef5700e1397e5ebe1163e1ed3c709f6bb4829c4297823b341364ffb61bf64bfc.

A migração `catalogo-unificado-v1.sql` integra as 18 ações preparatórias à tabela `catalogo_permissoes_exp`, com dependências e indicação de sensibilidade, remove o catálogo provisório, amplia constraints e validação para 57 e anuncia `colaboradores_catalogo: 'unificado-v1'` no contexto autenticado. As ações padrão de atendimento e financeiro continuam iguais. Somente o administrador principal ativo recebe as novas 18 ações por definição do perfil protegido; os 11 modelos existentes e as três demais contas não recebem alterações. A política funcional usa ações efetivas e loja habilitada pelo cadastro existente, mais vínculo funcional ativo, sessão e dependências. Não existe configuração de ações por loja.

Testes SQL em transação revertida: contexto de administrador e listagens de acessos/perfis, gravação de modelo temporário, dependências, proteção da ação administrativa, nenhuma concessão automática ao operacional, permissão válida em loja habilitada, bloqueio de loja externa e ação ausente, revogação imediata. Conferência final: 57 ações, 11 perfis sem novas ações, 4 contas preservadas (administrador 57, operacional 22, individuais 0); catálogo provisório inexistente. Consultado advisor de segurança, sem tratar toda a dívida legada; tabelas privadas continuam sem acesso direto. Ainda não foram feitos testes HTTP reais de criação de conta ou de login pelo navegador. Clientes antigos devem recarregar a versão atual e entrar novamente para reconhecer o novo catálogo. A administração de permissões está integrada; os dados reais de colaboradores continuam fechados. Próximas etapas: administração local protegida e operações funcionais autorizadas. Produção não alterada.
