# Produção — v6.0.12: gravação de homologação

## Referência
Ativo v6.0.10: 8d7208536be86b2fa7d935dae517d2cf75227a46. Desenvolvimento anterior v6.0.11: b4bd4c93aa2ee81712962d460b76742c126761af. A prévia pequena e a de 884 pedidos/19.475 itens foram aprovadas pelo usuário. A gravação do lote grande em SQL foi testada com rollback (5,684 s), não pela interface.

## Escopo da liberação
Somente dois pares de arquivos fictícios, identificados pelo SHA-256 dos bytes exatos, podem ser confirmados; outros arquivos mantêm prévia sem gravação. Edge v2, JWT obrigatório, e RPC de homologação service_role-only. Revogado EXECUTE do service_role no adaptador de gravação genérico; o proprietário da função de homologação chama o adaptador internamente. A autorização, sessão, escopo, prova de prévia e transação continuam validados. Não é liberação para dados reais. Não modificar os arquivos autorizados, nem aceitar outros hashes por conveniência.
- Inicial: Completo-teste-6.0.11.csv + Rotas-teste-6.0.11.csv. Dois pedidos fictícios, três linhas.
- Ajuste: Completo-ajuste-teste-6.0.12.csv + Rotas-ajuste-teste-6.0.12.csv. Mesmos pedidos; quantidade do SKU 1355 passa de 2 para 1, total do pedido de 8,99 para 6,99. Exige lote inicial concluído.
- Reenvio do inicial após ajuste retorna o lote original sem reverter a atualização.
- Resultado mostra ID de lote, responsável, horário de Brasília e totais de novos/alterados/inalterados. Histórico de lotes de homologação exige administrador ativo e sessão válida; não expõe pedidos de clientes.

## Testes
SQL testar-homologacao-gravacao-v1.sql aprovado: rejeição de hash externo e ajuste fora de ordem, cadastro, reenvio, atualização, reenvio antigo, histórico, rejeição de sessão inválida. Dados fictícios temporários revertidos; tabelas vazias antes da homologação. ACL conferida no desenvolvimento; funções inexistentes no ativo. Sintaxe JS da interface conferida; validação integrada HTTP de confirmação e tela ainda pendentes. O alerta SECURITY DEFINER da RPC de contexto anterior permanece sujeito a revisão. O teste de celular e a política de atualidade de CSV real também continuam pendentes.

## Roteiro manual
1. Na v6.0.12 experimental, administrador valida e confirma o par inicial: 2 novos, 0 alterados, 0 inalterados.
2. Revalida e confirma o mesmo par: reenvio reconhecido, sem novo lote.
3. Valida e confirma o par de ajuste: 0 novos, 1 alterado, 1 inalterado.
4. Consulta histórico: dois lotes concluídos. Banco esperado: 2 pedidos, 3 itens, 3 eventos de histórico. Reenvio não gera duplicação.
5. Antes de habilitar dados reais, revisar regressões, segurança, atualidade, tratamento de ambiguidades e preservar/remover fictícios de modo controlado. O ativo não será modificado.
