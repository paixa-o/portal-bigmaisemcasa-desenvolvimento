function atualizarKPIs(lista) {
  const total = lista.length;
  const emAndamento = lista.filter(
    (s) => s.status === "Em andamento" || s.status === "Aguardando Financeiro"
  ).length;
  const concluidas = lista.filter((s) => s.status === "Concluída").length;
  const canceladas = lista.filter((s) => s.status === "Cancelada").length;

  document.getElementById("kpi-total").textContent = total;
  document.getElementById("kpi-andamento").textContent = emAndamento;
  document.getElementById("kpi-concluida").textContent = concluidas;
  document.getElementById("kpi-cancelada").textContent = canceladas;
}

