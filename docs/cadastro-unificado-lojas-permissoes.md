# Cadastro unificado de funcionários — definição funcional (08/12/2026)

## Organização aprovada na conversa
Duas abas na janela de cadastro/edição. Preservar a identidade visual e reduzir operações repetidas.

1. **Dados pessoais e funcionais**: nome completo, nome de exibição, chapa, CPF, telefone, cargo, situação do funcionário, loja funcional principal e lojas adicionais. A loja principal integra a seleção; deve existir pelo menos uma loja.
2. **Acessos e permissões**: identidade de acesso (usuário/conta, primeiro acesso e recuperação de senha), habilitação operacional do portal e respectivo perfil/permissões, habilitação do coletor, atuação como motorista e ajudante com tarifas próprias. As quatro habilitações são cumulativas e independentes. Permitir configurar no cadastro novo e no existente, sem duplicar funcionário nem credencial. A gestão de separadores na Produção pode continuar como atalho para a mesma permissão.

## Escopo único de lojas
- As lojas funcionais são a fonte única para as autorizações das atividades habilitadas; remover a edição paralela de lojas autorizadas no portal.
- Vincular uma loja não habilita módulos, ações, tarifas ou perfil administrativo. Remover a loja revoga o acesso àquela loja, sem apagar histórico. Alterar perfil/permissões não deve apagar as lojas adicionais.
- Manter, por segurança, o administrador global protegido e as regras de delegação existentes. Tratar contas antigas sem cadastro funcional explicitamente: não expandir acesso por ausência de vínculo.
- Mostrar antes de salvar quais lojas serão adicionadas ou removidas; validar a autorização no servidor e atualizar os escopos de forma atômica. A migração não deve conceder acessos novos sem revisão de divergências.

## Identidade e independência
- Cadastro inativo: bloquear novas operações e acessos conforme a política de segurança; preservar histórico e fila offline.
- Desabilitar somente o portal não deve bloquear um separador habilitado com cadastro e identidade ativos. Desabilitar separação não deve bloquear portal/entregas.
- Manter credencial individual e primeiro acesso. A autenticação do coletor deve revalidar habilitação e escopo; revogação offline só pode ser recebida ao reconectar.
- Não vincular cadastro importado automaticamente apenas por coincidência de nome ou login. Tratar a pendência de reconhecimento de conta existente como correção própria, com conferência de identidade.

## Levantamento técnico
Consulta agregada, somente leitura, no Supabase experimental em 08/12/2026: duas contas não administrativas vinculadas a funcionário, ambas com lojas funcionais definidas e escopo equivalente; nenhuma divergência nesta amostra. Não houve alteração de registros.
- Atualmente as lojas de acesso são armazenadas em acessos_auth_exp; as funcionais, em entregadores. O trigger validar_escopo_exp pode limpar adicionais ao mudar perfil, loja, permissões ou situação. Reconciliar todos os caminhos de gravação, não apenas ocultar a aba.
- A resolução de login e a visão de identidades de separação ainda dependem da situação operacional em determinados cadastros vinculados. Separar autorização operacional de estado da identidade e testar todas as combinações antes da publicação.
- A edição central usa formulários distintos. Preservar checagem de revisão, autorização, histórico e avisos de alterações não salvas.

## Critérios de aceite
- Duas abas no cadastro/edição, sem duplicidade de seleção de lojas, com as atuações concentradas na segunda.
- Adicionar/remover loja reflete no portal, no coletor e nas atuações elegíveis; não concede ações não selecionadas.
- Alterar perfil mantém lojas; inativar funcionário bloqueia acesso; alternar cada habilitação não afeta as outras.
- Funcionário com as quatro habilitações e funcionário exclusivamente separador funcionam com uma identidade; usuário não habilitado não recebe designação.
- Tarifas e histórico existentes preservados; teste de concorrência, de permissões, de primeiro acesso, reativação e revogação; teste no navegador e no coletor.
- Aplicar somente ao desenvolvimento. Publicação oficial é etapa separada.

**Estado:** interface de duas abas e escopo funcional único implementados no DEV; homologação visual e primeiro acesso de conta individual ainda precisam de teste real no navegador. A situação do portal, separação e tarifas é administrada em grupos independentes. A conta administrativa global permanece protegida. A reconciliação específica de cadastros importados não foi automatizada nesta revisão.
