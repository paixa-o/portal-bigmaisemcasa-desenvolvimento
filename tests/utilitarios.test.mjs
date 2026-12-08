import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const contexto = vm.createContext({});
vm.runInContext(readFileSync(new URL('../global/js/utilitarios.js', import.meta.url), 'utf8'), contexto);

test("validFiscal — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(\"\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(\"123\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(\"123456789012\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(\"1234567890123\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(\"abc\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(12)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroFiscal(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("validEntId — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(\"A-1\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(\"_A\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(\"\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(\"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarIdEntregador(12)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("parseEstMoney — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"1,00\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":{\"cents\":100,\"text\":\"R$ 1,00\"}}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"R$ 1.234,56\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":{\"cents\":123456,\"text\":\"R$ 1234,56\"}}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"0,00\")}}catch(e){return {error:e.message}}})())", contexto), "{\"error\":\"Informe valores positivos dentro do limite permitido.\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"999999999,99\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":{\"cents\":99999999999,\"text\":\"R$ 999999999,99\"}}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"1.2\")}}catch(e){return {error:e.message}}})())", contexto), "{\"error\":\"Informe os valores no formato 100,00 ou 1.234,56.\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"abc\")}}catch(e){return {error:e.message}}})())", contexto), "{\"error\":\"Informe os valores no formato 100,00 ou 1.234,56.\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"error\":\"Informe os valores no formato 100,00 ou 1.234,56.\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalInterpretarValorEstorno(\"000,01\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":{\"cents\":1,\"text\":\"R$ 000,01\"}}");
});

test("telefoneDev7 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFormatarTelefone(\"31912345678\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"(31) 91234-5678\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFormatarTelefone(\"3132345678\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"(31) 3234-5678\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFormatarTelefone(\"123\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"123\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFormatarTelefone(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFormatarTelefone(\"+55 31 91234-5678\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"+55 31 91234-5678\"}");
});

test("normalizarAbaProducaoDev83 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"departamentos\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"departamentos\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"designacoes\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"designacoes\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"mapas\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"mapas\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"relatorio\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"relatorio\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"painel\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"painel\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"importacao\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"importacao\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(\"outro\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"departamentos\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarAbaProducao(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"departamentos\"}");
});

test("filtrosIguais6 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFiltrosIguais({\"a\":1}, {\"a\":1}, [\"a\"])}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFiltrosIguais({\"a\":null}, {}, [\"a\"])}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFiltrosIguais({\"a\":1}, {\"a\":\"1\"}, [\"a\"])}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalFiltrosIguais(null, {}, [])}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("entValidNumber — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(1, true)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(\"1.5\", true)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(\"1.5\", false)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(0, true)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(-1, false)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(\"\", false)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(Infinity, false)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarNumeroEntrega(null, false)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("quantidadeItemDev810 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"1\", \"Un\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"1,200\", \"Kg\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"1,200\", \"Un\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"0\", \"Un\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"999999\", \"Un\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarQuantidadeItem(\"1000000\", \"Un\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("normFuncDev87 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\" João \")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"joao\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\"ÁÉÍÓÚ\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"aeiou\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\"AÇÃO\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"acao\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(123)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"123\"}");
});

test("normEnt59 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\" João \")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"joao\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\"ÁÉÍÓÚ\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"aeiou\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(\"AÇÃO\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"acao\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalNormalizarBusca(123)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"123\"}");
});

test("devAuthTokenValido — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarCodigoHexadecimal(\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":true}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarCodigoHexadecimal(\"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarCodigoHexadecimal(\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalValidarCodigoHexadecimal(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":false}");
});

test("entKey48 — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalChaveEntregador({\"id\":\"1\",\"funcao\":\"Motorista\"})}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"1|Motorista\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalChaveEntregador({\"id\":\"1\",\"funcao\":\"Ajudante\"})}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"1|Ajudante\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalChaveEntregador({})}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"undefined|undefined\"}");
});

test("loginRotuloExp — comportamento preservado", () => {
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalRotuloLogin(\"nome@example.com\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"nome\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalRotuloLogin(\"nome@EXAMPLE.COM\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"nome\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalRotuloLogin(\"nome@outro.com\")}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"nome@outro.com\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalRotuloLogin(null)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"\"}");
  assert.equal(vm.runInContext("JSON.stringify((()=>{try{return {value:portalRotuloLogin(0)}}catch(e){return {error:e.message}}})())", contexto), "{\"value\":\"\"}");
});
