# Formatação conservadora do controlador

Referência: 3ed329c. Seis funções de consulta e atualização foram reformatadas, sem mudança de caracteres não brancos: `page`, `runQuery`, `minPage`, `entQuery`, `refreshAfterWrite` e `updateNewFields`. Preservadas as mensagens, parâmetros, chamadas e ordem de execução. O teste de referência verifica igualdade sem espaços e sintaxe dos seis trechos; não substitui análise semântica e homologação.

Antes: {"linhas":1815,"longas":346,"maior":5189}. Depois: {"linhas":1960,"longas":339,"maior":5189}.

O workflow independente `diagnosticar-controlador.yml` roda Prettier 3.6.2 com `--debug-check` e somente gera candidato se passar também por `node --check` e segunda passagem do formatador. A fonte original não é reescrita. O relatório e os diagnósticos são artefatos privados do fluxo GitHub conforme acesso ao repositório, não integram o pacote público. Uma falha no diagnóstico não deve bloquear a publicação normal, nem autoriza aplicar a formatação rejeitada. Nenhuma alteração de banco ou produção.

## Formatação integral

O diagnóstico 48181698619 aprovou a comparação sintática do Prettier, a sintaxe Node e a segunda passagem. O candidato foi integrado por blob Git idêntico ao artefato verificado localmente; relatório em relatorio-formatacao-controlador-integral.json. A transferência temporária foi removida do workflow. O teste anterior de igualdade sem espaços foi substituído por verificação da sintaxe integral e hashes dos seis fluxos no candidato aprovado, pois Prettier também modifica pontuação não semântica. A referência anterior permanece no histórico Git. A aprovação da publicação e a homologação real continuam necessárias.
