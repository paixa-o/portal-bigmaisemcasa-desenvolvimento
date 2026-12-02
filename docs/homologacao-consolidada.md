# Homologação consolidada — Portal Bigmais em Casa

Base v4.3.29 → v4.3.31, incluindo todas as alterações da v4.3.30 ainda não instalada. O pacote de front-end contém a base reconstruída; somente os arquivos da lista explícita são publicados. O pacote de Apps Script contém arquivos alterados e uma referência completa. Não é uma versão candidata a produção.

## Entregue nesta consolidação

- Registro auditável de simulação de comunicação por canal, sem marcar envio real. Mantém invalidação quando o registro muda.
- Criação e conferência de até 20 itens, com canhotos em pares de vias agrupados de cinco em cinco, aviso DEV e numeração. O limite continua menor que o limite interno de 200.
- Campos individuais de endereço de teste visíveis, motivos de teste complementares, motivo/observação controlados no estorno, atalho para valor integral. Nenhum campo livre de cliente foi liberado.
- Fechamento global de competências de teste por Admin, com resumo do servidor, revisão, hash das linhas, auditoria e bloqueio de alterações de lançamentos no mês. A verificação usa dados já lidos e uma propriedade privada; não cacheia permissões. Detecta divergência de conteúdo quando o Admin consulta o painel, mas não impede edição direta da planilha nem constitui transação atômica. Sem reabertura pela interface. O limite de registro de competências e a política de fechamento são provisórios.
- Uma única conferência do Apps Script: `conferirConsolidacaoDev`. Executa 17 grupos internos e verifica os cabeçalhos das 12 abas DEV, sem gravar nem fechar competências. Não exige reinstalação dos arquivos inalterados.

## Critérios da homologação geral (um ciclo consolidado, não uma série de instalações menores)

| Área | Evidência que falta / decisão necessária |
| --- | --- |
| Equivalência visual | Comparação lado a lado com o portal original nas resoluções de trabalho e nos celulares; validar navegação em formulários/modais, impressão, PWA e preferências de layout. A versão ainda não é réplica integral. |
| Solicitações | Campos reais de nome/CPF/telefone, endereço e CEP; motivos/observações livres com validação, minimização de dados e proteção contra fórmula/injeção; decidir integração CEP e o limite definitivo de itens. Não importar clientes reais ao DEV. |
| Estornos | Política de correção e reversão, perfil financeiro, conciliação de valores com ERP e autorização de pagamento. Não tratar fechamento ou confirmação DEV como pagamento/entrega real. |
| Entregas | Vínculo explícito de entregadores a lojas, CPF/telefone por necessidade, observações livres, ajuste financeiro pós-fechamento e preservação dos lançamentos. Validar fechamento por competência ou loja conforme regra do RH. A política global desta versão é só de teste. |
| Comunicações | Revisar destinatários e conteúdo, autorização para envio externo, confirmação real auditável. Nenhum envio automático em DEV. |
| Histórico | Inventário privado, cópia de segurança e validação de IDs/protocolos/JSON, datas, lojas e tarifas da planilha de produção; mapear registros não conformes sem descartá-los. Não copiar hashes legados para o novo sistema sem verificação; plano de emissão de códigos e revogação. Não há migração real executada. |
| Segurança | Separar origens DEV/PROD, revisar acesso ao GitHub, implantações antigas, compartilhamento da planilha, retenção, limites de propriedades/sessões e abuso de autenticação. Confirmar todas as rotas, permissões e isolamento em ambiente real. |
| Desempenho | Medir P3 e consultas dos módulos com volume representativo de dados fictícios, inclusive histórico amplo. Ainda não há medição real desta consolidação. |
| Continuidade | Backups, ensaio de restauração/rollback, plano de corte, aceite explícito da equipe e do responsável financeiro antes de trocar a produção. |

## Testes locais desta entrega

17 grupos de verificações internas (432 verificações aprovadas), testes de integração de fechamento e comunicação com serviços simulados; 202 testes de front-end incluindo 13 de infraestrutura; validação estática e lista de publicação de 57 arquivos, 55 recursos de cache. Não foram executadas gravações no Google nem teste no navegador implantado. Os novos canhotos multipágina foram verificados por DOM simulado, não por impressão física nem renderização de PDF nesta entrega.

Após o único ciclo de instalação, centralizar o feedback em uma homologação geral; as correções necessárias devem ser reunidas em uma versão candidata, não publicadas individualmente. Migração só depois da aprovação dos bloqueadores. 


## Ajustes de experiência — v4.3.32
Base instalada confirmada: v4.3.31. Preferências do usuário: atualização parcial das solicitações, modal de criação, produtos imediatamente após dados da solicitação, edição de entregas em modal e lançamento inline inspirado no HTML/CSS original. Após confirmar a gravação e atualizar a consulta, mantém data e loja e volta ao campo de pesquisa. Quantidade não provoca gravação automática. Os campos de autor e observação permanecem sob controle do servidor; não há campos livres reais. A equivalência visual integral dos demais módulos continua pendente.


### v4.3.33 — Agilidade
Os tempos reais informados foram 40,96 s em Solicitações e 33,48 s em Lançamentos. Medir três consultas em cada tela com a versão 4.3.33, anotando total e servidor, e conferir as gravações sem confirmação. A meta de até 3 s ainda não foi demonstrada. Não publicar em produção. As consultas ainda leem as abas completas; a resposta após escrita reaproveita as linhas já lidas. Para segurança, dados são limpos ao ocultar a página ou perder sessão. Política provisória de 12 caracteres somente DEV. A API ainda é pública na internet, embora o uso seja interno.
