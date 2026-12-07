# Produção — fase 5: prévia e confirmação pelo servidor (gravação bloqueada)

## Referência e isolamento
Ativo v6.0.10: 8d7208536be86b2fa7d935dae517d2cf75227a46. Desenvolvimento publicado v6.0.10: 69518ba7f1bdca196480dc02225e69a25b4d9651. Mudanças restritas ao projeto experimental e à branch candidata.

## Implementação
- O normalizador preserva observação e motivos de corte/ajuste, além de preço unitário com até quatro decimais. Observações podem conter dados pessoais incidentais: restringir ao uso operacional, não registrar em logs.
- Migração `producao_importar_servidor_v1`: RPC de gravação acessível somente ao proprietário e service_role, nunca anon/authenticated. Revalida sessão existente e válida vinculada ao operador, perfil admin ativo, ação gerenciar_usuarios, lojas e confirmação EXP. Mantém bloqueios de linha durante a transação e deriva a autoria do cadastro. Chama a função de persistência interna; não expõe tabelas.
- Edge `bigmais-producao-dev`, versão 1, ACTIVE, verify_jwt=true, instalada apenas no projeto experimental. Origem autorizada paixa-o.github.io, guarda de URL do projeto, validação do JWT pelo Auth e contexto de acesso pelo banco. Usa a mesma projeção CSV da interface. Limite de 10 MiB somados para os bytes dos arquivos, 14 MiB para o envelope JSON/Base64; os arquivos originais medem cerca de 7,31 MB somados.
- Prévia: calcula SHA-256 dos bytes no servidor, normaliza novamente, confirma escopo e revisão, retorna apenas resumo e prova temporária HMAC-SHA256 vinculada à sessão, operador, ambiente, revisão e ambos os hashes, com validade de 10 minutos. Usa chave secreta existente no ambiente Edge, sem expor ou registrar credenciais.
- Confirmação implementada no handler, porém a entrada implantada fixa gravacao:false e rejeita confirmar com HTTP 423. Não alterar esse parâmetro antes de ensaios integrados e revisão da política de atualidade dos arquivos.
- A interface candidata compara resumo, revisão e hashes locais com os do servidor; informa explicitamente o envio temporário dos CSVs ao projeto experimental, não grava pedidos, não conserva arquivos em storage do navegador, cancela requisição ao fechar ou sair. A interface ainda não foi publicada.

## Verificações
- Teste SQL salvo em `supabase/producao/testar-importar-servidor-v1.sql` e executado com dados fictícios: gravação/autoria, reenvio, sessão inexistente, sessão de outro usuário, confirmação de ambiente incorreta, loja inválida e conta inativa. Dados e inativação revertidos.
- 16 cenários automatizados com o código do handler recuperado do GitHub e APIs/WebCrypto simulados (não são teste de criptografia real ou HTTP implantado): prévia, confirmação bloqueada, conteúdo/sessão/revisão alterados, confirmação EXP exigida, confirmação simulada, prova expirada, origem, acesso, escopo, revisão concorrente, arquivos idênticos e Base64 inválido; projeção de observações e motivos conferida. Sintaxe JS dos dois arquivos da interface conferida.
- Pós-deploy: três arquivos da Edge correspondem integralmente ao código candidato (somente o caminho de importação do normalizador é ajustado no empacotamento). Nenhuma função de Produção criada no ativo. ACL confirmada; seis tabelas de Produção vazias. Advisor mantém alerta de SECURITY DEFINER autenticado na RPC de contexto anterior; novo adaptador não concede EXECUTE a authenticated.
- Nenhum arquivo real foi enviado à Edge nesta etapa. O ambiente local não conseguiu resolver raw.githubusercontent.com para baixar os fontes diretamente; testes do handler foram realizados no código recuperado pelo conector, com simulações.

## Pendências de liberação
Ensaio HTTP com sessão real autorizada no desenvolvimento, teste no navegador/celular, teste de volume com lote representativo fictício e confirmação real com rollback/isolamento. Revisar tempo de processamento e limites do plano Free, prova de atualidade dos relatórios e reconciliação de SKUs repetidos. Publicar a interface de prévia antes da gravação, manter confirmação desligada até aprovação. Não publicar no ativo.
