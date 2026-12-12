# Registro de implantação antecipada v7.0.0 — 12/12/2026

O responsável autorizou seguir sem backup integral e dispensou o ensaio integral em PostgreSQL isolado. A dispensa não equivale a um teste aprovado e não resolve dependências ainda ausentes da migração.

## Implantação realizada

No projeto oficial, foram criados os serviços bigmais-producao (v1, verify_jwt=true) e bigmais-consulta-cliente (v1, verify_jwt=false). Ambos possuem entrypoint de manutenção que responde 503, sem chamadas ao banco, sem credenciais e sem possibilidade de ativação por flag. A consulta posterior ao deploy confirmou status ACTIVE e somente index.ts no artefato implantado; os handlers candidatos permanecem na preparação, e precisam ser implantados juntamente com seus entrypoints operacionais após a migração.

Os cinco serviços anteriores foram preservados nas mesmas revisões. Nenhum registro operacional, grant, flag, schema ou arquivo publicado do portal foi alterado nesta rodada.

## Sequência restante

1. Gerar a migração executável completa, incluindo reconciliações, cargas de configuração necessárias, grants explicitamente autorizados e adaptação das dependências do modo experimental. Não transformar os ensaios em migração apenas trocando ROLLBACK por COMMIT.
2. Aplicar a migração oficial com controles transacionais e verificações de integridade. O ensaio isolado está dispensado; conferir resultado da execução real.
3. Implantar os handlers operacionais dos dois serviços novos e a atualização compatível de primeiro acesso; definir flags e verificar autenticação e escopo.
4. Publicar a versão no repositório pessoal de produção, preservando a sincronização automática, e homologar no portal oficial.

Não houve autorização para copiar dados de usuários ou pedidos experimentais. Nenhuma credencial foi exportada.
