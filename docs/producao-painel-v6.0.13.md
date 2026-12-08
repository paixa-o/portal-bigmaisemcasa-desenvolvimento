# Produção — v6.0.13: painel inicial de consulta

Referência ativa: v6.0.10 / 8d7208536be86b2fa7d935dae517d2cf75227a46. Base experimental v6.0.12 / 8c890111c70846ac818298149544ca8c538c1e07. Homologação anterior aprovada na interface em 08/12/2026: lotes 15 e 16; 2 pedidos, 3 itens, 3 eventos; ajuste SKU 1355 confirmado.

## Escopo
- Cartão Produção abre painel de leitura; botão Importar pedidos abre o importador já homologado. Estilos do portal preservados. Fechamento e logout descartam a consulta.
- Indicadores dos resultados filtrados, loja, situação da origem, modalidade, previsão inicial/final, turno, busca por pedido/ERP, paginação de 50, detalhes dos produtos (SKU, departamento, unidade, quantidade original/atual, preço, alterações e observações).
- Sem atribuição de funcionário, alteração de status, cálculo de produtividade, prioridade, expedição ou integração com coletor nesta versão. A elegibilidade por status da origem é provisória, não uma regra definitiva do setor. As próximas decisões devem refletir o fluxo real apresentado pelo responsável.
- Somente pedidos fictícios dos pares autorizados. Não ampliar para dados reais sem aprovação. Administrador ativo com sessão válida, escopo de loja conferido no servidor. Edge v3 mantém a confirmação restrita aos mesmos hashes; RPC painel apenas postgres/service_role, sem grants às tabelas.

## Verificação
Consulta SQL testada: resumo, filtros combinados, detalhe e quantidade ajustada, resultado vazio, paginação, bloqueio de sessão inválida e pedido inexistente. Primeiro teste encontrou alias ausente na agregação; corrigido por migração complementar, teste completo aprovado. Dados preservados. Edge implantada apenas no DEV com JWT obrigatório, código conferido; advisor sem alerta novo específico do painel, alerta anterior na RPC de contexto permanece. Sintaxe dos módulos conferida, teste integrado navegador/celular e regressão do importador pendentes. Versão candidata atualiza referências/cache; publicação somente no DEV.

## Próximas definições
Ajustar conforme a mecânica do setor (organização por loja/turno/rota, ordem de separação, distribuição, conferência, substituições/cortes, coleta e indicadores). Não fixar regras operacionais até conhecer a prática real. Testar com os dois pedidos fictícios existentes; não é necessário importá-los novamente.
