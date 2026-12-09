import { criarHandler } from './handler.mjs';
import { prepararImportacao } from '../../../producao/importador-csv.mjs';
// Piloto real exige habilitação simultânea no banco e neste handler.
Deno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto,normalizar:prepararImportacao,gravacao:true,permissoesV2:true,permissoesV2Escrita:true,permissoesV2Importacao:true,pilotoReal:true}));
