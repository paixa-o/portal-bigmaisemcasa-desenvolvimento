#!/usr/bin/env python3
import runpy
import tempfile
import unittest
from pathlib import Path

f = runpy.run_path(str(Path(__file__).with_name('conferir-infraestrutura-dev.py')))
origens = f['conferir_origens']
artefato = f['conferir_artefato']

class Origens(unittest.TestCase):
    def test_caminhos_diferentes(self):
        with self.assertRaises(ValueError): origens('https://paixa-o.github.io/dev/', 'https://paixa-o.github.io/prod/')
    def test_porta_padrao(self):
        with self.assertRaises(ValueError): origens('https://SITE.example:443/dev','https://site.example/prod')
    def test_subdominios(self):
        self.assertEqual(origens('https://dev.example.com/','https://prod.example.com/'),('dev.example.com','prod.example.com'))
    def test_http(self):
        with self.assertRaises(ValueError): origens('http://dev.example.com/','https://prod.example.com/')
    def test_credenciais(self):
        with self.assertRaises(ValueError): origens('https://a@dev.example.com/','https://prod.example.com/')
    def test_parametros(self):
        with self.assertRaises(ValueError): origens('https://dev.example.com/?a=b','https://prod.example.com/')

class Artefato(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name); self.out = self.root / '_site'; self.out.mkdir()
        (self.root/'scripts').mkdir()
        self.nomes = ['index.html','home.html','manifest.json','sw.js']
        self.lista = self.root/'scripts/publicacao-dev.txt'; self.lista.write_text('\n'.join(self.nomes),encoding='utf-8')
        for n in self.nomes:
            (self.root/n).write_text(n); (self.out/n).write_text(n)
    def test_ok(self): self.assertEqual(artefato(self.root,self.out),4)
    def test_extra(self):
        (self.out/'legado.js').write_text('x')
        with self.assertRaises(ValueError): artefato(self.root,self.out)
    def test_falta(self):
        (self.out/'home.html').unlink()
        with self.assertRaises(ValueError): artefato(self.root,self.out)
    def test_conteudo(self):
        (self.out/'home.html').write_text('alterado')
        with self.assertRaises(ValueError): artefato(self.root,self.out)
    def test_link(self):
        (self.out/'home.html').unlink(); (self.out/'home.html').symlink_to(self.root/'home.html')
        with self.assertRaises(ValueError): artefato(self.root,self.out)
    def test_travessia(self):
        self.lista.write_text('\n'.join(self.nomes+['../segredo']))
        with self.assertRaises(ValueError): artefato(self.root,self.out)
    def test_duplicata(self):
        self.lista.write_text('\n'.join(self.nomes+['home.html']))
        with self.assertRaises(ValueError): artefato(self.root,self.out)

if __name__ == '__main__': unittest.main(verbosity=2)
