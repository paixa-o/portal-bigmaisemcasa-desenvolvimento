#!/usr/bin/env python3
"""Checagens locais, sem rede; não acessa credenciais nem a API."""
import argparse
import sys
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent


def origem(url):
    if any(c.isspace() or ord(c) < 32 for c in url) or '\\' in url:
        raise ValueError('URL inválida.')
    p = urlsplit(url)
    if (p.scheme != 'https' or not p.hostname or p.username is not None
            or p.password is not None or p.query or p.fragment
            or p.port not in (None, 443)):
        raise ValueError('Informe o endereço HTTPS final, sem credenciais, parâmetros, fragmento ou porta alternativa.')
    host = p.hostname.rstrip('.').encode('idna').decode('ascii').lower()
    if not host or '.' not in host:
        raise ValueError('Informe um hostname público completo.')
    return host


def conferir_origens(dev, prod):
    d, p = origem(dev), origem(prod)
    if d == p:
        raise ValueError('DEV e PROD continuam no mesmo hostname; caminhos diferentes não isolam o navegador.')
    return d, p


def conferir_artefato(root, out):
    lista = (root / 'scripts/publicacao-dev.txt').read_text(encoding='utf-8').splitlines()
    if len(lista) != len(set(lista)) or not {'index.html','home.html','manifest.json','sw.js'}.issubset(lista):
        raise ValueError('Lista de publicação inválida.')
    for nome in lista:
        p = PurePosixPath(nome)
        if not nome or p.is_absolute() or '\\' in nome or p.as_posix() != nome or any(x.startswith('.') for x in p.parts):
            raise ValueError(f'Caminho não permitido: {nome}')
    if not out.is_dir() or out.is_symlink():
        raise ValueError('Artefato ausente ou inválido.')
    reais = set()
    for item in out.rglob('*'):
        if item.is_symlink():
            raise ValueError(f'Link simbólico no artefato: {item.relative_to(out)}')
        if item.is_file():
            reais.add(item.relative_to(out).as_posix())
        elif not item.is_dir():
            raise ValueError('Tipo de arquivo não permitido no artefato.')
    if reais != set(lista):
        raise ValueError(f'Lista divergente: extras={sorted(reais-set(lista))}; faltantes={sorted(set(lista)-reais)}')
    for nome in lista:
        src = root / nome
        if not src.is_file() or src.is_symlink() or not src.resolve().is_relative_to(root.resolve()):
            raise ValueError(f'Arquivo-fonte inválido: {nome}')
        if src.read_bytes() != (out / nome).read_bytes():
            raise ValueError(f'Conteúdo divergente: {nome}')
    return len(reais)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='acao', required=True)
    a = sub.add_parser('artefato'); a.add_argument('pasta', type=Path)
    o = sub.add_parser('origens'); o.add_argument('dev'); o.add_argument('prod')
    args = parser.parse_args()
    try:
        if args.acao == 'artefato':
            n = conferir_artefato(ROOT, args.pasta)
            print(f'ARTEFATO DEV CONFERIDO: {n} arquivos autorizados, conteúdo idêntico à fonte.')
        else:
            d, p = conferir_origens(args.dev, args.prod)
            print(f'HOSTNAMES DISTINTOS: DEV={d}; PROD={p}. Confirme os endereços finais no navegador. Sem teste de DNS, TLS, redirecionamento ou cookies.')
    except (ValueError, OSError) as e:
        print(f'REPROVADO: {e}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
