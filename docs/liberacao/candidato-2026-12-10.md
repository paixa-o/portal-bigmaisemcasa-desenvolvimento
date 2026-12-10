# Candidato de liberação — revisão de 10/12/2026

## Referências verificadas

- DEV: commit `95a7f0ed6c4617d04364630c2df8e3ddc7c72908`, publicação 262 (run 48587774927), diagnóstico 64, 343/343 testes aprovados, 0 falhas e 0 ignorados. Preparação e deploy Pages concluídos.
- Oficial: branch main em `8d7208536be86b2fa7d935dae517d2cf75227a46` (referência v6.0.10); não foi confirmada a versão efetivamente servida ao navegador oficial nesta rodada.
- Os dois projetos Supabase estão ativos. Nenhuma branch isolada DEV disponível. Não executar restauração em projeto ativo.

## Comparação de catálogo somente leitura

| Objeto | DEV | Oficial | Só DEV | Divergentes comuns | Só oficial |
|---|---:|---:|---:|---:|---:|
| Tabelas operacionais | 47 | 28 | 19 | 0* | 0 |
| Colunas | 421 | 199 | 222 | 0 | 0 |
| Funções | 212 | 120 | 92 | 18 | 0 |
| Constraints | 210 | 95 | 115 | 3 | 0 |
| Índices | 103 | 57 | 46 | 0 | 0 |
| Policies | 1 | 1 | 0 | 0 | 0 |
| Triggers não internos | 31 | 23 | 8 | 0 | 0 |
| Edge Functions | 8 | 5 | 3 | — | 0 |

* Tabelas comuns comparadas por nome, RLS e concessões diretas de SELECT/INSERT/UPDATE/DELETE a anon/authenticated. Colunas: tipo, UDT, nulabilidade, default e identidade; funções: assinatura, hash da definição, SECURITY DEFINER e EXECUTE para anon/authenticated/service_role. Demais objetos: nome e hash da definição de catálogo (policies incluem papéis/comando; triggers incluem estado de habilitação). Funções somente do esquema bigmais_exp e public.bigmais_exp_*. Não é inventário integral de dependências nem equivalência semântica.

### Delta estrutural a preparar

- Cargos: cargos_funcionais, cargos_funcionais_alias, cargos_funcionais_historico.
- Colaboradores e agenda: colaboradores_jornadas, colaboradores_registros, colaboradores_registros_historico_v1, colaboradores_vinculos, colaboradores_vinculos_historico, agenda_alteracoes_v1.
- Produção e coletor: importacoes_pedidos, pedidos, pedidos_arquivos, pedidos_detalhes, pedidos_historico, pedidos_itens, producao_designacao_itens, producao_designacoes, producao_habilitacoes_separador_v1.
- Cadastro integrado: usuarios_importados_reconhecidos_dev17.
- Constraints compartilhadas divergentes: acessos_auth_exp_acoes_check e exp54_modelo_acoes_ck ampliam o catálogo de ações de 31 para 57; competências_entregas_mes_check apresenta diferença textual de parênteses, sem mudança lógica aparente. Validar os dados existentes antes de substituir constraints e revisar o catálogo de permissões; não conceder automaticamente ações novas aos perfis restritos.

O ensaio aditivo anterior de 08/12 não cobre as nove tabelas posteriores; permanece histórico, não deve ser executado como delta. Preparar scripts ordenados e ensaiar em cópia isolada. Não copiar massa de homologação, autorizações de teste, hashes de lotes fictícios, usuários, dados de clientes ou segredos DEV.

### Segurança residual

- 47/47 tabelas operacionais DEV com RLS; nenhuma com grant direto de escrita para anon/authenticated; SELECT direto apenas em solicitacoes (revisar política e escopo efetivo).
- 12 RPCs públicas de colaboradores/agenda examinadas: EXECUTE negado a anon e concedido a authenticated. Cinco consultas (equipe, projeção visual, jornada, registros, agenda) rejeitaram identidade sintética sem conta com SQLSTATE 42501, em transação READ ONLY e ROLLBACK. Não comprova autorização de todas as gravações nem escopo de usuários reais.
- 2 funções SECURITY DEFINER executáveis por anon no recorte: nomes de entregadores e consulta individual. 75 SECURITY DEFINER executáveis por authenticated. Verificar necessidade e autorização interna de cada função relevante; a contagem não é por si só uma vulnerabilidade.
- Advisors ainda apontam RLS sem política, execução de SECURITY DEFINER por anon/authenticated e proteção de senhas vazadas desabilitada. Avaliar acesso público e proteção de senhas antes da publicação.
- Edge comuns (5): bigmais-drive-validar, bigmais-recuperacao, bigmais-autenticacao, bigmais-primeiro-acesso e bigmais-portal; versões implantadas diferem em vários serviços. Somente DEV: bigmais-producao-dev, bigmais-consulta-cliente-dev e bigmais-portal-dev (legado). Não promover o legado. Adaptar produção/coletor e acompanhamento de cliente para configuração oficial, sem guardas de lote fictício, preservando autenticação e proteção dos dados. Verificar dependências e configuração antes de liberar tráfego.

## Rodada única de aceite funcional pós-114

Executar no DEV, com contas de teste autorizadas, sem enviar mensagens a clientes reais. Registrar Aprovado/Reprovado/Não testado e observações; não presumir aceite a partir de CI.

| ID | Grupo | Teste de aceite |
|---|---|---|
| F01 | Colaboradores e cargos | Cadastro único, cargos ativos/inativos, vínculo, reativação e histórico; ficha e filtros |
| F02 | Jornada | Copiar segunda para dias úteis, sobrescrita, carga semanal, salvar vigência e verificar resumo |
| F03 | Registros | Criar, editar, excluir por categoria autorizada; histórico preservado e ficha aberta |
| F04 | Agenda | Recorrência, edição/exclusão individual e série; novo evento sem sair; calendário e lista interna |
| F05 | Produção | Importar CSVs reservados ao teste, validar, conferir elegíveis por padrão, pedidos/produtos múltiplos e os três mapas |
| F06 | Coletor | Primeiro acesso, etiqueta de peso, unidade de peso médio, foco, som, execução e sincronização |
| F07 | Solicitações e entregas | Status, horário, documentos, link de acompanhamento separado, seletor de entregador, filtros e retorno de janelas |
| F08 | Segurança | Operacional de loja A/B, perfil restrito, sessão revogada, recuperação expirada/usada, privacidade de documentos e registros |
| F09 | Interface | Computador e celular, menus, contraste, foco, botões desabilitados e navegação entre janelas |
| F10 | Regressão | Login, administração, horas, lançamentos, relatórios e rotas antigas |

## Barreiras da publicação oficial

1. Homologação F01–F10 e pendências de segurança residual.
2. Backup recuperável oficial e DEV, com Auth e Storage tratados separadamente; restauração isolada verificada. O responsável deve confirmar disponibilidade pelo painel; não há backup baixado ou restaurado nesta rodada.
3. Delta SQL executável, compatível, revisado e ensaiado; não reaplicar histórico DEV.
4. Pacote oficial separado, configurações de ambientes e serviços, modo oficial de comunicação, cache, URLs antigas e hotfix preservados; CI e smoke tests.
5. Autorização explícita, janela, plano de reversão e critérios de interrupção. Não publicar antes do aceite.

Nenhuma alteração de dados, banco ou repositório oficial realizada. Esta revisão não conclui o delta executável, o backup ou a homologação no navegador.
