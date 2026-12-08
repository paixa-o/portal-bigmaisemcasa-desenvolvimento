# Consolidação da comunicação de sessão

Quatro requisições anteriormente diretas no controlador foram transferidas para `global/js/servico-supabase.js`: logout de segurança com escopo local (12 s), renovação (30 s), conferência de acesso (15 s) e recuperação (60 s). Preservados endpoints, cabeçalhos, payloads, tratamento de resposta, erros e ausência de repetição automática. O logout manual continua usando o transporte REST original. A validação de identidade, permissões, rotação e estado da sessão permanece nos consumidores. As duas chamadas específicas de produção continuam no controlador, pois usam contratos e sinais de cancelamento próprios.

Quatro testes de equivalência usam fetch simulado, credenciais fictícias e referência congelada. Não houve chamadas ao banco nem alterações em funções remotas, RLS, credenciais, limites de segurança ou produção. A homologação real de recuperação e renovação permanece necessária. Cache atualizado.
