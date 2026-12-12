# Serviços Edge — preparação oficial (12/12/2026)

Comparados os 5 serviços comuns nos dois ambientes e os 3 exclusivos DEV, lendo código implantado e metadados, sem alterar serviços ou configurações. Hashes, versões, verify_jwt, nomes das variáveis de ambiente e RPCs em 03-edge-matriz.json. Não foram consultados valores de segredos.

| Serviço | DEV | Oficial | Encaminhamento |
|---|---:|---:|---|
| bigmais-portal | 1 | 4 | preservar_oficial_ate_validar_compatibilidade |
| bigmais-drive-validar | 3 | 5 | preservar_oficial_ate_validar_compatibilidade |
| bigmais-primeiro-acesso | 7 | 3 | candidato_hibrido_pendente_ensaio |
| bigmais-autenticacao | 4 | 5 | preservar_oficial_ate_validar_compatibilidade |
| bigmais-recuperacao | 4 | 4 | preservar_oficial_ate_validar_compatibilidade |
| bigmais-producao-dev | 19 | — | adaptar_apos_revisao_piloto_sql |
| bigmais-consulta-cliente-dev | 2 | — | candidato_novo_pendente_revisao_rpc |
| bigmais-portal-dev | 5 | — | nao_promover_legado |

## Candidatos internos (não implantados)

- 03-primeiro-acesso-candidato.ts.txt: prefixo do oficial v3 preservado integralmente até a operação de cadastro, inclusive lista permitida de origem/callback, BIGMAIS_RECUPERACAO_URL, geração/validação do link, reemissão de código e validação de token. Bloco de cadastro do DEV v7 incorpora nome de exibição, 57 ações, cadastro integrado, vínculo de modelo e separador. Não altera os serviços existentes. Validar RPCs auxiliares e compatibilidade do site anterior, criação sem login, operacional/individual, falha parcial, link inválido, usado e expirado. Não desativar validações. Não é candidato aprovado.
- 03-consulta-cliente-candidato.ts.txt: adaptação preliminar do DEV v2 com trava de URL do projeto oficial e timeout de 15s, sem alterar o contrato público. RPC bigmais_exp_consultar_cliente precisa de revisão de limitação de tentativas, proteção dos dados, tokens/protocolos, confiança no cabeçalho de IP, ACL service_role e testes de negação. Não expor endpoint antes de aprovação. Verificar chaves server-side, sem publicar segredos.
- Produção/coletor: handler DEV v19 contém URL fixa, origem DEV, contrato piloto_real, provas assinadas vinculadas ao ambiente, regra de lotes fictícios, RPCs legadas e V2. A promoção exige alinhar as funções do banco, remover caminhos de homologação não necessários sem eliminar validação de sessão, escopo de loja, idempotência, limites ou confirmação da importação. Não substituir cegamente piloto_real/homologacao: o navegador e RPCs dependem dos campos. Preparar depois de revisar essa cadeia. Não copiar hashes de lotes de teste para o oficial.
- Autenticação, recuperação, documentos e Drive: manter versões oficiais como base; diferenças de projeto, configuração, chaves e contratos não permitem sobrescrever diretamente. Validar novos fluxos e compatibilidade após delta. Legado bigmais-portal-dev não promover.

## Segurança e liberação

Arquivos .ts.txt são rascunhos internos, fora da lista de publicação. Testes de consistência textual no momento da geração: origem e callback oficiais preservados, novas RPCs presentes, nenhuma referência de DEV nos dois candidatos, nenhum token/secret literal detectado pelo padrão utilizado. Não houve compilação TypeScript, execução de requests, testes no Deno, implantação, chamadas de autenticação ou alterações de banco. Não tratar essas verificações como homologação.

Ordem: backup recuperável e ensaio isolado; banco compatível com site anterior; revisão/ensaio dos serviços e configuração de Auth; publicação dos serviços; pacote estático e testes. Confirmar verify_jwt por serviço, chaves oficiais somente no servidor, callback autorizado no Auth e reversão de versões. Não enviar comunicação real em testes. Sem autorização final, não publicar.
