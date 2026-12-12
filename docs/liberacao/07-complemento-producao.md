# Complemento de funções de Produção e dependências — 12/12/2026

As nove funções anteriormente excluídas foram extraídas e tiveram hashes comparados à matriz original. Removido o predicado alternativo de lotes fictícios, mantendo o predicado de modo real e o marcador oficial definido no bloco 05. Na exigência de designação, modo não real é negado; no coletor, retirados catálogo sintético, correspondência especial de etiquetas fictícias e exceção por loja de teste. Preservados demais predicados, validações de loja, sessão, estados, quantidade, dígito verificador, sugestão e execução. Filtros textuais confirmaram ausência de hashes fixos de teste e marcadores DEV nas nove funções. Não houve compilação PostgreSQL ou teste funcional. Não garante rejeição de todo CSV artificial.

Agora há rascunhos das 134 funções, não aprovação de promoção: 125 no bloco 06 e 9 no 07. Cada função ainda exige revisão semântica e validação das dependências. Não executar rascunhos numericamente. Travas e ROLLBACK intencionais.

Complemento estrutural: 17 triggers novos, 0 comuns divergentes; 1 views novas, 0 comuns divergentes, de 1 DEV e 0 oficial. Views não incluídas como DDL neste bloco, pois exigem ordem de criação, controle de acesso e revisão de definição. Triggers novos extraídos, estado original registrado; somente instalar após tabelas, funções e backfill revisados. Sem alteração de banco.

Backup recuperável ainda não confirmado. Não executar em produção até backup e ensaio isolado. Nenhum dado real exportado; não armazenar dumps ou credenciais em GitHub.
