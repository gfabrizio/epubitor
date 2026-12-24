# Epubitor

[![Testes](https://github.com/gfabrizio/epubitor/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/gfabrizio/epubitor/actions/workflows/tests.yml)
[![Playwright](https://img.shields.io/badge/Playwright-Chromium-247748)](tests/editor.spec.js)
[![EPUBCheck](https://img.shields.io/badge/EPUBCheck-5.2.1-6640dc)](.github/workflows/tests.yml)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-gfabrizio-FFDD00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/gfabrizio)

Editor web em português para preparar livros de texto fluido em EPUB. Edite um capítulo e acompanhe a paginação ao lado, com perfis de Kindle Paperwhite, Kindle Básico, Kobo Clara e Kobo Libra.

![Editor com sumário, texto e prévia do livro Além da Neblina](docs/editor.png)

## Rodar localmente

Use Node.js 24 e npm.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. A primeira sessão traz um livro de exemplo editável. Para gerar o site estático em `dist/`, execute `npm run build`. Sirva o site por HTTPS ou localhost.

## Preparar um livro

1. Clique em **Abrir** para importar um EPUB ou em **Novo livro** para criar um EPUB 3. Clique na capa para editar título, autor, idioma e imagem de capa.
2. Use **+** no sumário para criar capítulos. O menu **…** permite mudar o título, a posição ou excluir um capítulo. Edite o texto diretamente na coluna central. A colagem usa texto simples.
3. Em **Layout do livro**, defina margens, entrelinhas e recuo. Essas opções entram no CSS exportado. Em **Aa**, simule preferências do leitor sem alterar o arquivo.
4. Selecione um dispositivo e use as setas para virar páginas. A contagem é por capítulo.
5. Clique em **Exportar EPUB** ou pressione **Ctrl+S** ou **⌘S** para baixar uma cópia. Antes de publicar, confira o arquivo no Kindle Previewer e nos aparelhos de destino.

O navegador mantém **um único rascunho em EPUB** no IndexedDB. Espere aparecer **Salvo localmente** antes de fechar a aba. Exporte uma cópia antes de abrir outro livro, mudar de navegador ou limpar os dados do site. O editor não envia o manuscrito a um servidor.

## Compatibilidade e limites

- A prévia é uma simulação com CSS no navegador. Fontes, medidas, margens e quebras de página podem mudar no aparelho ou após a conversão do KDP. A publicação é manual.
- A importação espera EPUB 2 ou 3 com capítulos em XHTML, até 100 MB compactados e 150 MB descompactados. Arquivos com criptografia ou fontes ofuscadas são recusados.
- Ao alterar a estrutura, o editor recria o sumário em um nível, com uma entrada por arquivo de leitura. Confira referências internas após excluir capítulos.
- Guarde o original de livros com layout fixo, SVG, fórmulas, scripts ou multimídia. O editor visual pode remover conteúdo complexo ao editar o capítulo. A troca de capa altera o recurso de capa do pacote. Confira páginas de capa próprias do livro separadamente.

## Testar

```sh
npx playwright install chromium
npm test
```

Os testes cobrem criação, edição, persistência, reimportação, imagem interna, capa, navegação, arquivo inválido e verificações automáticas de acessibilidade em três larguras. O [workflow de testes](.github/workflows/tests.yml) executa o build, roda os testes e valida os arquivos gerados em `test-results/` com EPUBCheck.
