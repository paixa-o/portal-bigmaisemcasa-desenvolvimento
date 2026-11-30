#!/usr/bin/env python3
"""Copia somente arquivos estáticos rastreados pelo Git para o artefato Pages."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '_site'
DIRS = {'admin', 'entregas', 'global', 'home', 'horas', 'login', 'producao', 'solicitacoes'}
ROOT_FILES = {'index.html', 'home.html', 'manifest.json', 'sw.js'}
SUFFIXES = {'.html', '.css', '.js', '.json', '.png', '.svg', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2'}

def main():
    if OUT.exists():
        raise SystemExit('A pasta _site já existe; remova-a antes de montar a publicação.')
    OUT.mkdir()
    raw = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT)
    n = 0
    for name in raw.decode('utf-8').split('\0'):
        if not name:
            continue
        rel = Path(name)
        if name not in ROOT_FILES and not (rel.parts[0] in DIRS and rel.suffix.lower() in SUFFIXES and not any(p.startswith('.') for p in rel.parts)):
            continue
        src = ROOT / rel
        if src.is_symlink() or not src.is_file() or not src.resolve().is_relative_to(ROOT):
            raise SystemExit(f'Arquivo de publicação inválido: {name}')
        dest = OUT / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        n += 1
    for name in ROOT_FILES:
        if not (OUT / name).is_file():
            raise SystemExit(f'Arquivo essencial ausente: {name}')
    print(f'{n} arquivos estáticos preparados. Documentação e ferramentas ficam no repositório.')

if __name__ == '__main__':
    main()
