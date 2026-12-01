(() => {
  const $ = id => document.getElementById(id), grade=$("grade-modulos-home"), sair=$("btn-sair-dev");
  let consultando=false, encerrando=false;
  function ocultar(){grade.hidden=true;grade.replaceChildren();$("nome-usuario-logado").textContent="Sessão DEV";$("detalhe-usuario-logado").textContent="";}
  function render(d){
    $("nome-usuario-logado").textContent=String(d.usuario.nome);
    $("detalhe-usuario-logado").textContent=[d.usuario.cargo,...d.lojasAutorizadas].join(" • ");
    const itens=[["Solicitações",d.permissoes.solicitacoes],["Entregas",d.permissoes.entregas||d.permissoes.admin],["Administração",d.permissoes.admin],["Produção",d.permissoes.producao]];
    grade.replaceChildren();
    for(const [nome,ok] of itens){if(!ok)continue;const admin=nome==="Administração";const sol=nome==="Solicitações";const ent=nome==="Entregas"&&(d.permissoes.admin===true||d.permissoes.entregas===true);const card=document.createElement(admin||sol||ent?"a":"div");card.className="card-modulo";if(admin)card.href="admin/usuarios.html";else if(sol)card.href="solicitacoes/index.html";else if(ent)card.href="entregas/lancamentos-dev.html";else card.setAttribute("aria-disabled","true");const t=document.createElement("strong"),s=document.createElement("small");t.textContent=nome;s.textContent=admin?"Gerenciar cadastros de teste e emitir códigos":sol?"Devoluções, trocas e estornos fictícios":ent?"Lançamentos e comissões fictícias":"Permitido pelo servidor — integração pendente";card.append(t,s);grade.append(card);}
    const horas=document.createElement("a");horas.className="card-modulo";horas.href="horas/index.html";horas.textContent="Cálculo de Horas";grade.append(horas);
    $("aviso-home-dev").textContent="Ambiente DEV — autenticação confirmada. Administração, Solicitações e Entregas disponíveis conforme autorização; módulo Produção ainda bloqueado. Motoristas têm acesso individual pela tela de login.";grade.hidden=false;
  }
  async function conferir(){
    if(consultando||encerrando)return;consultando=true;ocultar();
    try{const d=await devAuthConsultar();if(encerrando)return;if(!d){window.location.replace("index.html?sessao=encerrada");return;}render(d);}
    catch(_){if(!encerrando)$("aviso-home-dev").textContent="Não foi possível confirmar a sessão. Confira a conexão; os módulos permanecem bloqueados.";}
    finally{consultando=false;if(!encerrando)sair.disabled=false;}
  }
  sair.addEventListener("click",async()=>{if(encerrando)return;encerrando=true;sair.disabled=true;ocultar();const ok=await devAuthSair();window.location.replace(ok?"index.html":"index.html?saida=local");});
  $("versao-home").textContent=`Portal Bigmais em Casa • ${VERSAO_PORTAL}`;
  window.addEventListener("pageshow",()=>conferir());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)conferir();});
  setInterval(()=>{if(!document.hidden)conferir();},60000);
  conferir();
})();
