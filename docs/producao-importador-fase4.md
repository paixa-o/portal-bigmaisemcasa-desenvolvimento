# Produção — fase 4: autorização e prévia visual

## Referência
Ativo v6.0.10, 8d7208536be86b2fa7d935dae517d2cf75227a46; desenvolvimento publicado v6.0.10, 69518ba7f1bdca196480dc02225e69a25b4d9651. Alterações somente no Supabase experimental e na branch candidata; nenhuma publicação da interface.

## Autorização
A migração `producao_autorizar_previa_v1` cria a RPC de leitura `public.bigmais_exp_producao_contexto_v1()`. Reutiliza o critério administrativo `acRoot54` do portal: perfil admin ativo com ação gerenciar_usuarios. Exige identidade autenticada e sessão Auth existente, vinculada ao mesmo usuário e dentro da validade quando informada. Retorna lojas, revisão da última importação e gravacao_liberada=false; não retorna pedidos nem informações de clientes. A decisão de restringir ao administrador é provisória até definirmos a permissão específica de importação. Nenhuma ação adicional foi concedida aos perfis atuais.

A função é SECURITY DEFINER por necessitar ler sessão e controle de acesso privados sem expor tabelas; search_path vazio e verificações obrigatórias antes de qualquer retorno. O advisor do Supabase alerta authenticated_security_definer_function_executable (esperado pela natureza da RPC; revisar antes da publicação). ACL: postgres e authenticated; anon e service_role sem execução. A função de gravação continua exclusiva de postgres. Não conceder acesso direto às tabelas.

## Interface candidata
Cartão Produção na página inicial, apenas para acRoot54, modal com estilos e componentes existentes, dois inputs CSV, resumo por loja/status e indicadores de elegibilidade. Calcula SHA-256 dos bytes locais, valida UTF-8, limita tamanho por arquivo, verifica contexto antes e depois da análise e invalida a prévia quando arquivos ou sessão mudam. Não envia arquivos nem registra conteúdo no armazenamento do navegador. O logout descarta o modal e a operação pendente. A whitelist de publicação candidata inclui os dois módulos .mjs, valida sintaxe e procura referências ao ativo e segredos.

## Verificações
- SQL de teste com claims simulados no banco: administrador com sessão correspondente aceito; sessão inexistente, sessão de outro usuário, role anon, identidade ausente e conta inativa rejeitados. Inativação de teste revertida na subtransação; conta original novamente autorizada. Teste não equivale a autenticação HTTP completa.
- ACL conferida após migração; nenhuma das duas funções existe no ativo. Seis tabelas de Produção permanecem vazias.
- Conferência independente dos CSVs originais: 884 pedidos, 19.475 linhas, nenhum SKU repetido dentro de um pedido, correspondência de data, modalidade, ERP, status e previsão entre arquivos, nenhuma quantidade fracionária UN e nenhum conflito de status de pagamento por pedido. 1.399 linhas elegíveis.
- Arquivos candidatos recuperados do GitHub e conferidos quanto às referências proibidas e integração do modal. Ainda não executado no navegador nem aprovado pelo pipeline de publicação.

## Pendências
Testar a interface candidata em navegador e celular, revisar o alerta SECURITY DEFINER e decidir a permissão específica de importação. Implementar a confirmação no servidor que verifica novamente o conteúdo, hashes, escopos e revisão, e chama persistência por interface restrita. Prévia local não é prova de integridade no servidor. Avaliar atualização cronológica, limite/performance de lotes reais e reconciliação de SKU repetido. Não publicar nem liberar gravação até validar essas condições.
