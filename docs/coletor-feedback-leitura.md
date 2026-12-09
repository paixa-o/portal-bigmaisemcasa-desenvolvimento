# Feedback de leitura no coletor — DEV

Retorno sonoro e tátil habilitado por padrão em cada abertura do coletor, com opção Som/vibração para desativar. Código reconhecido e com pendência: tom curto agudo e vibração curta; código inválido, ausente, ambíguo ou sem pendência: dois tons graves e duas vibrações. Busca de substituto recebe o mesmo retorno pelo resultado confirmado. Não sinaliza leitura vazia ou ação bloqueada; sucesso significa identificação, não baixa gravada. Web Audio e Vibration API são opcionais e falhas não afetam a operação. Áudio gerado localmente, sem mídia ou internet; consulta de substituto permanece sujeita à disponibilidade do catálogo offline. A opção é da sessão da interface, sem armazenamento de credenciais. O hardware pode emitir seu próprio bipe independentemente da página. Cache estático atualizado sem alterar fila, banco ou permissões. Teste no dispositivo físico permanece necessário.

## Ajuste de retorno

Bipe triangular de 1800 Hz com envelope curto e volume ampliado; erro com dois tons descendentes. Vibração de 180 ms no sucesso e dois pulsos de 220 ms no erro. Botão de teste chama a API diretamente durante o toque e informa se a solicitação foi aceita pelo navegador (não confirma o motor físico). O teste não altera pedidos e devolve o foco à leitura. Equipamentos sem suporte à Vibration API devem usar a configuração nativa do fabricante.
