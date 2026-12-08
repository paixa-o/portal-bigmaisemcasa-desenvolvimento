# Revisão das Edge Functions restantes — DEV

Data: 08/12/2026. Referência: b4eae8049dcf52518b8183559bceef130f19dcd1. Inspeção estática das cinco fontes implantadas e consulta de grants, sem exportar código implantado, chaves, URLs privadas ou registros operacionais. Nenhuma função implantada alterada.

| Função | Proteção observada | Pendência |
| --- | --- | --- |
| bigmais-drive-validar | Chave de serviço obtida do ambiente, comparação de chave, validação de destino, assinatura HMAC e integridade de resposta | Testar integração autorizada em ambiente isolado; não executar teste de gravação sobre o ambiente existente |
| bigmais-autenticacao | Supabase Auth valida senha/refresh, resolução de identidade pelo banco, comparação de identidade, renovação revalida vínculo | Testar conta válida, revogada, recuperação e concorrência; login inicial e renovação têm fluxos distintos |
| bigmais-portal | JWT na plataforma e consulta de identidade no Auth; RPC autoriza comprovante; revisão, hash, tamanho e assinatura do Drive | Testar escopo de loja, PDFs sintéticos e falhas de conclusão |
| bigmais-recuperacao | Solicitação pública com resposta genérica, limite e deduplicação no banco; operações administrativas validam identidade e delegação no banco | Testar expiração, uso único, links e conta inativa; confirmar comportamento de revogação |
| bigmais-portal-dev | Endpoint legado com operações antigas de login, ativação, recuperação, cadastro e comprovantes; valida identidade nas operações protegidas | **Prioridade alta:** permanece ativo, CORS amplo e fluxos duplicados; conferir dependências externas e decidir desativação ou restrição antes da promoção |

O portal atual, no serviço de transporte e no coletor examinados, utiliza os endpoints especializados, não o legado. A ausência de referência no cliente não comprova ausência de consumidores externos. CORS não é autorização. Desativação não executada: pode interromper consumidores não inventariados. A função antiga permite fluxos de escrita que merecem avaliação separada; não declarar vulnerabilidade comprovada apenas por diferença de arquitetura.

## Consultas ao catálogo e testes negativos

Oito RPCs de serviço examinadas (resolução de login, solicitação/listagem/encerramento de recuperação, autorização de link, autorização de redefinição antiga, leitura de comprovante, conclusão de estorno) possuem EXECUTE para service_role e não para anon/authenticated. A resolução de login foi testada em transação READ ONLY com entradas nula, inválida e acima do limite: as três retornaram NULL. Inspeção de ator54: exige acesso ativo, permissão administrativa correspondente, consulta de usuários e abrangência de todas as lojas. Inspeção de alvo54: restringe delegação e contas protegidas para administradores delegados. A leitura de comprovantes verifica acesso ativo, ação consultar e escopo da loja. A autorização do link nativo verifica alvo, revisão, situação, perfil e intervalo de emissão. Esses resultados não provam toda a cadeia de autorização ou proteção contra abuso.

## Barreiras de publicação

Teste local incluído para os arquivos JS/HTML da lista pública do workflow: não aceitar referência literal ao endpoint legado, chave moderna de serviço embutida ou JWT literal com claim de service_role. Não comprova ausência de segredo em outros formatos, histórico Git, configurações remotas ou conteúdo de terceiros. Manter auditoria manual. Testes com contas e API reais, revisão de sessões revogadas, privacidade e restauração continuam pendentes. Não promover ao ambiente oficial.

## Evidência adicional de utilização

[Homologação de escopo e avaliação do legado](homologacao-escopo-dev.md): nenhuma menção textual ao endpoint legado entre 1.424 eventos function_edge_logs na janela de 24 horas. A ausência de chamadas não está comprovada fora desta janela. Nenhuma função foi desativada.
