# Guia de transferência técnica — Portal Bigmais em Casa

**Situação:** documentação de manutenção; não é autorização de publicação oficial. Ambiente de desenvolvimento, branch develop-v5.0.8. O portal oficial permanece separado.

## Ponto de partida

- [Arquitetura e manutenção](arquitetura-manutencao.md): mapa de arquivos, dependências, publicação e reversão.
- [Inventário estrutural](inventario-estrutura.md): CSS, HTML e scripts SQL.
- [Formatação integral](formatacao-controlador.md) e [organização do código](organizacao-do-codigo.md).
- [Rastreabilidade SQL](rastreabilidade-sql-dev.md), [auditoria do banco](auditoria-banco-dev.md) e [grants](auditoria-grants-dev.md).

## Rotina de desenvolvimento

Node.js 22 conforme workflow. Na raiz: npm ci --ignore-scripts, npm test, npm run audit:estrutura. Para diagnóstico do controlador, npm run diagnostico:controlador. Não executar format:file em todo o projeto sem revisão. As referências de testes documentam o comportamento anterior; mudanças de negócio exigem revisão consciente das asserções. Servir localmente por HTTP; o cliente continua conectado ao DEV, não a um banco descartável. Usar somente contas e registros de homologação autorizados.

## Publicação e recuperação

Fazer commit na branch DEV, acompanhar Validar e publicar DEV Supabase, confirmar pacote público, testar no navegador. Não incluir docs, SQL, testes, configurações privadas ou credenciais no pacote. Atualizar chaves de cache dos recursos alterados; coletor tem cache estático e fila offline independentes. Preservar URL antiga entregas/motorista.html. Não apagar armazenamento offline para corrigir interface sem conferir a fila. Se houver regressão, reverter o commit de forma rastreável e validar; banco e arquivos têm reversões distintas. Não misturar tokens/credenciais dos ambientes. A promoção oficial exige autorização, versão identificável, avaliação de compatibilidade do banco, backup e plano de retorno.

## Responsabilidades funcionais

- Sessão: [política](consolidacao-monitoramento-sessao.md), [transporte](consolidacao-comunicacao-sessao.md), [eventos](consolidacao-eventos-atualizacao.md). Autorização definitiva no servidor.
- Administração: [cadastros e acesso](consolidacao-cadastros-acessos.md), [funcionários e perfis](consolidacao-funcionarios-perfis.md), [novas contas](consolidacao-novas-contas-perfis.md). Reativar cadastro não implica reativar acesso; preservar permissões extras, escopo e histórico.
- Solicitações: [documentos](consolidacao-documentos-operacionais.md), [renderização](consolidacao-renderizacao-documentos-relatorios.md). Estorno registrado não comprova crédito; comunicação manual; preservar vínculo financeiro e duas vias.
- Entregas: [consulta e competência](consolidacao-consulta-competencia.md), [relatórios](modularizacao-competencias-relatorios.md). Preservar tarifa histórica, comissão e fechamento.
- Produção: [departamentos](producao-departamentos-v6.0.14.md), [mapas](producao-mapas-referencia-planilha.md), [coletor offline](producao-coletor-offline.md), [execução](producao-execucao-homologacao-v1.md). Validar importação, designação, separação, conferência e relatório; não assumir homologação concluída.
- CSS: [consolidação](consolidacao-css.md). Testar celular, temas, impressão e modo offline.

## Pendências e critérios de aceite

A homologação exige testes de ponta a ponta com contas distintas, lojas distintas, primeiro acesso, recuperação, expiração/revogação, documentos, entregas, horas, produção e fila offline. Conferir autorização do servidor e acesso privado a comprovantes, não apenas botões ocultos. Registrar evidência, commit, data, ambiente, resultado e responsável. Avaliar alertas de funções privilegiadas, privacidade da consulta pública e senhas vazadas. As migrações históricas sem equivalência permanecem pendentes; não declarar que o banco pode ser recriado do zero. A equipe responsável deve validar e aprovar o material antes da publicação oficial.

## Evidências finais da revisão documental

[Conferência dos contratos RPC](contratos-rpc-dev.md) e [rastreabilidade SQL](rastreabilidade-sql-dev.md) integram a revisão técnica. O teste automatizado confere os links internos dos documentos centrais e as referências literais dos contratos inventariados. A documentação é suficiente como ponto de entrada de manutenção, mas não substitui aceite da equipe, homologação ou um procedimento de reconstrução integral do banco. A migração do painel foi reconciliada; as 40 migrações sem arquivo literalmente idêntico incluem essa equivalência. Não há autorização para publicação oficial.

## Homologação integrada

Consultar [roteiro de aceite](homologacao-integrada.md) e [testes negativos de segurança](homologacao-seguranca-dev.md). A validação documental está consolidada; o aceite funcional e a recuperação integral do banco permanecem pendentes.

## Verificação de implantação e recuperação

Consultar [auditoria das Edge Functions](auditoria-edge-dev.md) e [plano de recuperação DEV](plano-recuperacao-dev.md). A recuperação ainda não foi ensaiada em ambiente isolado.

## Endpoint legado

Consultar [revisão de segurança das funções de servidor](revisao-edge-seguranca-dev.md). Não reintroduzir a rota legada nos clientes; confirmar consumidores externos antes de desativação. O teste de publicação verifica referências e credenciais literais nos arquivos públicos.

## Homologação de abrangência

[Resultados de escopo](homologacao-escopo-dev.md) e [consultas reproduzíveis](consultas-homologacao-escopo.md). Antes do aceite, preparar contas e dados sintéticos autorizados e verificar restauração em ambiente isolado.

## Rodada de homologação prática

[Preparação e autorização DEV](preparacao-homologacao-pratica.md). Necessária participação do responsável para identificação de contas de teste e execução no navegador, sem envio de senhas.
