# Conferência de contratos RPC — DEV

Referência 5d0d4a7b2040b787435a4cbc59c2e2f188f9dceb. Consulta somente leitura ao catálogo de funções public.bigmais_exp_*. 102 entradas de catálogo, 61 referências arquivo/função, 59 nomes distintos; 0 referências sem função ou grant esperado.

| Arquivo | Referências | Sem função/grant |
| --- | ---: | ---: |
| global/js/portal-supabase.js | 52 | 0 |
| global/js/servico-supabase.js | 1 | 0 |
| entregas/motorista/motorista.js | 2 | 0 |
| supabase/functions/bigmais-producao-dev/handler.mjs | 6 | 0 |

Papéis esperados: controlador e serviço autenticado; página individual anon; Edge de produção service_role, exceto contexto autenticado. A existência de função e grant é uma condição necessária, não suficiente. Nenhum RPC foi invocado. Evidência individual em [contratos-rpc-dev.json](contratos-rpc-dev.json). Revisar autorização efetiva, escopo, parâmetros e retorno em homologação; não conceder grants automaticamente para corrigir divergências.

## Atualização de 09/12/2026

As 6 referências novas do handler v2 estão registradas como candidatas, sem função/grant ativo no banco, e permanecem desativadas. Total atualizado: 67 referências, 65 nomes, 6 pendências explícitas. A tabela anterior registra a conferência histórica da versão v1. Não instalar nem conceder grants apenas para zerar pendências.

### Instalação parcial de leitura

Contexto, consulta por área e painel v2 instalados no Supabase DEV em migração aditiva `producao_permissoes_leitura_v2_dev`. Grants exclusivos de service_role entre os papéis API confirmados. As três RPCs de histórico, homologação e mutação continuam ausentes. O handler diferencia leitura e escrita v2 e bloqueia as rotas de escrita quando a flag correspondente não está ativa. Não confundir instalação de RPC com liberação ao usuário.

### Gestão delegada

Em 09/12/2026, a RPC de mutação v2 foi instalada no DEV, com grant exclusivo de service_role entre os papéis API. As sete funções internas v2 não têm grants a anon, authenticated ou service_role. A Edge v15 foi implantada com gestão habilitada e importação v2 bloqueada. Catálogo de 38 ações aplicado após aprovação da publicação e ensaios. Permanecem pendentes as duas RPCs de importação e histórico e a homologação prática com login real.

### Catálogo completo

Em 09/12/2026, as RPCs de homologação e histórico v2 foram instaladas com grant exclusivo de service_role entre os papéis da API. O importador interno v2 não possui grant de execução para anon, authenticated ou service_role. A Edge v16 foi implantada com JWT obrigatório e importação delegada limitada aos pares fictícios. O catálogo foi ampliado a 39 ações após ensaio e publicação. Permanecem necessárias a homologação autenticada real, com os CSVs originais, e a associação persistente de escopo a lotes para uma eventual importação operacional. Nenhuma permissão operacional foi concedida automaticamente.

## Complemento de 10/12/2026

[Conferência das 17 novas referências](contratos-rpc-complemento-2026-12-10.md). Verificação de existência e grants de catálogo; testes de autorização efetiva continuam pendentes.

## Complemento de 13/12/2026 — pós-venda

A migração `posvenda_buscar_pedido_real_v1` foi aplicada exclusivamente no DEV. A RPC `bigmais_exp_posvenda_buscar_pedido_v1(p_loja text, p_pedido text)` tem grant somente para authenticated entre os papéis da API. Consulta somente leitura, com sessão ativa e permissões `consultar` e `criar_dev_trc` para a loja. Verificados retorno de pedido real, retorno vazio e rejeição de acesso não autorizado. Teste visual em navegador pendente. O inventário passa a registrar 73 referências, 71 nomes distintos e 0 pendências de função/grant. Nenhuma alteração no ambiente oficial.

## 13/12/2026 — importação de referência de pós-venda

RPC `bigmais_exp_posvenda_importar_referencia_v1(uuid,uuid,text,text,jsonb)` instalada no DEV, execução restrita a service_role, com revalidação de sessão e loja. 72 nomes distintos. Homologação HTTP com CSV real pendente.

## 13/12/2026 — atualização global

RPC `bigmais_exp_atualizar_base_pedidos_v1(uuid,uuid,text,text,bigint,jsonb,text)` instalada DEV, grant service_role. 72 nomes distintos. Importação individual removida do handler.

## Atualização 15/12/2026 — açougue DEV
A Edge de produção usa `bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)` como entrada do coletor, açougue e gestão. Grant EXECUTE somente service_role; a função anterior permanece interna ao fluxo. Consultas verificadas sem alterar pedidos.
