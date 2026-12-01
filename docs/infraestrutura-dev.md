# 10.13C — Segurança da infraestrutura (v4.3.21)

## Escopo e limites
A atualização reforça o CI local e no GitHub Actions. Não troca a hospedagem, não muda o Apps Script, não altera a planilha e não restaura interfaces. Nenhuma alteração na produção. Até concluir o isolamento, DEV continua só com dados fictícios e em perfil de navegador separado da produção. Caminhos diferentes sob `paixa-o.github.io` não são origens diferentes. O objetivo é hostnames HTTPS distintos. O frontend continua sem cookies de autenticação; o token é acessível a JavaScript da origem e requer proteção contra XSS. Subdomínios diferentes isolam o armazenamento de origem, mas cookies com atributo Domain amplo podem continuar compartilhados.

## 1. Publicar a atualização no DEV existente
- Confirme no VS Code `git remote -v`: origin deve ser `https://github.com/paixa-o/portal-bigmaisemcasa-desenvolvimento.git` (ou SSH equivalente), nunca o repositório sem o sufixo.
- Extraia o ZIP na raiz DEV, incluindo `.github` (pasta oculta). Confira que existe um único `.github/workflows/atualizar-versao.yml` e não existe `sync-bigmais.yml` no DEV.
- Commit: `v4.3.21 - Seguranca da infraestrutura DEV`. Envie à main e confira Actions. O fluxo original de versionamento automático e a restrição ao repositório DEV/main continuam. A publicação é condicionada à validação estática, aos testes e à conferência do artefato. Não mude proteção de branch sem revisar o commit automático do workflow.
- GitHub Settings > Pages > Build and deployment: Source = GitHub Actions. Não configure Pages da produção. Confirme v4.3.21 no DEV e os fluxos usuais. Não precisa alterar a implantação do Apps Script.

## 2. Separação de origens — decisão externa necessária
Recomendação: manter o repositório DEV e atribuir um subdomínio de um domínio autorizado pela empresa. Não é necessário alterar o domínio da produção. Não use um domínio fictício ou que não controle.
1. Obtenha autorização do administrador do domínio/DNS. Escolha o subdomínio DEV não utilizado por outro serviço. Não publique credenciais ou DNS tokens no repositório.
2. Siga a verificação de domínio do GitHub Pages nas configurações do proprietário `paixa-o`, usando o TXT fornecido pelo GitHub. Preserve os registros de produção. Não use wildcard DNS.
3. Em Settings > Pages **do repositório DEV**, informe o domínio personalizado. Configure o CNAME no DNS conforme o guia do GitHub, apontando para `paixa-o.github.io` (sem caminho). Não altere o domínio da página de usuário nem do repositório PROD. Com Actions, a configuração de domínio é feita em Settings > Pages, não adicionando CNAME à lista estática.
4. Confirme o certificado e marque Enforce HTTPS. Abra o novo endereço em perfil de teste e confira o hostname final após qualquer redirecionamento, versão, login, logout, consultas, PWA e isolamento de armazenamento. O novo endereço pode exigir login e nova instalação da PWA. Confira também que o endereço DEV antigo redireciona e não serve o portal na origem PROD. Não desative Pages do mesmo repositório para tentar remover somente a URL antiga.
5. Compare os endereços finais no terminal (substitua os exemplos pelos endereços realmente exibidos no navegador):
   `python scripts/conferir-infraestrutura-dev.py origens "https://dev.example.com/" "https://prod.example.com/"`
   O verificador compara hostnames HTTPS; não verifica DNS, TLS, redirecionamentos ou cookies. Não se trata de prova completa de isolamento.
6. Teste DEV e PROD em perfis distintos. Nunca limpe os dados do domínio `paixa-o.github.io` inteiro: isso pode afetar PROD. Desinstale apenas a PWA DEV antiga, encerre as sessões DEV e remova apenas o cache/registro DEV se necessário e depois de identificar o escopo. Não importe tokens entre origens.

Alternativa sem domínio próprio: publicar DEV sob outro proprietário GitHub (organização/conta autorizada) para obter outro hostname github.io. Isso requer configurar um repositório separado, rever as permissões e a restrição explícita de repositório no workflow, verificar histórico antes de publicar e só então desativar a hospedagem DEV antiga. Não transfira nem altere PROD. Não transfira o repositório agora; a configuração depende do nome do novo proprietário e deve ser preparada em etapa própria. GitHub Pages geralmente publica conteúdo público; não é uma barreira de autenticação da API.

## 3. Revisão de acesso — no GitHub e Google
- GitHub DEV: confira colaboradores e proprietários, mantenha somente acessos necessários, MFA nas contas, Settings > Actions > General com padrão de leitura, e revisão de apps/credenciais antigas. O job preparar declara contents: write para o versionamento; publicar declara pages: write e id-token: write. Não remover permissões necessárias sem ajustar o fluxo. Recomenda-se pinagem de Actions por SHA após verificar a revisão oficial; os tags atuais foram preservados neste pacote. Não desabilite MFA nem partilhe senhas.
- Verifique se a automação institucional PROD continua independente. Não altere sua configuração, secrets, remoto ou sincronização nesta etapa. Revise o histórico do repositório real para credenciais/dados privados; a lista de publicação não remove dados do histórico Git. Caso encontre segredo, revogue/rotacione antes de decidir sobre limpeza do histórico; não copie o segredo em mensagens.
- Google DEV: planilha e projeto restritos a responsáveis; confira a planilha DEV correta e o acionador de manutenção. Gerenciar implantações: conferir o /exec já configurado no auth-dev.js e a versão ativa. Não arquivar a implantação em uso. Identificar implantações DEV antigas e somente arquivar as comprovadamente não usadas, após registrar dependências e ter plano de retorno. Não alterar implantações PROD. Acesso público ao app web é necessário para o fluxo atual, não para a planilha/projeto; segurança de cada ação depende do servidor, não da origem ou de CORS. Não compartilhe segredos das propriedades do script.
- Verificar diagnóstico público DEV, sem tokens na URL: `sucesso:true`, `ambiente:desenvolvimento`, `protecaoCriacao:10.13A`, `manutencaoEtapa:10.13B`, `otimizacaoConsultas:P3`. Não inventar flags novas; não houve mudança no backend.

## 4. Critérios para concluir
- [ ] Actions DEV aprovadas com os sete grupos de regressão e artefato exato.
- [ ] Acesso DEV e PROD por hostnames HTTPS distintos, verificados após redirecionamento.
- [ ] URL antiga DEV não serve a aplicação ativa na origem PROD; PWA antiga tratada individualmente.
- [ ] Login, logout e módulos anteriores funcionam no endereço DEV final.
- [ ] Revisão de acessos, apps, secrets e implantações antigas concluída; produção intacta.
- [ ] Nenhum dado real em DEV. Homologação e recuperação funcional/visual ainda pendentes.

## 5. Referências oficiais
- https://docs.github.com/pt/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- https://docs.github.com/en/actions/reference/security/secure-use
- https://developers.google.com/apps-script/concepts/deployments

## Validação realizada localmente
13 testes novos Python, 105 verificações JS anteriores, validação estática do código e artefato, 54 arquivos públicos e 52 entradas de cache. Nenhum acesso à API real, conta GitHub, configuração DNS, HTTPS real ou teste visual. O resultado de separação de origens está pendente.
