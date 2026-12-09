import { criarHandler } from './handler.mjs';
import { prepararImportacao } from '../../../producao/importador-csv.mjs';
// Gravação restrita aos dois pares fictícios no handler e na RPC.
Deno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto,normalizar:prepararImportacao,gravacao:true,permissoesV2:true,permissoesV2Escrita:true,permissoesV2Importacao:false}));
