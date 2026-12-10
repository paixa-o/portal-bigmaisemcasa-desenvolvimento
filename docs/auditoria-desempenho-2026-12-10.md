# Desempenho — revisão 10/12/2026

Base: 30a0a746b0d683a4ff72e35652cc08e3051ce8ca. Candidato isolado, sem publicação. Preservar identidade visual, regras de negócio, autorização por sessão/loja e contratos de API.

## Diagnóstico estático
- Tela inicial dispara uma RPC da agenda (30 dias, até 2.000 ocorrências) e duas RPCs de histórico (5 registros por status). Desktop exibe os dois blocos; celular até 800px exibe somente uma aba. O candidato adia somente consultas ocultas no celular. Teoricamente, com ambas as permissões, primeira abertura em agenda cai de 3 para 1 chamadas de prévia (não mede tempo de login); na aba solicitações, de 3 para 2. Desktop permanece 3.
- Cada prévia conserva a verificação de sessão e escopo, invalida dados se autorização, contexto ou data mudar, e continua descartando respostas obsoletas. Nenhuma persistência adicional de dados privados, nenhuma alteração da API, nenhum cache de autorização.
- Agenda completa reconstruía o calendário mensal ao paginar ou selecionar o dia. Candidato preserva nós DOM na mesma geração de consulta e atualiza apenas a seleção; nova consulta recria calendário. Não modifica datas, contagem, ordenação ou critérios.
- Controlador central com 10.245 linhas na base; HTML principal, 16 CSS declarados e 30 scripts. Avaliar modularização, carregamento sob demanda e empacotamento medindo primeiro. Não alterar ordem CSS ou rotas indiscriminadamente.
- Manter verificação de sessão, atualização de versão sem cache de navegação, eventos privados, fila offline e autorização do Supabase. Não ampliar TTL de credenciais, nem armazenar resultados autenticados em cache público.

## Medição e aceite antes de integrar
1. Executar regressão automatizada e conferir sintaxe/contratos.
2. Comparar DEV baseline e candidato com mesma conta fictícia e mesmas lojas, rede estável e rede limitada, desktop e coletor/celular. Medir LCP, INP, CLS, bytes, número de requisições, tempo das RPCs e interação de agenda. Capturar 5 repetições por cenário, mediana e pior caso, com cache frio e quente. Não registrar tokens, payloads pessoais ou cabeçalhos.
3. Validar alternância de abas, redimensionamento de 800px, mudanças de escopo, logout durante requisição, recuperação de conexão, edição de agenda, calendário/paginação, foco, identidade visual e impressão.
4. Consultar advisors e estatísticas agregadas do banco antes de recomendar índices; avaliar plano de consultas representativas em ambiente de teste, sem executar mutações de produção.
5. Separar otimizações de longo prazo (divisão controlador, CSS/JS minificados apenas como artefato, índices, redução de payload, observabilidade) da preparação imediata de domingo. Não prometer ganho de latência sem medição.

Não houve medição no navegador, análise de plano SQL ou alteração do site oficial nesta etapa.