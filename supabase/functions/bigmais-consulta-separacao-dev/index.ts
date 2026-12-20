import {criarHandler} from './handler.mjs';
// URL, chave de serviço e permissões obtidas apenas no ambiente de execução DEV.
// Nenhum segredo é exposto ao aplicativo PWA.
Deno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto}));
