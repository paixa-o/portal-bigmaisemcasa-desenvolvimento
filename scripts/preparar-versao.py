#!/usr/bin/env python3
"""Aplica a versão explicitada no commit, ou incrementa o patch automaticamente."""
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'global/js/config.js'
SW = ROOT / 'sw.js'
VERSION = r'v\d+\.\d+\.\d+'
CP = re.compile(r'^const VERSAO_PORTAL = "(' + VERSION + r')";', re.M)
SP = re.compile(r'^const CACHE_NAME = "portal-bigmais-dev-(' + VERSION + r')";', re.M)

def parts(version):
    return tuple(map(int, version[1:].split('.')))

def main():
    config, sw = CONFIG.read_text(encoding='utf-8'), SW.read_text(encoding='utf-8')
    versions, caches = CP.findall(config), SP.findall(sw)
    if len(versions) != 1 or versions != caches:
        raise SystemExit('Versão e cache divergentes; corrija antes de publicar.')
    current = versions[0]
    match = re.search(VERSION, os.environ.get('MSG_COMMIT', ''))
    major, minor, patch = parts(current)
    new = match[0] if match else f'v{major}.{minor}.{patch + 1}'
    if parts(new) < parts(current):
        raise SystemExit(f'Versão {new} é anterior à versão do código {current}.')
    before = os.environ.get('COMMIT_ANTERIOR', '')
    if re.fullmatch(r'[a-f0-9]{40}', before) and before != '0' * 40:
        previous = subprocess.run(['git', 'show', f'{before}:global/js/config.js'], cwd=ROOT, capture_output=True, text=True, check=True).stdout
        previous_versions = CP.findall(previous)
        if len(previous_versions) != 1 or parts(new) <= parts(previous_versions[0]):
            raise SystemExit('A nova versão deve ser maior que a versão anterior para renovar o cache.')
    CONFIG.write_text(CP.sub(f'const VERSAO_PORTAL = "{new}";', config), encoding='utf-8')
    SW.write_text(SP.sub(f'const CACHE_NAME = "portal-bigmais-dev-{new}";', sw), encoding='utf-8')
    print(f'Versão preparada: {new}')

if __name__ == '__main__':
    main()
