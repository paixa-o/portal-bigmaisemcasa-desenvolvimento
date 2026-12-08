# Consolidação de funcionários e perfis

Sete funções foram separadas para os módulos administrativos existentes: validação da lista funcional, assinatura das atuações, ações administrativas disponíveis, alternância de situação, parâmetros de mudança de situação, confirmação da resposta de situação e prévia de permissões de perfil. Preservados contratos, ordem de verificações de autorização, rótulos, identidade e revisão, mensagens, confirmação do usuário e chamadas ao servidor. A renderização, os eventos, a confirmação e o estado continuam no controlador. Não há alteração de regras de senha, autorização, gravação ou banco.

Cinco testes de equivalência com dados fictícios e referências anteriores verificam lista, tarifas, 512 combinações de ações e autorização, diferenças de perfil e situação. O comportamento real da inativação/reativação, o primeiro acesso e a autorização do servidor exigem homologação. Nenhuma mudança na produção ativa.
