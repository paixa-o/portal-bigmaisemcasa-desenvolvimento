# Conferência das Edge Functions DEV

08/12/2026. Sete funções ativas. O inventário registra versões, configuração verify_jwt e hash de implantação. Primeiro acesso: igualdade exata com a referência dev21; produção: handler idêntico e index.ts diverge apenas no caminho de importação para o pacote implantado. Importador CSV possui diferença textual; 384 combinações sintéticas comparadas diretamente entre o código recuperado do servidor e o repositório, com igualdade integral do JSON de retorno ou mensagem: 90 aceitas, 294 rejeitadas. O teste de regressão preserva aceitação, mensagens e estrutura mínima, não os retornos integrais. Não houve deploy, chamadas HTTP ou alteração de dados. As outras cinco funções requerem revisão de fonte e autenticação; verify_jwt=false não é automaticamente falha, mas exige autenticação adequada na função quando aplicável. A implantação ativa não prova segurança.

[Inventário das funções](auditoria-edge-dev.json) · [Cenários sintéticos](cenarios-importador-dev.json).

## Complemento

As cinco funções restantes foram inspecionadas estaticamente em [revisão de segurança](revisao-edge-seguranca-dev.md). Os testes efetivos de autenticação, autorização, recuperação e integração permanecem abertos.
