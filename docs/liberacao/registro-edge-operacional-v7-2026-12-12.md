# Serviços Edge oficiais v7 — código operacional implantado

Após o sucesso das migrações oficiais das fases 1 e 2A–2D, os handlers candidatos foram gerados a partir das fontes DEV fixadas no gerador preparar-edge-oficial-2026-12-12.mjs e implantados no projeto oficial.

| Serviço | Revisão | JWT | Situação |
|---|---:|---|---|
| bigmais-producao | 2 | true | ACTIVE |
| bigmais-consulta-cliente | 2 | false (consulta pública) | ACTIVE |
| bigmais-primeiro-acesso | 4 | false (autorização própria preservada) | ACTIVE |

Conferência posterior pelo serviço de gerenciamento confirmou os arquivos index.ts, handler.mjs e importador-csv.mjs para produção; index.ts e handler.mjs para consulta; index.ts para primeiro acesso. Nenhuma referência ao projeto DEV foi encontrada nos códigos implantados. O contrato de 20 RPCs foi conferido com o manifesto. Os outros quatro serviços permaneceram em suas revisões anteriores.

ACTIVE significa código implantado, não ativação funcional. A conexão disponível não permite listar ou definir os secrets/variáveis de ativação do projeto; não foram lidos valores nem alteradas flags. As flags previstas são BIGMAIS_PRODUCAO_OFICIAL_ATIVA, BIGMAIS_COLETOR_OFICIAL_ATIVO, BIGMAIS_PRODUCAO_GRAVACAO_ATIVA, BIGMAIS_CONSULTA_OFICIAL_ATIVA e BIGMAIS_CADASTRO_INTEGRADO_ATIVO, todas com valor sim quando autorizada a ativação. BIGMAIS_ADMIN_EMAIL_OFICIAL precisa corresponder ao email da conta administrativa principal oficial quando essa conta não segue o padrão interno @example.com. Não gravar esse valor em repositório.

O modo operacional de produção no banco permanece false. Falta configurar/verificar as flags, ativar o modo SQL oficial, publicar o frontend via repositório pessoal e homologar. O ensaio isolado foi dispensado, não aprovado. Não repetir migrações já executadas.
