# Consulta pública de solicitações — DEV

Emissão explícita por funcionário autorizado na janela de detalhes ou WhatsApp. Código aleatório de 122 bits, validade de 180 dias, revogado por exclusão ou alteração da identidade da solicitação. Link usa fragmento e não registra o código no endereço após leitura. API isolada com resposta de campos permitidos, sem observações ou dados internos. Limites de 20 consultas por origem e 300 globais por minuto; origem é best effort, limite global independe do cabeçalho. Não há CAPTCHA nesta etapa. A página não usa login, sessão ou cache de dados. Homologação apenas com dados fictícios ou autorizados. Produção não alterada. A emissão na prévia WhatsApp acrescenta o link ao texto, sem envio automático. Se uma conversão substituir o registro, poderá ser necessário emitir novo código.

## Consulta manual (v2)

O cliente informa exclusivamente o protocolo original DEV/TRC/EST, sem CPF. Após liberação por funcionário, o protocolo sequencial retorna apenas tipo e situação; detalhes mascarados continuam exclusivos do link individual aleatório. Não é necessário comunicar um segundo código. A validade e a invalidação por alteração de identidade permanecem. Registros não liberados não são consultáveis. O limite global e por origem é compartilhado pelos dois caminhos.
