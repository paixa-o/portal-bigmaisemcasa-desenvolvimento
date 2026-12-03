# Fechamento técnico DEV — v4.3.53

## Base e escopo
Interface v4.3.52; servidor reconstruído a partir do RAR original do Apps Script e dos patches 4.3.39, 4.3.40, 4.3.42, 4.3.43, 4.3.44 e 4.3.45. Não foi obtida cópia diretamente da implantação ativa nesta revisão. Nenhuma alteração no servidor, planilha, GitHub remoto ou produção.

## Correções consolidadas
- A interface recusa um histórico com lançamento duplicado, data impossível, quantidade inválida, campo essencial ausente ou valor de comissão diferente da tarifa histórica multiplicada pela quantidade. O servidor permanece autoridade dos valores; nenhuma correção automática é gravada.
- Mudança de filtros PDF invalida a prévia antiga. O RH não oculta a prévia do setor ao abrir a mensagem de e-mail. A impressão direta permanece; o histórico inteiro, e não apenas dez linhas, é usado no PDF e no Excel.
- Validação de campos paginados revela o primeiro campo inválido; mantém a página de até dez itens. A paginação continua local, exceto seletores e documentos impressos, que permanecem completos.
- Mantém fundo branco e cartões uniformes vermelhos na home, tons pastel mais contrastantes internamente. Foco visível e estados de ação ajustados sem bibliotecas externas.
- Confirmações redundantes removidas na revisão anterior permanecem removidas. Cancelamentos, exclusões e ações sensíveis preservados; não repete gravações automaticamente. A resposta incremental possui retorno à consulta integral se a revisão do histórico não coincidir.

## Evidências locais
- 310 verificações JS na regressão regular e 27 na execução adicional em modo incremental (inclui verificações repetidas), mais 13 verificações Python. Total de 350 execuções de verificações na interface, não 350 cenários distintos.
- 109 verificações das seis revisões do Apps Script (12+13+15+23+26+20), com dependências simuladas, sobre o servidor reconstruído. Sem teste conectado à planilha.
- Chromium: menu desktop e celular; cores do painel administrativo; 25 linhas do relatório, duas páginas PDF com conteúdo; canhoto A4 em uma página, duas vias, chamada direta de impressão simulada e limpeza após fechamento; validação nativa em lista de 22 campos paginados.
- Excel RH: ZIP e XML íntegros, linhas completas da amostra, texto semelhante a fórmula permanece texto. Não foi aberto no Excel instalado.
- Validação estática e artefato DEV: 59 arquivos públicos, 57 recursos no cache. Não simula o serviço real nem garante velocidade.

## Aceite operacional (um ciclo curto)
1. Publicar apenas no repositório DEV, conferir versão 4.3.53 no rodapé e execução verde do GitHub Actions.
2. Login Admin e Operador: conferir acesso de cada perfil, abrir administração, atualizar e conferir que a consulta funciona; o erro ocasional anteriormente relatado não foi reproduzido nem resolvido na API real.
3. Fazer duas entregas fictícias, conferir tarifa, quantidade, comissão, histórico e ausência de duplicidades. Testar a paginação e uma edição autorizada.
4. Criar devolução fictícia, concluir, criar estorno, verificar que devolução não pode ser reaberta/editada/cancelada; cancelar estorno permitido, conferir liberação e histórico. Não finalizar financeiramente um estorno que precise ser cancelado.
5. Imprimir canhoto e PDF do setor; alterar o filtro e gerar novamente; conferir todas as linhas. Baixar Excel do RH e conferir total com o PDF sob filtros equivalentes. Não enviar mensagens nem efetuar pagamento no DEV.
6. Conferir cadastro fictício e acesso de motorista, campos obrigatórios e listas no celular. Registrar só falhas bloqueadoras.

## Bloqueadores de produção
- Não foram fornecidos o repositório atual PROD nem o Apps Script PROD; não trocar endpoints, configurações ou remover avisos DEV nesta versão. O módulo Produção está indisponível no DEV; não foi homologado.
- Preservar históricos e configurações de produção, backup da planilha e dos códigos, testar restauração, validar permissões, isolamento DEV/PROD e a política de tratamento de dados pessoais. CPF/telefone no DEV continuam restritos a marcadores fictícios.
- Confirmar autenticação e acesso dos entregadores para uso real; o acesso simplificado por nome/chapa é simulação DEV, não autenticação para dados reais.
- Riscos já conhecidos: cache de permissões por até 60 segundos para alterações diretas na planilha; uma falha entre gravação e auditoria direta pode deixar evento ausente; latência variável do Apps Script; fila persistente não implementada. Nenhuma garantia de prevenção absoluta de duplicidades em reenvios manuais de operações com resultado indeterminado. Conferir a lista antes de repetir.
- Obter aceite operacional e financeiro após comparar os dados reais no ambiente apropriado. Preparar a transição em uma única entrega; não publicar o pacote DEV sobre produção.
