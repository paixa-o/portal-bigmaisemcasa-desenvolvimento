# Serviços oficiais — candidato bloqueado, 11/12/2026

Gerador local prepara os dois serviços novos fora do repositório, sem deploy ou segredo. Fonte DEV do handler produção e consulta cliente coincide com a fonte implantada verificada; o normalizador CSV do repositório difere do implantado, precisa de comparação funcional antes da liberação. O arquivo index.ts implantado utiliza import relativo local; o gerador reproduz esse empacotamento.

Produção: somente URL oficial, CORS nos dois domínios GitHub Pages oficiais, bloqueio por BIGMAIS_PRODUCAO_OFICIAL_ATIVA=sim, gravação de importação separada por BIGMAIS_PRODUCAO_GRAVACAO_ATIVA=sim, prova HMAC vinculada ao ambiente oficial. Não configurar flags antes de todos os gates. Conta comum mantém padrão original; exceção administrativa exige BIGMAIS_ADMIN_EMAIL_OFICIAL configurado privadamente e confirmação do contexto v2 como administrador pelo banco. Não estende a exceção ao coletor. Os campos legado piloto_real/homologacao permanecem. A guarda de modo para as operações do coletor ainda precisa ser validada dentro de todas as RPCs; o bloqueio global do serviço não substitui autorização SQL. A lista de hashes de pares fictícios continua somente para rejeição, nunca para autorizar. O nome legado EXP de confirmação continua por compatibilidade. Não enfraquecer JWT, escopo, limites, prova e reenvio.

Consulta pública: mantém protocolos simplificados e links individuais, preserva RPC que limita requisições e define resposta. CORS explícito, sem cache, limite de corpo, timeout, bloqueio de redirecionamentos e flag BIGMAIS_CONSULTA_OFICIAL_ATIVA=sim; verify_jwt=false por finalidade pública. Cabeçalho de IP utilizado pelo código original precisa de verificação da infraestrutura; CORS não é controle de acesso para clientes não navegador. Manter limite global e por origem e rever privacidade da consulta por protocolo. A função usa a chave de serviço apenas em execução no servidor. Nenhum segredo foi lido ou incluído no gerador.

**Ampliação do inventário:** foi localizado bigmais_consulta_privada (3 tabelas e 3 funções, ausente no oficial). Os totais anteriores 47 tabelas/212 funções referiam-se ao esquema bigmais_exp e wrappers public.bigmais_exp_*. Não incluem essa estrutura privada. Não copiar códigos, limites de teste nem eventos fictícios. Revisar triggers, grants, RLS e dependências desse esquema antes de liberar a consulta. A migração não está pronta. Testes Node usam transporte simulado, não Deno/Supabase real. A geração de arquivos não habilita serviços.

## Evidência de validação

Execução 48735986134 concluída com sucesso: 4 testes específicos do gerador/handlers e 346 testes gerais, sem falhas nem ignorados. A comparação complementar do normalizador mostrou igualdade após remoção de espaços e quebras de linha; a única diferença identificada por linhas foi a formatação de uma chamada Error. Isso não substitui a homologação de importação real.

Esquema privado de acompanhamento, conferência de catálogo (somente leitura):

| Tabela | RLS | Acesso direto anon/authenticated |
| --- | --- | --- |
| eventos_solicitacao | Sim | Não |
| limites | Sim | Não |
| protocolos | Sim | Não |

Funções internas: consultar(text,text), EXECUTE service_role; emitir(text), EXECUTE authenticated; registrar_evento_solicitacao(), sem EXECUTE para os três papéis API examinados. Todas SECURITY DEFINER; nenhuma executável por anon. A migração deve preservar essa separação, verificar USAGE do esquema, caminho de pesquisa, validação de emissão por usuário/loja, projeção das respostas simplificada e individual, limite global/por origem e triggers. Não copiar dados do esquema DEV. Os totais da comparação estrutural devem ser ampliados em três tabelas e três funções internas, sem confundir com os wrappers públicos já contados.

O bloqueio BIGMAIS_PRODUCAO_GRAVACAO_ATIVA é exclusivamente de confirmação de importação, não bloqueia todas as mutações de produção; BIGMAIS_PRODUCAO_OFICIAL_ATIVA permanece desativado até aceite integral. Nenhuma flag foi configurada. Não implantar com dependências incompletas.
