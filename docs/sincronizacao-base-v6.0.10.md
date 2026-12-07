# Equalização com a referência ativa v6.0.10

Branch candidata não publicada. Base do ativo: v6.0.10. Mantidos o projeto Supabase de desenvolvimento, a sessão própria, as chaves públicas próprias, os nomes PWA de DEV e o modo de ensaio. Não autorizar comunicação real em DEV.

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
