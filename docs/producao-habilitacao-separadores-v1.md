# Habilitação independente de separadores — DEV

- Gestão: Produção > Designações > Habilitação de separadores. Somente administrador autorizado pode alterar. Nenhum usuário recebe acesso automaticamente.
- O funcionário pode usar a conta individual já suportada pelo cadastro; não é preciso conceder acesso operacional. Após ativar a conta, deve ser habilitado para separação. A autenticação continua por usuário e senha e os vínculos de motorista/ajudante não são alterados.
- A lista de designações contém apenas separadores habilitados, ativos e vinculados à loja. Contas antigas sem cadastro funcional usam o escopo já autorizado da conta; contas individuais sem loja definida não são elegíveis.
- O servidor exige a habilitação em todas as operações do coletor, limita as designações ao próprio usuário e às lojas autorizadas e valida a sessão. A autorização administrativa permanece independente.
- A revogação é verificada assim que o coletor se comunicar com o servidor; sem internet não é possível receber revogação instantaneamente. A fila persistente não é excluída. Ao recuperar a conexão, acesso revogado interrompe a sessão; a gestão deve conferir registros e restaurar a permissão somente se apropriado.
- As designações finalizadas e o histórico físico não são apagados ao desabilitar. Novas designações e complementos exigem habilitação vigente. Registros anteriores de funcionários inativos podem exigir revisão da gestão.
- O cadastro inicial não habilita ninguém automaticamente. O acesso direto é a página independente `coletor/`.
- Implantação coordenada: Edge Function bigmais-producao-dev, SQL habilitacao-separadores-v1.sql e interface da mesma revisão. O SQL tem verificação das versões anteriores. Ambiente oficial não incluído.
