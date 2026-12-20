#!/usr/bin/env python3
"""Gera QR Codes vetoriais para as rotas exclusivas de desenvolvimento."""
from pathlib import Path
from xml.sax.saxutils import escape
import qrcode

ORIGEM = "https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento"
ROTAS = {
    "coletor/acesso-qr.svg": "/coletor/index.html",
    "coletor/acesso-acougue-qr.svg": "/coletor/acougue.html?modo=acougue",
    "consulta-separacao/acesso-qr.svg": "/consulta-separacao/",
}

def svg_do_endereco(url: str) -> str:
    assert url.startswith(ORIGEM + "/"), "Endereço fora do ambiente de testes"
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,
                       box_size=1, border=4)
    qr.add_data(url)
    qr.make(fit=True)
    matriz = qr.get_matrix()
    lado = len(matriz)
    path = []
    for y, linha in enumerate(matriz):
        x = 0
        while x < lado:
            if not linha[x]:
                x += 1
                continue
            inicio = x
            while x < lado and linha[x]:
                x += 1
            largura = x - inicio
            path.append(f"M{inicio} {y}h{largura}v1h-{largura}z")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lado} {lado}" '
        f'shape-rendering="crispEdges" role="img">'
        f'<title>QR Code — {escape(url)}</title>'
        f'<rect width="{lado}" height="{lado}" fill="#fff"/>'
        f'<path fill="#000" d="{"".join(path)}"/>'
        f'</svg>\n'
    )

for destino, sufixo in ROTAS.items():
    url = ORIGEM + sufixo
    arquivo = Path(destino)
    assert arquivo.exists(), f"Arquivo público ausente: {arquivo}"
    arquivo.write_text(svg_do_endereco(url), encoding="utf-8")
    print(f"QR DEV validado: {destino}")
