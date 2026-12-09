import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const ctx=vm.createContext({PORTAL_ENSAIO:false});
vm.runInContext(ler('../solicitacoes/comunicacoes.js'),ctx);
for(const tipo of ['DEV','TRC','EST']) for(const status of ['Em andamento','Concluída','Cancelada',...(tipo==='EST'?['Aguardando Financeiro']:[])]) {
  test('mensagem sem convite ou URL de acompanhamento: '+tipo+' '+status,()=>{
    const o={tipo,status,documentosLiberados:true,protocolo:tipo+'-261209-0001',numeroPedido:'123',cliente:{nome:'Cliente teste'},produtos:[],compraInteira:true,valorDevolvido:'R$ 12,00'};
    const texto=ctx.devComMontar(o,'whatsapp').texto;
    assert.ok(texto.includes(o.protocolo));
    assert.doesNotMatch(texto,/https?:\/\/|acompanhe|acompanhamento|pelo link/i);
  });
}
test('controlador separa cópia do endereço e texto do WhatsApp e comprovante',()=>{
  const s=ler('../global/js/portal-supabase.js');
  assert.doesNotMatch(s,/portalMensagemComAcompanhamento/);
  assert.match(s,/copiar\.textContent = 'Copiar link'/);
  assert.match(s,/navigator\.clipboard\.writeText\(link\)/);
  assert.match(s,/\$\('pdfTexto'\)\.value = m\.texto \+ '\\n\\nSegue o comprovante em PDF\.'/);
  assert.match(s,/portalAcaoConsultaCliente\(\$\('pdfAcompanhamentoCliente'\)/);
  assert.match(s,/portalAcaoConsultaCliente\(\$\('comDev4Dados'\)/);
  assert.match(ler('../index.html'),/id="pdfAcompanhamentoCliente"/);
});
