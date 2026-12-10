# Controle final de liberação — 10/12/2026

Candidato DEV congelado: 046c2f38150e5bea79e2fe2bdbd54a5af94a6b58. Execução 264 (48592660226), concluída com sucesso. Base oficial de referência: 8d7208536be86b2fa7d935dae517d2cf75227a46 (v6.0.10). Confirmar versão servida antes da janela. Esta branch não publica Pages e ainda contém configuração DEV; não copiar diretamente para o oficial.

## Portões obrigatórios
- [x] CI e publicação DEV do candidato.
- [ ] Aceite operacional F01–F10 conforme candidato-2026-12-10.md; registrar resultado por grupo. Repetir contraste, foco e som no coletor físico.
- [ ] Confirmar backup recuperável do oficial e DEV, Auth e Storage, e ensaio isolado de restauração.
- [ ] Atualizar inventário somente leitura; preparar delta SQL ordenado, revisar grants/RLS, constraints, funções e dependências; ensaiar sem dados reais nem massa DEV. Não aplicar ensaio histórico como migração.
- [ ] Preparar serviços Edge oficiais e configuração de comunicação, sem promover serviço legado ou segredos DEV.
- [ ] Montar pacote oficial separado, validar rotas antigas, hotfix, cache/PWA e contratos; CI e smoke tests.
- [ ] Revisar segurança por loja, perfil, sessão, links e documentos.
- [ ] Confirmar janela, responsável, autorização explícita e reversão testada.
- [ ] Executar publicação somente após todos os portões: banco compatível, serviços, site; monitorar e interromper em falha de integridade, autorização ou operação essencial.

Nenhum banco ou site oficial alterado. Não há evidência de backup restaurável nem delta ensaiado nesta etapa. A branch é referência imutável de código salvo correções documentadas; não é pacote de produção.
