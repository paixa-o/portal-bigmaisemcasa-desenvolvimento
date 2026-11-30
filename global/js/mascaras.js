// Máscaras comuns; cada tela mantém seu comportamento de validação.

function portalMascaraCPF(input, limparValidacao = true) {
  let value = input.value.replace(/\D/g, "").slice(0, 11);
  value = value.replace(/(\d{3})(\d)/, "$1.$2");
  value = value.replace(/(\d{3})(\d)/, "$1.$2");
  value = value.replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  input.value = value;
  if (limparValidacao) input.setCustomValidity("");
}

function portalMascaraTelefone(input, limparValidacao = true) {
  let value = input.value.replace(/\D/g, "").slice(0, 11);
  if (value.length > 10) {
    value = value.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  } else if (value.length > 6) {
    value = value.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
  } else if (value.length > 2) {
    value = value.replace(/(\d{2})(\d{0,5})/, "($1) $2");
  }
  input.value = value;
  if (limparValidacao) input.setCustomValidity("");
}

function portalMascaraCEP(input, limparValidacao = true) {
  let value = input.value.replace(/\D/g, "").slice(0, 8);
  value = value.replace(/(\d{5})(\d)/, "$1-$2");
  input.value = value;
  if (limparValidacao) input.setCustomValidity("");
}

function portalMascaraMoeda(input, limparValidacao = true) {
  let numeros = input.value.replace(/\D/g, "");
  if (numeros === "") {
    input.value = "";
    return;
  }
  const valorFloat = parseInt(numeros, 10) / 100;
  input.value = valorFloat.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  if (limparValidacao) input.setCustomValidity("");
}
