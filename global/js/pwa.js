function iniciarDetectorAtualizacaoPWA() {
  if (!("serviceWorker" in navigator)) return;

  const path = window.location.pathname;
  let swUrl = "./sw.js";
  if (
    path.includes("/solicitacoes/devolucao/") ||
    path.includes("/solicitacoes/estorno/") ||
    path.includes("/entregas/motorista/")
  ) {
    swUrl = "../../sw.js";
  } else if (
    path.includes("/solicitacoes/") ||
    path.includes("/entregas/") ||
    path.includes("/producao/") ||
    path.includes("/horas/") ||
    path.includes("/admin/")
  ) {
    swUrl = "../sw.js";
  }

  let recarregandoPorAtualizacao = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (recarregandoPorAtualizacao) return;
    recarregandoPorAtualizacao = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register(swUrl)
    .then((reg) => {
      if (reg.waiting) {
        mostrarBannerAtualizacao(reg.waiting);
      }

      reg.addEventListener("updatefound", () => {
        const novoWorker = reg.installing;
        if (!novoWorker) return;

        novoWorker.addEventListener("statechange", () => {
          if (
            novoWorker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            mostrarBannerAtualizacao(novoWorker);
          }
        });
      });

      setInterval(() => reg.update(), 5 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update();
      });
    })
    .catch(() => {});
}

function mostrarBannerAtualizacao(worker) {
  if (document.getElementById("banner-atualizacao-portal")) return;

  const banner = document.createElement("div");
  banner.id = "banner-atualizacao-portal";
  banner.style.cssText = [
    "position: fixed",
    "bottom: 18px",
    "right: 18px",
    "z-index: 99999",
    "background: #1e293b",
    "color: #ffffff",
    "padding: 12px 16px",
    "border-radius: 10px",
    "box-shadow: 0 10px 25px rgba(0,0,0,0.28)",
    "display: flex",
    "align-items: center",
    "gap: 12px",
    "font-family: inherit",
    "font-size: 14px",
  ].join(";");

  banner.innerHTML =
    "<span>Nova versão do portal disponível!</span>" +
    '<button type="button" id="btn-aplicar-atualizacao" style="background:#d32f2f;color:#fff;border:none;padding:7px 13px;border-radius:6px;font-weight:600;cursor:pointer;">Atualizar</button>';

  document.body.appendChild(banner);

  document
    .getElementById("btn-aplicar-atualizacao")
    .addEventListener("click", (e) => {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = "Atualizando...";
      worker.postMessage({ tipo: "ATIVAR_NOVA_VERSAO" });
    });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarDetectorAtualizacaoPWA);
} else {
  iniciarDetectorAtualizacaoPWA();
}
