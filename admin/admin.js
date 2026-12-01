// 10.10B1. Nenhum cadastro, token adicional ou código é persistido nesta tela.
(() => {
  const $=id=>document.getElementById(id), painel=$("painel"), status=$("status"), atualizar=$("atualizar"), codigo=$("codigo-valor");
  let ocupado=false, epoch=0, expira=0, admin=false;
  function mensagem(t){status.textContent=t;}
  function limparCodigo(){codigo.value="";$("codigo-info").textContent="";$("codigo-painel").hidden=true;expira=0;}
  function ocultar(){admin=false;epoch++;painel.hidden=true;for(const id of ["usuarios","perfis","lojas"])$(id).replaceChildren();limparCodigo();}
  function linha(id,campos){const tr=document.createElement("tr");for(const v of campos){const td=document.createElement("td");td.textContent=String(v??"");tr.append(td);}$(id).append(tr);return tr;}
  function controles(){atualizar.disabled=ocupado;for(const b of painel.querySelectorAll("button"))b.disabled=ocupado;}
  function atual(s,e){return epoch===e&&devAuthLer()?.token===s.token&&!document.hidden;}
  async function carregar(){
    if(ocupado)return;ocultar();ocupado=true;controles();mensagem("Verificando autorização no servidor...");const s=devAuthLer(),e=epoch;
    try{
      if(!s){location.replace("../index.html?sessao=encerrada");return;}
      const sess=await devAuthConsultar();if(!sess){location.replace("../index.html?sessao=encerrada");return;}
      if(!atual(s,e))return;
      if(sess.permissoes.admin!==true){mensagem("Acesso restrito ao administrador.");atualizar.hidden=true;return;}
      atualizar.hidden=false;
      const r=await devAuthPost({acao:"listarUsuarios",token:s.token});if(!atual(s,e))return;
      if(!r.sucesso||![r.usuarios,r.perfis,r.lojas].every(Array.isArray)){mensagem("Administração indisponível. Confira a habilitação no Apps Script.");return;}
      for(const u of r.usuarios){const tr=linha("usuarios",[u.usuarioId,u.nome,u.cargo,u.lojas,u.status,u.cadastrado?"Cadastrada":"Sem senha"]),td=document.createElement("td");if(u.status==="Ativo"){const b=document.createElement("button");b.type="button";b.textContent=u.cadastrado?"Redefinir senha":"Primeiro acesso";b.addEventListener("click",()=>emitir(u));td.append(b);}else td.textContent="Inativo";tr.append(td);}
      const sim=v=>v===true?"Sim":"Não";
      for(const f of r.perfis)linha("perfis",[f.nome,f.nivel,sim(f.solicitacoes),sim(f.entregas),sim(f.producao),sim(f.criarUsuarios)]);
      for(const l of r.lojas)linha("lojas",[l.numero,l.nome]);
      admin=true;painel.hidden=false;mensagem("Cadastros conferidos no servidor.");
    }catch(_){mensagem("Não foi possível consultar a administração. Verifique a conexão e atualize.");atualizar.hidden=false;}
    finally{ocupado=false;controles();if(epoch!==e&&!document.hidden)carregar();}
  }
  async function emitir(u){
    if(ocupado||!admin)return;const s=devAuthLer();if(!s){ocultar();location.replace("../index.html?sessao=encerrada");return;}
    if(!window.confirm("Gerar um código de uso único para "+u.usuarioId+"?"))return;
    limparCodigo();ocupado=true;controles();const e=epoch;mensagem("Emitindo código...");
    try{
      const r=await devAuthPost({acao:"emitirCodigoAcesso",token:s.token,usuarioId:u.usuarioId,finalidade:u.cadastrado?"redefinicao":"primeiro-acesso"});
      if(!atual(s,e))return;
      if(!r.sucesso){mensagem(r.incerto?"Resultado indeterminado. Confira antes de emitir outro código.":"Código não emitido ou operação indisponível. Atualize os cadastros.");return;}
      const fim=Date.parse(r.expiraEm);if(!devAuthTokenValido(r.codigo)||!(fim>Date.now())){mensagem("Resposta inválida. Confira antes de repetir.");return;}
      expira=fim;codigo.value=r.codigo;$("codigo-info").textContent=u.usuarioId+" — válido até "+new Date(fim).toLocaleString("pt-BR");$("codigo-painel").hidden=false;mensagem("Código emitido. Copie e entregue somente ao titular.");codigo.focus();codigo.select();
    }catch(_){mensagem("Não foi possível confirmar a emissão. Não repita automaticamente.");}
    finally{ocupado=false;controles();if(epoch!==e&&!document.hidden)carregar();}
  }
  $("copiar").addEventListener("click",async()=>{if(!codigo.value||Date.now()>=expira){limparCodigo();return;}try{await navigator.clipboard.writeText(codigo.value);mensagem("Código copiado. Não compartilhe com terceiros.");}catch(_){codigo.focus();codigo.select();mensagem("Selecione e copie o código manualmente.");}});
  $("fechar-codigo").addEventListener("click",limparCodigo);atualizar.addEventListener("click",carregar);
  window.addEventListener("pagehide",ocultar);window.addEventListener("pageshow",e=>{if(e.persisted)carregar();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)ocultar();else carregar();});
  setInterval(()=>{if(expira&&Date.now()>=expira)limparCodigo();if(!document.hidden&&!devAuthLer()){ocultar();location.replace("../index.html?sessao=encerrada");}},1000);
  $("versao").textContent="Portal Bigmais em Casa • "+VERSAO_PORTAL;carregar();
})();
