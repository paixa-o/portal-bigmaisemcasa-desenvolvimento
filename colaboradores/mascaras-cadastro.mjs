// Adaptador dos formatadores compartilhados em global/js/mascaras.js.
// Valores monetários são exibidos em BRL e enviados no formato decimal canônico.
const formatadores = {
  cpf: globalThis.portalMascaraCPF,
  telefone: globalThis.portalMascaraTelefone,
  moeda: (input) => {
    input.value = globalThis.portalMoedaDigitada(input.value);
  },
};

export function ligarMascarasCadastro(form) {
  const campos = [
    ['cpf', 'cpf', 11, 14],
    ['telefone', 'telefone', 11, 15],
    ['tarifaMotorista', 'moeda', 7, 16],
    ['tarifaAjudante', 'moeda', 7, 16],
  ];
  for (const [nome, tipo, max, tamanho] of campos) {
    const input = form.elements[nome];
    input.dataset.maxDigitos = String(max);
    input.maxLength = tamanho;
    const aplicar = () => {
      if (input.disabled || input.readOnly) return;
      const digits = input.value.replace(/\D/g, '');
      if (digits.length > max) {
        input.setCustomValidity('Valor acima do limite permitido.');
        return;
      }
      input.setCustomValidity('');
      formatadores[tipo](input);
    };
    if (tipo === 'moeda' && /^\d+(?:\.\d{1,2})?$/.test(input.value)) {
      input.value = Number(input.value).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      });
    } else aplicar();
    input.addEventListener('input', aplicar);
  }
}

export function moedaParaCadastro(valor) {
  if (!valor) return '';
  const canonico = globalThis.portalMoedaCanonica(valor);
  if (!canonico) throw Error('Confira o valor da tarifa.');
  return canonico.replace(/^R\$\s*/, '').replace(',', '.');
}
