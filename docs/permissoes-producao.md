# Central de Produção — permissões candidatas

Referência: ac1c60f0ff874de86b59d4f4692f3372794695b6. DEV. Escopo retomado: autorização dos usuários operacionais na tela de Produção, independentemente da habilitação para separar no coletor. Não liberar pedidos reais nesta etapa.

## Contrato de negócio proposto
O módulo candidato `producao/permissoes.mjs` define oito ações e seis abas: separação, designações, mapas, relatórios, pedidos, importação. Gerenciar designações depende de consultar separação e designações; conferir retiradas depende de consultar designações. Habilitar separador continua exclusivo da administração principal protegida. Não acrescentar ações automaticamente aos modelos operacionais ou financeiros. Escopo de loja vem do vínculo funcional e acesso vigente; nunca do filtro informado pelo navegador. Perfil personalizado e extras seguem o mecanismo existente de delegação e dependências.

## Impedimentos comprovados no estado atual
- Controlador: restauração de sessão, painel e abertura da área utilizam acRoot54; existem seis abas em index.html. Reavaliar navegação, cartões, aba inicial, troca de sessão e revogação.
- Catálogo de 31 ações: acoes_perfil_base_exp, validar_acoes_admin_exp, acessos_auth_exp_acoes_check, exp54_modelo_acoes_ck e validação de catálogo no cliente. A extensão exige mudança coordenada do catálogo, constraints, validadores, formulários, perfis vinculados e compatibilidade do administrador; não basta adicionar checkboxes.
- SQL: contexto de produção, painel, histórico, designação e departamentos exigem perfil admin + gerenciar_usuarios. A função de departamentos usa um contrato compartilhado para separação, designações, mapas e relatório; dividir ou limitar projeções no servidor de acordo com a ação solicitada. Não substituir o guard global sem validar todas as consultas, mutações e registros envolvidos.
- A autorização para ler ou alterar IDs de pedidos, itens, designações, separadores e lotes deve resolver suas lojas no banco, verificar a sessão e o acesso ativo, e recusar lote misto fora do escopo. Importação/histórico precisam impedir exposição transversal por lote e preservar as barreiras de dados fictícios. Nunca permitir que o cliente defina o papel, as lojas efetivas ou o proprietário.
- Separação individual/coletor continua com habilitação, titularidade e escopo próprios; não transformar acesso ao coletor em acesso à gestão. Habilitação de separadores tem impacto na identidade funcional; manter restrição administrativa atual até revisão específica.

## Entrega desta etapa
Matriz executável, testes de 256 combinações de ações, dependências, isolamento de lojas, leitura versus gravação, proteção da administração, acesso individual e revogação simulada. O módulo não está incluído no pacote público e não concede ações, não altera o comportamento atual do portal e não é controle de segurança implantado. As decisões de granularidade são propostas para a integração. Nenhum banco alterado.

## Integração coordenada
1. Preparar atualização do catálogo/constraints e das funções de administração, sem conceder ações novas aos usuários existentes; preservar o administrador e extras de perfis.
2. Adaptar as RPCs, contexto e Edge com autorização de cada ação e escopo dos objetos, preservar modo fictício. Validar com conta operacional e dois escopos distintos, testes negativos, sessão revogada e bloqueio de operações diretas.
3. Integrar grupo Produção nos perfis e cadastros; abas e controles devem refletir as ações devolvidas pelo servidor, com navegação consistente e revogação. Publicar somente após compatibilidade do banco/cliente e testes.
