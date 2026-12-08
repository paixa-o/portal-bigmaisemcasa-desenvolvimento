# Consolidação inicial da cascata CSS

Referência: b01cd6b.

- Em global/css/portal.css, duas regras #painelMinhas com max-width:760px e margin:0 auto estão em blocos @media screen de mesmo contexto. Foi removida apenas a primeira; a última continua na mesma posição relativa aos demais estilos. Não foram alterados valores, seletores restantes, condições de mídia ou ordem dos links.
- A duplicidade de .titulo ocorre em contextos max-width:420px e screen/max-width:720px: mantida.
- A duplicidade de .visual-original-dev main em global/css/paineis.css ocorre em max-width:640px e screen: mantida.
- A ferramenta de triagem agora indica a cadeia de contextos de cada ocorrência e se os textos dos contextos coincidem. Não autoriza exclusão automática; comentários, camadas, escopo, condições equivalentes e precedência exigem revisão.
- Chave de cache de portal.css atualizada no HTML principal. A dimensão do CSS no inventário continua sendo a fotografia original conforme sua documentação.
- Homologação visual pendente, especialmente painel Minhas Entregas, larguras móveis e impressão.
