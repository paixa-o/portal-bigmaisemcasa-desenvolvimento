#!/usr/bin/env python3
"""Validação estática, local e sem acesso à API. Requer Python 3 e Node.js."""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(sys.argv[1]).resolve() if len(sys.argv) == 2 else Path(__file__).resolve().parent.parent
BASE = 'https://validacao.invalid/portal-bigmaisemcasa-desenvolvimento/'
PUBLIC = ('admin', 'entregas', 'global', 'home', 'horas', 'login', 'producao', 'solicitacoes')
ROOT_FILES = {'index.html', 'home.html', 'manifest.json', 'sw.js'}
SUFFIXES = {'.html', '.css', '.js', '.json', '.png', '.svg', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2'}
errors = []
counts = Counter()

def fail(where, message):
    errors.append(f'{where}: {message}')

def reference(owner, value, kind, scope=False):
    value = value.strip()
    if not value or value.startswith('#'):
        return None
    try:
        u = urlsplit(urljoin(BASE + owner.as_posix(), value))
    except ValueError as e:
        fail(owner, f'URL inválida ({kind}): {e}')
        return None
    if u.scheme != 'https' or u.netloc != 'validacao.invalid':
        return None  # Não consulta URLs externas.
    prefix = urlsplit(BASE).path
    if not u.path.startswith(prefix):
        fail(owner, f'{kind} sai da raiz do portal: {value}')
        return None
    rel = Path(unquote(u.path[len(prefix):]))
    target = (ROOT / rel).resolve()
    if not target.is_relative_to(ROOT):
        fail(owner, f'{kind} sai da raiz do portal: {value}')
        return None
    counts[kind] += 1
    if scope:
        exists = target.is_dir()
    else:
        if target.is_dir():
            target /= 'index.html'
        exists = target.is_file()
    if not exists:
        fail(owner, f'{kind} não encontrado: {value}')
        return None
    relative = target.relative_to(ROOT)
    if not scope and relative.as_posix() not in ROOT_FILES and not (relative.parts[0] in PUBLIC and relative.suffix.lower() in SUFFIXES and not any(p.startswith('.') for p in relative.parts)):
        fail(owner, f'{kind} aponta para arquivo fora da publicação: {value}')
        return None
    return relative.as_posix()

def check_js(path, label):
    counts['JavaScript'] += 1
    result = subprocess.run(['node', '--check', str(path)], capture_output=True, text=True)
    if result.returncode:
        fail(label, result.stderr.strip())

class Page(HTMLParser):
    def __init__(self, path, temporary):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.temp = temporary
        self.script = None
        self.part = []
        self.number = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for attr in ('src', 'href', 'poster', 'action'):
            if attrs.get(attr):
                reference(self.path, attrs[attr], 'Referência HTML')
        if tag == 'script' and not attrs.get('src'):
            typ = (attrs.get('type') or '').lower()
            if typ in ('', 'text/javascript', 'application/javascript', 'module'):
                self.script = typ
                self.part = []

    def handle_data(self, data):
        if self.script is not None:
            self.part.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.script is not None:
            self.number += 1
            suffix = '.mjs' if self.script == 'module' else '.cjs'
            temp = self.temp / f'inline{suffix}'
            temp.write_text(''.join(self.part), encoding='utf-8')
            check_js(temp, f'{self.path} (script interno {self.number})')
            self.script = None

def validate():
    if not shutil.which('node'):
        fail('Ambiente', 'Node.js não encontrado. Instale o Node.js antes de validar.')
        return
    files = sorted([p for p in ROOT.iterdir() if p.is_file() and p.suffix in ('.html', '.js', '.json', '.css')] +
                   [p for folder in PUBLIC for p in (ROOT / folder).rglob('*') if p.is_file()])
    with tempfile.TemporaryDirectory() as d:
        temp = Path(d)
        for path in files:
            rel = path.relative_to(ROOT)
            suffix = path.suffix.lower()
            if suffix == '.js':
                check_js(path, rel)
            elif suffix == '.html':
                counts['HTML'] += 1
                Page(rel, temp).feed(path.read_text(encoding='utf-8'))
            elif suffix == '.css':
                counts['CSS'] += 1
                content = re.sub(r'/\*.*?\*/', '', path.read_text(encoding='utf-8'), flags=re.S)
                for m in re.finditer(r'url\(\s*[\'"]?([^\)\'\"]+)[\'"]?\s*\)', content, re.I):
                    reference(rel, m[1], 'Referência CSS')
            elif suffix == '.json':
                counts['JSON'] += 1
                try:
                    data = json.loads(path.read_text(encoding='utf-8'))
                    if path.name == 'manifest.json':
                        counts['Manifesto'] += 1
                        for key in ('start_url', 'scope'):
                            if not isinstance(data.get(key), str) or not data[key]:
                                fail(rel, f'campo obrigatório ausente: {key}')
                            else:
                                reference(rel, data[key], 'Referência manifesto', scope=(key == 'scope'))
                        for icon in data.get('icons', []):
                            icon_path = reference(rel, icon['src'], 'Referência manifesto')
                            if icon_path and icon_path.endswith('.png'):
                                b = (ROOT / icon_path).read_bytes()
                                if len(b) < 24 or b[:8] != b'\x89PNG\r\n\x1a\n':
                                    fail(rel, f'PNG inválido: {icon_path}')
                                else:
                                    size = f'{int.from_bytes(b[16:20], "big")}x{int.from_bytes(b[20:24], "big")}'
                                    if size not in icon.get('sizes', '').split():
                                        fail(rel, f'ícone {icon_path} tem {size}, manifesto declara {icon.get("sizes")}')
                except (ValueError, KeyError, TypeError, AttributeError) as e:
                    fail(rel, f'JSON/manifesto inválido: {e}')
    for name in ('.vscode/settings.json',):
        p = ROOT / name
        if p.exists():
            try:
                json.loads(p.read_text(encoding='utf-8'))
                counts['JSON'] += 1
            except ValueError as e:
                fail(name, str(e))
    config = (ROOT / 'global/js/config.js').read_text(encoding='utf-8')
    sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
    v = re.findall(r'^const VERSAO_PORTAL = "(v\d+\.\d+\.\d+)";', config, re.M)
    c = re.findall(r'^const CACHE_NAME = "portal-bigmais-dev-(v\d+\.\d+\.\d+)";', sw, re.M)
    if len(v) != 1 or v != c:
        fail('Versão', 'config.js e sw.js precisam ter a mesma versão e o cache deve ser de desenvolvimento.')
    else:
        print(f'Versão conferida: {v[0]}')
    m = re.search(r'const ARQUIVOS_CACHE\s*=\s*(\[.*?\]);', sw, re.S)
    cached = set()
    try:
        entries = json.loads(m[1]) if m else None
        if not isinstance(entries, list) or not entries:
            raise ValueError('lista ausente ou vazia')
        for entry in entries:
            if not isinstance(entry, str) or not entry.startswith('./'):
                fail('sw.js', f'recurso não relativo: {entry!r}')
                continue
            target = reference(Path('sw.js'), entry, 'Recurso cache')
            if target:
                if target in cached:
                    fail('sw.js', f'recurso duplicado: {entry}')
                cached.add(target)
                if Path(target).suffix not in ('.html', '.js', '.css', '.json', '.png', '.svg', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2') or target.split('/')[0] not in PUBLIC + ('index.html','home.html','manifest.json'):
                    fail('sw.js', f'recurso não permitido no cache estático: {entry}')
        for required in ('index.html','home.html','manifest.json','global/js/config.js','global/js/pwa.js','entregas/motorista/index.html','entregas/motorista/manifest.json'):
            if required not in cached:
                fail('sw.js', f'recurso essencial ausente do cache: {required}')
    except (ValueError, TypeError) as e:
        fail('sw.js', f'lista de cache inválida: {e}')
    if (ROOT / '.github/workflows/sync-bigmais.yml').exists():
        fail('Isolamento', 'sync-bigmais.yml não deve existir no desenvolvimento.')
    for label, count in sorted(counts.items()):
        print(f'{label}: {count}')

if __name__ == '__main__':
    try:
        validate()
    except (OSError, UnicodeError) as e:
        fail('Arquivos', str(e))
    if errors:
        print('\nVALIDAÇÃO REPROVADA:', file=sys.stderr)
        for error in errors:
            print(f'- {error}', file=sys.stderr)
        sys.exit(1)
    print('\nVALIDAÇÃO APROVADA (estática; não testa a API ou o navegador).')
