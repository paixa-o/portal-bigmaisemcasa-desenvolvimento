// Catálogo temporário: somente identificadores e rótulos de lojas autorizadas.
const CHAVE = 'bigmais.colaboradores.catalogo.dev';
const demonstracao = [
  { id: '05', rotulo: 'Loja 05 (demonstração)' },
  { id: '09', rotulo: 'Loja 09 (demonstração)' },
];

export function lerCatalogoLojas() {
  try {
    const valor = sessionStorage.getItem(CHAVE);
    sessionStorage.removeItem(CHAVE);
    const dados = JSON.parse(valor);
    if (dados && Number.isFinite(dados.emitidoEm) &&
        Date.now() >= dados.emitidoEm && Date.now() - dados.emitidoEm < 60000 &&
        Array.isArray(dados.lojas) && dados.lojas.length &&
        dados.lojas.every(l => typeof l.id === 'string' && l.id && typeof l.rotulo === 'string' && l.rotulo) &&
        new Set(dados.lojas.map(l => l.id)).size === dados.lojas.length) {
      return { lojas: dados.lojas, origem: 'portal' };
    }
  } catch {
    // Nenhum dado pessoal ou credencial é lido; acesso direto permanece demonstrativo.
  }
  return { lojas: demonstracao, origem: 'demonstracao' };
}
