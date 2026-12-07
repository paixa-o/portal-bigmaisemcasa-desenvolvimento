# Produção — fase 2: normalização e prévia dos pedidos

## Referência e isolamento
- Ativo: v6.0.10, commit 8d7208536be86b2fa7d935dae517d2cf75227a46.
- Desenvolvimento publicado: v6.0.10, commit 69518ba7f1bdca196480dc02225e69a25b4d9651.
- Esta branch parte do desenvolvimento publicado. Nenhuma mudança no ativo, nas rotas existentes ou na publicação atual.
- As seis tabelas da base central de pedidos existem no Supabase experimental e permanecem vazias após os testes.

## Módulo
`producao/importador-csv.mjs` exporta `prepararImportacao(completo, rotas)`. Recebe dois textos UTF-8 CSV separados por ponto e vírgula; aceita BOM, CRLF/LF, aspas escapadas e campos com quebras de linha. Valida cabeçalhos, cardinalidade das linhas, lojas, identificadores, status, datas, horários, valores, quantidades e coerência dos cabeçalhos. Cruza loja + pedido; mantém códigos como texto e decimais como strings para futura persistência exata. Bloqueia lote ambíguo sem tentar corrigir silenciosamente.

## Validação realizada
- 10 testes sintéticos (positivo e 9 rejeições), aprovados na mesma função.
- Código local conferido com o blob Git 148d5010afaede8e26e6a758ad028d73c45bef23, sintaxe Node 22 aprovada.
- Execução do módulo idêntico sobre os dois CSVs originais: 884 pedidos, 19.475 linhas, 743 loja 9, 141 loja 8, 733 entregas e 151 retiradas; 58 pedidos potencialmente elegíveis (43 pagamento autorizado + 15 em separação), 1.399 linhas desses pedidos. Todos os pedidos cruzados.
- Nenhum CSV real, CPF, telefone, endereço ou nome de cliente foi versionado. Nenhum registro de pedido gravado.

## Limites e próximas etapas
- É uma prévia técnica, ainda sem interface de upload e sem persistência. O retorno normalizado é interno, não deve ser disponibilizado a quem não tenha autorização.
- A elegibilidade atual é uma regra preliminar para separação: pagamento autorizado ou em separação. Não equivale a autorização para concluir pedido nem substitui o controle de status da origem.
- Chave provisória de item por SKU dentro do pedido só é válida enquanto o SKU for único; duplicidade bloqueia a prévia. Antes de persistir, implementar reconciliação estável, inclusive itens cortados, substituídos, ajustados e adicionados.
- Campos de observações, motivos de ajuste/corte e nome do cliente ainda não integram a projeção normalizada. Definir necessidade e minimização antes da gravação; não perder campos operacionais exigidos pelo coletor.
- Implementar identificação SHA-256 dos arquivos, importação idempotente, transação/controle concorrente, escopos de loja e permissões de importação, histórico de mudanças, associação ao catálogo por SKU e prévia visual coerente com o portal. Não alterar permissões gerais nem expor as tabelas.
- Testar persistência em lote fictício e reimportação antes de disponibilizar a interface. Arquivamento Drive e política de retenção são etapas posteriores; nenhuma exclusão automática.

## Reproduzir localmente
Com Node.js 22 e os arquivos locais, executar:
```js
import { readFileSync } from "node:fs";
import { prepararImportacao } from "./producao/importador-csv.mjs";
const dados = prepararImportacao(readFileSync("Completo.csv", "utf8"), readFileSync("Rotas.csv", "utf8"));
console.log(dados.resumo);
```
Não imprimir `dados.pedidos` em logs públicos.
