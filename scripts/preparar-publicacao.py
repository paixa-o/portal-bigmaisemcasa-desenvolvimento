#!/usr/bin/env python3
"""Publica somente a lista explícita de recursos DEV; falha se faltar algum."""
import shutil
import subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '_site'

def main():
    if OUT.exists():
        raise SystemExit('Remova _site antes de montar a publicação.')
    allowed = (ROOT / 'scripts/publicacao-dev.txt').read_text(encoding='utf-8').splitlines()
    tracked = set(subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode('utf-8').split('\0'))
    if len(allowed)!=len(set(allowed)) or not {'index.html','home.html','manifest.json','sw.js'}.issubset(allowed):
        raise SystemExit('Lista de publicação inválida.')
    for name in allowed:
        rel = Path(name)
        src = ROOT / rel
        if not name or name not in tracked or rel.is_absolute() or any(p.startswith('.') for p in rel.parts) or src.is_symlink() or not src.is_file() or not src.resolve().is_relative_to(ROOT):
            raise SystemExit(f'Recurso autorizado ausente/inválido: {name}')
    OUT.mkdir()
    for name in allowed:
        dest=OUT / name
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(ROOT / name,dest)
    print(f'{len(allowed)} arquivos da lista explícita preparados; legados não publicados.')
if __name__=='__main__':
    main()
