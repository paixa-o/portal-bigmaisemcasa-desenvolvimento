# Comprovantes financeiros e comunicações

Extração de seis validações para `solicitacoes/comprovantes.js`: preparação de estorno, resposta de download e decodificação, documento de mensagem, documento de comunicação, seleção de PDF e confirmação da conclusão. Preservados o limite de 10 MiB, o limite de base64, o tamanho mínimo, a identidade de protocolo e loja, a revisão e o aceite obrigatório. A extensão e o tamanho são verificações locais existentes, não uma inspeção do conteúdo PDF; a validação do servidor permanece inalterada. Nenhuma alteração na gravação, no envio manual de mensagens, na impressão, no banco ou na produção. O módulo integra a publicação e a chave de cache do controlador foi atualizada.

Quatro testes de equivalência comparam respostas, erros, limites e ordem de chamadas com o controlador anterior. A homologação real de upload/download, impressão e comunicações ainda é necessária.
