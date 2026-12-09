# Consulta pública de solicitações — DEV

Emissão explícita por funcionário autorizado na janela de detalhes ou WhatsApp. Código aleatório de 122 bits, validade de 180 dias, revogado por exclusão ou alteração da identidade da solicitação. Link usa fragmento e não registra o código no endereço após leitura. API isolada com resposta de campos permitidos, sem observações ou dados internos. Limites de 20 consultas por origem e 300 globais por minuto; origem é best effort, limite global independe do cabeçalho. Não há CAPTCHA nesta etapa. A página não usa login, sessão ou cache de dados. Homologação apenas com dados fictícios ou autorizados. Produção não alterada. A emissão na prévia WhatsApp acrescenta o link ao texto, sem envio automático. Se uma conversão substituir o registro, poderá ser necessário emitir novo código.

## Consulta manual (v2)

O cliente informa exclusivamente o protocolo original DEV/TRC/EST, sem CPF. Após liberação por funcionário, o protocolo sequencial retorna apenas tipo e situação; detalhes mascarados continuam exclusivos do link individual aleatório. Não é necessário comunicar um segundo código. A validade e a invalidação por alteração de identidade permanecem. Registros não liberados não são consultáveis. O limite global e por origem é compartilhado pelos dois caminhos.

## v3 — acompanhamento automático

Todos os protocolos existentes e novos têm consulta simplificada automática (tipo, status e horários, sem dados pessoais). O link completo é gerado automaticamente ao abrir detalhes ou prévia WhatsApp, sem controles duplicados. Na prévia normal, o telefone cadastrado é utilizado e o envio permanece manual; em DEV há confirmação de destinatário autorizado ao abrir WhatsApp. Comprovantes PDF conservam o fluxo de teste próprio. Datas e horários são obtidos do registro e dos eventos autorizados de auditoria; não há estimativa para eventos sem histórico. O link individual mantém a validade de 180 dias.

## v4 — link na mensagem

Prévia WhatsApp de devoluções, trocas e estornos e mensagem do comprovante PDF incluem o endereço individual em linha própria, antes da despedida. Se a emissão falhar, a mensagem inclui o endereço de consulta simplificada e orienta a usar o protocolo original; a indisponibilidade do link completo é informada ao operador. Nenhum envio automático.

## Histórico transacional de eventos (2026-12-09)

O banco registra automaticamente INSERT, UPDATE real e DELETE de solicitações, com hora do servidor (`timestamptz`), protocolo, identificador do registro, estado anterior/novo, colunas alteradas (sem valores pessoais) e ator autenticado quando disponível. Eventos de importação não são confundidos com abertura histórica. A consulta pública utiliza somente abertura e transições de estado, em horário America/Sao_Paulo, com recuperação da auditoria anterior quando vinculada ao protocolo e, para estornos concluídos, do comprovante registrado quando não houver conclusão auditada. Não inventa datas; registros sem evidência permanecem identificados como históricos incompletos. Leitura, cópia ou abertura do WhatsApp não equivalem a envio confirmado. O histórico privado não concede acesso direto aos perfis anon/authenticated.

## v5 — compartilhamento opcional do link (2026-12-09)

A regra v4 de inserção automática na mensagem foi revogada. Mensagens de WhatsApp e comprovante preservam o texto operacional, sem URL, convite ou referência à consulta por link, inclusive quando a emissão do endereço individual falhar. O endereço individual permanece disponível em detalhes, prévia de WhatsApp e comprovante, com botão separado Copiar link. A página pública, a consulta simplificada automática, a validade e proteção dos links e o histórico de horários permanecem inalterados.
