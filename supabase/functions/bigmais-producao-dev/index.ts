import { criarHandler } from './handler.mjs';
import { prepararImportacao } from '../../../producao/importador-csv.mjs';
// A ativação da gravação exige publicação separada após ensaio integrado.
Deno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto,normalizar:prepararImportacao,gravacao:false}));
