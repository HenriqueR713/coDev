# Editor Online

Escreva, execute e pare código em **C, Python e JavaScript**, direto no navegador.
O código roda no navegador de quem abre a página: nada é instalado e nenhum servidor executa programas.

## Usar
- Escolha a linguagem, escreva e clique em **Executar** (ou `Ctrl+Enter`).
- Digite as entradas (`scanf`, `input()`, `prompt()`) no terminal à direita e tecle Enter.
- **Parar** interrompe o programa, mesmo em loop infinito.
- **Salvar** (ou `Ctrl+S`) grava o código em um arquivo, com o nome e a pasta que você escolher (pode ser `.txt`). **Abrir** carrega um arquivo do computador; **Novo** começa do zero.
- O painel de baixo tem as abas **Terminal** e **Erros**. Arraste a barra para mudar a altura ou use a seta para recolher.
- Erros aparecem em "Relatório de erros" (clique para ir à linha).
- O código fica salvo no navegador, separado por linguagem.

## Abrir sem digitar comandos
- **Windows:** dê dois cliques em `iniciar.bat`. Ele inicia o servidor e abre o navegador. Feche a janela preta para parar.
- **VS Code:** abra a pasta; o servidor inicia sozinho (aceite a permissão para tarefas automáticas na primeira vez) e basta abrir http://localhost:3000. Se não iniciar, use Terminal > Executar tarefa > "Iniciar Editor Online".
- Abrir o `index.html` direto, ou com Live Server, NÃO funciona: faltam os cabeçalhos COOP/COEP.

## Testar no seu computador
Precisa só do Node.js:
    npm.cmd start        (no PowerShell; em outros terminais: npm start)
Abra http://localhost:3000

## Publicar na Vercel (grátis)
Envie esta pasta para o GitHub e importe na Vercel, ou use `vercel` na pasta.
O `vercel.json` já traz os cabeçalhos COOP/COEP, necessários para o terminal interativo.
Não configure comando de build. O diretório de saída é `public`.

## Observações
- A primeira execução de cada linguagem baixa o motor (C: ~60 MB; Python: ~14 MB); depois o navegador guarda em cache.
- O compilador de C é o clang 8 em WebAssembly (2019): serve para C de faculdade, mas não aceita recursos novos.
- Em C, a saída do programa não usa buffer, para o texto aparecer antes do `scanf`.
- JavaScript: use `prompt("texto")` para ler uma linha do terminal.
- Licenças: wasm-clang (Apache-2.0 / LLVM) em `public/vendor/c`, Pyodide (MPL-2.0), Monaco (MIT), xterm (MIT).
