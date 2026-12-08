import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const util = ler('../global/js/utilitarios.js');
const antigo = vm.createContext({});
const novo = vm.createContext({});
// Referência congelada do controlador anterior (0a99468).
vm.runInContext(util + '\n' + "function readNew(prefix=''){const el=id=>$(prefix+id);const val=id=>el(id).value.trim();const tipo=val('novaTipo'),loja=val('novaLoja'),compraInteira=el('compraInteira').checked,entregueEmLoja=el('entregueLoja').checked;const produtos=[];if(!compraInteira){(prefix==='ed_'?catResetEdit:catResetNew).validate();const lines=val('itensTexto').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean);if(lines.length<1||lines.length>20)throw Error('Informe de 1 a 20 itens.');for(const line of lines){const parts=line.split(';').map(x=>x.trim());if(parts.length!==2||!parts[0]||parts[0].length>80||!/^\\d{1,6}(,\\d{3})?$/.test(parts[1])||Number(parts[1].replace(',','.'))<=0||produtos.some(x=>x.sku===parts[0]))throw Error('Confira SKU e quantidade. Não repita um SKU.');produtos.push({sku:parts[0],quantidade:parts[1]});}}\n if(!entregueEmLoja)validarCepDev8(prefix);const endereco={};if(!entregueEmLoja)for(const k of addressKeys){endereco[k]=val('end_'+k);if(k==='cep'&&!/^\\d{5}-?\\d{3}$/.test(endereco[k]))throw Error('Informe um CEP com 8 dígitos.');if(k!=='complemento'&&!endereco[k])throw Error('Preencha o endereço.');}\n const d={tipo,loja,numeroPedido:val('novoPedido'),cliente:{nome:val('novoCliente'),cpf:val('novoCpf').replace(/\\D/g,''),telefone:val('novoTelefone').replace(/\\D/g,'')},motivo:val('novoMotivo'),observacao:val('novaObs'),compraInteira,entregueEmLoja,endereco,produtos};\n if(!podeLoja(prefix==='ed_'?'editar_dev_trc':'criar_dev_trc',loja)||!['DEV','TRC'].includes(tipo)||!/^\\d{1,20}$/.test(d.numeroPedido)||!d.cliente.nome||!/^\\d{11}$|^\\d{14}$/.test(d.cliente.cpf)||!/^\\d{10,11}$/.test(d.cliente.telefone)||!d.motivo)throw Error('Confira os campos obrigatórios.');\n validarClienteDev8(d,prefix);if(tipo==='DEV'){d.nfPedido=val('novoNF');d.sequenciaCliente=val('novoSEQ');if(!portalValidarNumeroFiscal(d.nfPedido)||!portalValidarNumeroFiscal(d.sequenciaCliente))throw Error('NF e SEQ devem ter até 12 dígitos.');}return d;}\nfunction editPayload(){const d=readNew('ed_');if(!editSelected||d.loja!==editSelected.r.loja)throw Error('Identidade da solicitação divergente. Reabra a edição.');const tipo=d.tipo;delete d.loja;delete d.tipo;return {p_protocolo:editSelected.r.protocolo,p_revisao:editSelected.revisao,p_tipo:tipo,p_dados:d};}\nfunction fillEdit(r,data){\n if(!data||data.protocolo!==r.protocolo||data.tipo!==r.tipo||data.loja!==r.loja||! /^[a-f0-9]{32}$/.test(data.revisao??'')||!data.dados||typeof data.dados!=='object')throw Error('Resposta de edição inesperada. Confira o SQL 16.');\n const d=data.dados;\n if(!d.cliente||!Array.isArray(d.produtos)||typeof d.compraInteira!=='boolean'||typeof d.entregueEmLoja!=='boolean'||!d.endereco||[d.numeroPedido,d.cliente.nome,d.cliente.cpf,d.cliente.telefone,d.motivo,d.observacao].some(x=>typeof x!=='string')||d.produtos.some(x=>typeof x?.sku!=='string'||typeof x?.quantidade!=='string')||(r.tipo==='DEV'&&(!portalValidarNumeroFiscal(d.nfPedido)||!portalValidarNumeroFiscal(d.sequenciaCliente))))throw Error('Registro incompleto ou incompatível. Nenhum dado foi alterado.');\n return d;\n}", antigo);
vm.runInContext(util + '\n' + ler('../solicitacoes/formularios.js'), novo);
const call = (ctx,n,...args) => vm.runInContext(n,ctx)(...args);
const resultado = fn => { try { return {ok:true,valor:fn()}; } catch(e) { return {ok:false,erro:e.message}; } };
const igual = (a,b) => assert.equal(JSON.stringify(a),JSON.stringify(b));
const addressKeys = ['rua','cep','numero','bairro','cidade','estado','complemento'];
const campos = {
  novaTipo:'DEV',novaLoja:'Loja 9',compraInteira:false,entregueLoja:false,
  itensTexto:'SKU1;2\nSKU2;1,250',novoPedido:'001',novoCliente:'Pessoa Teste',novoCpf:'123.456.789-01',novoTelefone:'(33) 99999-9999',
  novoMotivo:'Teste',novaObs:' observação ',novoNF:'001',novoSEQ:'002',
  end_rua:'Rua Teste',end_cep:'35000-000',end_numero:'1',end_bairro:'Bairro',end_cidade:'Cidade',end_estado:'MG',end_complemento:''
};
const variacoes = [
  {},{compraInteira:true,itensTexto:'inválido'},{entregueLoja:true,end_cep:'inválido',end_rua:''},
  {itensTexto:''},{itensTexto:'A;1\r\n A;2'},{itensTexto:'A;0'},{itensTexto:'A;1,25'},{itensTexto:'A;1.250'},{itensTexto:'A;1;2'},
  {itensTexto:'A'.repeat(81)+';1'},{itensTexto:Array.from({length:20},(_,i)=>'A'+i+';1').join('\n')},{itensTexto:Array.from({length:21},(_,i)=>'A'+i+';1').join('\n')},
  {novaTipo:'TRC',novoNF:'inválido'},{novaTipo:'EST'},{novoNF:''},{novoNF:'1234567890123'},{novoSEQ:'A'},
  {novoPedido:'A'},{novoPedido:'1'.repeat(21)},{novoCliente:' '},{novoCpf:'12'},{novoCpf:'12.345.678/0001-00'},{novoTelefone:'123'},
  {novoMotivo:''},{end_cep:'123'},{end_rua:''},{end_cidade:''}
];

function ambiente(prefix,dados,permitir,erro) {
  const chamadas=[];
  const obter=id=>{const v=dados[id.slice(prefix.length)];return {value:v,checked:v};};
  const catalogo=()=>{chamadas.push('catalogo:'+prefix);if(erro==='catalogo')throw Error('Catálogo inválido');};
  const cep=p=>{chamadas.push('cep:'+p);if(erro==='cep')throw Error('CEP inválido');};
  const pode=(acao,loja)=>{chamadas.push([acao,loja]);return permitir;};
  const cliente=(d,p)=>{chamadas.push('cliente:'+p);if(erro==='cliente')throw Error('Cliente inválido');};
  return {chamadas,obter,catalogo,cep,pode,cliente};
}
function compararLeitura(prefix,dados,permitir,erro) {
  const a=ambiente(prefix,dados,permitir,erro),b=ambiente(prefix,dados,permitir,erro);
  Object.assign(antigo,{$:a.obter,addressKeys,catResetEdit:{validate:a.catalogo},catResetNew:{validate:a.catalogo},validarCepDev8:a.cep,podeLoja:a.pode,validarClienteDev8:a.cliente});
  igual(resultado(()=>call(novo,'portalLerSolicitacao',prefix,b.obter,addressKeys,b.catalogo,b.cep,b.pode,b.cliente)),resultado(()=>call(antigo,'readNew',prefix)));
  igual(b.chamadas,a.chamadas);
}
test('abertura e edição preservam itens, compra inteira, entrega em loja e ordem de validação',()=>{
  for(const prefix of ['','ed_']) for(const v of variacoes) for(const permitir of [true,false]) for(const erro of [null,'catalogo','cep','cliente']){
    compararLeitura(prefix,{...campos,...v},permitir,erro);
  }
});
test('montagem da edição conserva protocolo, revisão e identidade de loja',()=>{
  const r={protocolo:'DEV-1',loja:'Loja 9',tipo:'DEV'};
  const a=ambiente('ed_',campos,true,null);
  Object.assign(antigo,{$:a.obter,addressKeys,catResetEdit:{validate:a.catalogo},validarCepDev8:a.cep,podeLoja:a.pode,validarClienteDev8:a.cliente});
  for(const sel of [null,{r,revisao:'a'.repeat(32)},{r:{...r,loja:'Outra'},revisao:'a'.repeat(32)}]){
    antigo.editSelected=sel;
    const d=call(antigo,'readNew','ed_');
    igual(resultado(()=>call(novo,'portalDadosEdicaoSolicitacao',d,sel)),resultado(()=>call(antigo,'editPayload')));
  }
});
test('resposta de edição mantém validações antes de preencher o formulário',()=>{
  const dados={numeroPedido:'1',cliente:{nome:'Teste',cpf:'123',telefone:'123'},motivo:'Teste',observacao:'',produtos:[{sku:'A',quantidade:'1'}],compraInteira:false,entregueEmLoja:false,endereco:{},nfPedido:'1',sequenciaCliente:'2'};
  for(const tipo of ['DEV','TRC']){
    const r={tipo,loja:'Loja 9',protocolo:'P1'};
    const d={...r,revisao:'a'.repeat(32),dados};
    for(const v of [null,{},d,{...d,tipo:'EST'},{...d,loja:'Outra'},{...d,protocolo:'P2'},{...d,revisao:'x'},{...d,dados:null},...([{cliente:null},{produtos:null},{produtos:[null]},{produtos:[{sku:1,quantidade:'1'}]},{compraInteira:1},{entregueEmLoja:1},{endereco:null},{motivo:null},{nfPedido:'A'},{sequenciaCliente:''}].map(x=>({...d,dados:{...dados,...x}})))]){
      igual(resultado(()=>call(novo,'portalValidarRespostaEdicao',r,v)),resultado(()=>call(antigo,'fillEdit',r,v)));
    }
  }
});
