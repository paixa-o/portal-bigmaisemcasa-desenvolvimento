# Consolidação da renderização de documentos e relatórios

O renderizador de canhotos e comprovantes de estorno foi transferido integralmente para solicitacoes/comprovantes.js, mantendo a fábrica, as dependências e textos anteriores. A renderização de tabelas e relatório de entregas foi transferida para entregas/competencias-relatorios.js, com acesso explícito ao DOM, formatadores e filtros. Preservados ordem, classes, duas vias, até cinco produtos por folha, aviso de ensaio, aviso de que estorno não comprova pagamento, indicadores e valores. A abertura de janelas, autorização, chamadas remotas, impressão e ciclo de vida permanecem no controlador. Nenhum CSS, banco ou ambiente de produção foi alterado.

Três testes com DOM simulado e referência congelada comparam a estrutura de canhotos (96 combinações), estornos (12 combinações) e relatórios (12 combinações). Os testes não equivalem a comparação visual, impressão em navegador ou validação de dados reais. Cache atualizado.

## Correção da validação

A execução 48185471337 bloqueou a publicação: dois testes invocavam novamente o objeto retornado pela fábrica de renderização. A correção remove essa segunda invocação indevida nos testes de canhoto e estorno, preservando todas as asserções, cenários e código de execução do portal. O teste de relatório de entregas e o diagnóstico sintático não apresentaram essa falha.
