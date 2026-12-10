# Consolidação técnica — 10/12/2026

Base publicada DEV: 30a0a746b0d683a4ff72e35652cc08e3051ce8ca. Formatação aprovada (344 testes): 880a16594c3d111e84ea53980431aac8bd11d630. Desempenho aprovado (345 testes): a6023b754164b1a296bd692a641ec1403e7e28a7.

A consolidação utiliza as fontes normalizadas não conflitantes, mantém a lógica de desempenho e normaliza novamente os três arquivos compartilhados. O teste de formato incorpora as verificações de ambos os candidatos e um teste adicional de invalidação de prévia de solicitações ao mudar loja/sessão. Nenhum SQL, servidor ou site oficial foi alterado.

A aprovação isolada não substitui a regressão combinada. Não publicar no ambiente oficial antes de 13/12/2026 e da autorização explícita. A homologação visual, o teste real de desempenho, o backup restaurável, os contratos atualizados e o delta SQL permanecem portões separados.

Repositório público: não incluir credenciais, dados pessoais, payloads ou configurações privadas nos relatórios. Preservar a política de sessão e o cache offline do coletor. Não incluir workflows temporários de auditoria no pacote oficial.
