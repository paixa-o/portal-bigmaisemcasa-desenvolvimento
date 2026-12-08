# Plano de recuperação da estrutura DEV

08/12/2026. Inventário de referência: 38 tabelas, 6 sequências, 1 visão, 82 índices e 142 funções operacionais (102 public.bigmais_exp_* e 40 no esquema bigmais_exp). [Metadados e hashes](referencia-recuperacao-dev.json). Não é backup SQL ou prova de restauração. A reconstrução das 39 migrações sem correspondência reconciliada permanece pendente (40 sem igualdade literal, uma reconciliada). Não reaplicar massas, rascunhos ou históricos.

## Procedimento de aceite de recuperação

1. Responsável verifica disponibilidade e retenção dos backups do projeto no painel Supabase e escolhe ponto de recuperação. Não restaurar sobre DEV/produção em uso.
2. Preparar ambiente isolado autorizado; não criar projeto pago nem copiar dados pessoais sem aprovação. Obter backup de estrutura e estratégia de dados autorizada, incluindo dependências de Auth, extensões, grants, RLS, funções, gatilhos, sequências e Storage. Arquivos de Storage não são recuperados apenas pela restauração do banco; manter estratégia separada.
3. Restaurar e comparar inventário, assinaturas, hashes de funções e políticas. Diferenças exigem análise de versão; não alterar o original para forçar igualdade.
4. Reimplantar Edge Functions a partir de fontes verificadas e configurar segredos por canal seguro, jamais no Git. Conferir cache e URL de ambiente.
5. Executar roteiro integrado de homologação com dados sintéticos. Registrar resultado, data, responsável e tempo de recuperação medido. Só então considerar recuperação comprovada.

Bloqueio atual: não foi disponibilizado backup restaurável ou ambiente isolado para ensaio. Não houve exportação de dados, criação de projeto ou restauração. Manter etapa de SQL aberta até o teste de recuperação.
