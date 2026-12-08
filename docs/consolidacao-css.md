# Consolidação inicial da cascata CSS

Referência: b01cd6b.

- Em global/css/portal.css, duas regras #painelMinhas com max-width:760px e margin:0 auto estão em blocos @media screen de mesmo contexto. Foi removida apenas a primeira; a última continua na mesma posição relativa aos demais estilos. Não foram alterados valores, seletores restantes, condições de mídia ou ordem dos links.
- A duplicidade de .titulo ocorre em contextos max-width:420px e screen/max-width:720px: mantida.
- A duplicidade de .visual-original-dev main em global/css/paineis.css ocorre em max-width:640px e screen: mantida.
- A ferramenta de triagem agora indica a cadeia de contextos de cada ocorrência e se os textos dos contextos coincidem. Não autoriza exclusão automática; comentários, camadas, escopo, condições equivalentes e precedência exigem revisão.
- Chave de cache de portal.css atualizada no HTML principal. A dimensão do CSS no inventário continua sendo a fotografia original conforme sua documentação.
- Homologação visual pendente, especialmente painel Minhas Entregas, larguras móveis e impressão.

## Revisão integral de candidatos — 08/12/2026

Varredura conservadora dos 28 CSS na referência f9a415daf6f57cb724f4d60f79426a0082aa421a. Cinco grupos idênticos por seletor e declarações: dois em coletor/estilo.css (a e #status, mesmo contexto), .visual-original-dev main em paineis.css, .titulo em portal.css, #relatorio thead em relatorios-entregas.css. Removidas somente as primeiras ocorrências de a e #status no coletor; as regras finais incondicionais idênticas permanecem na mesma posição relativa, inclusive após as regras intermediárias de protótipo. Mantidos os outros três grupos por contexto responsivo/impressão ou comentário de escopo. Cache do coletor e referência da folha de estilos atualizados em conjunto. Sem mudança de layout intencional. Scanner não prova equivalência visual nem detecta todas as redundâncias semânticas; homologar temas, larguras móveis, impressão e cache offline.
