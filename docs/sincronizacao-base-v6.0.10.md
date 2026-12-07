# Equalização com a referência ativa v6.0.10

Registro inicial da branch candidata (posteriormente publicada, conforme encerramento abaixo). Base do ativo: v6.0.10. Mantidos o projeto Supabase de desenvolvimento, a sessão própria, as chaves públicas próprias, os nomes PWA de DEV e o modo de ensaio. Não autorizar comunicação real em DEV.

## Alterações candidatas
- Sincronizadas correções de comunicação de v6.0.10 e suas dependências de interface.
- Atualizadas as referências de versão nos arquivos de entrada, configuração e recuperação.
- Preservados os campos de identidade e as RPC exclusivas de cadastro que estão em teste.
- Mantido o endpoint bigmais-portal-dev até a compatibilização do backend.

## Verificação obrigatória antes de cada implementação
1. Consultar o repositório oficial bigmaisemcasa/portal-bigmaisemcasa, branch main, e confirmar versão e commit publicados.
2. Comparar os arquivos do site, normalizando somente URLs, chaves públicas, sessão, rótulos de ambiente e modo de ensaio.
3. Comparar colunas, restrições, índices, gatilhos, RLS, RPC, permissões, Edge Functions e configuração de retorno de autenticação.
4. Comparar dados operacionais permitidos por contagem e assinatura, sem copiar credenciais, tokens, sessões ou dados pessoais desnecessários.
5. Registrar diferenças intencionais de funcionalidades ainda não publicadas, preservar seu trabalho e bloquear publicação se houver divergência não explicada.
6. Executar testes de regressão, incluindo DEV/TRC/EST, autenticação, permissões, entregas e comunicação em ensaio.
7. Não remover backups sem exportação externa verificada e teste de recuperação.

## Pendências
Comparar e reconciliar autenticação e as permissões RPC com as Edge Functions correspondentes; testar login, criação, reativação e recuperação de senha; equalizar dados operacionais com minimização de dados pessoais; exportar e validar backups; testar publicação. Esta branch não comprova igualdade completa.

## Encerramento da conciliação de base — 07/12/2026

Referência ativa v6.0.10: 8d7208536be86b2fa7d935dae517d2cf75227a46. Desenvolvimento publicado v6.0.10: 69518ba7f1bdca196480dc02225e69a25b4d9651 (Actions 47870812895, sucesso). Esta atualização documental fica na branch de sincronização, sem disparar outra publicação.

- 28 tabelas originais: colunas, índices, gatilhos e políticas RLS coincidentes; duas restrições CHECK apresentam apenas associação de parênteses diferente. Seis tabelas adicionais de Produção preservadas com RLS.
- 25.156 produtos, 3 lojas, 66 perecíveis, 31 permissões de catálogo e 12 perfis idênticos por assinatura; 6 modelos ativos equivalentes.
- 2.556 lançamentos do ativo integralmente presentes e idênticos. Seis registros exclusivos de desenvolvimento preservados, sem exclusão automática.
- 198 protocolos do ativo presentes. 197 operacionalmente iguais, descontadas duas remarcações de ID interno por conflito; um estorno concluído em ensaio preservado. Duas solicitações exclusivas do desenvolvimento preservadas.
- 33 cadastros em comum iguais nos campos operacionais; CPF e telefone experimentais preservados. Três cadastros exclusivos do ativo e um do desenvolvimento têm vínculos Auth próprios. Dois dos cadastros ativos conflitam com o mesmo cadastro experimental por CPF ou chapa/nome. Não copiar credenciais, não mesclar identidades nem criar cadastros incompletos.
- 118/120 permissões RPC iguais. Manter EXECUTE de editar_dev_trc para o wrapper invoker editar_solicitacao_dev813 e de autorizar_reset46 para bigmais-portal-dev legado enquanto houver dependência. Quatro RPC adicionais de desenvolvimento preservadas. Não elevar a execução a SECURITY DEFINER para forçar igualdade.
- Apps Script/Drive experimental separado, validação PDF gravar/ler/integridade/reenvio aprovada; nova Edge bigmais-portal com restrição de projeto e URL, leitura do Storage legado preservada. Testes funcionais informados como aprovados pelo usuário antes das últimas revogações; repetir testes de regressão afetados.
- Sessões legadas expiradas removidas; Auth atual e auditoria preservados. Não restaurar sessões antigas.

Equivalência de base operacional não significa igualdade literal de registros, identidades ou configurações de segurança. As exceções acima são intencionais ou pendentes de validação; não tratar como falhas a corrigir por sobrescrita indiscriminada. Antes de implementar Produção, conferir novamente versão, commits, dados e regras; manter ambiente ativo somente como referência de leitura.
