# Pato — app PWA de estudos de Patologia (Juliana)

PWA de estudo/organização da Juliana (Notas, Tarefas, Flashcards, Questões SBP, Atlas Vivo de Patologia e Glossário das Aulas WHO), otimizado para iPhone (Safari/PWA) e PC. Uso pessoal. Repo PÚBLICO: só código, nada de questões, dados de paciente, tokens ou logins.
Versão vigente: `versao.txt` (2.7.2 em 29/12/2026). Publicado em https://arturaragao.github.io/pato/.
Últimas versões: 2.7.0 (21/12) Notas com toggles SVG clicáveis no iPhone, edição de summary, alça sem sobrepor toggle, imagem após cor e arraste fácil de imagem; 2.7.1 (28/12) medidor de abertura (`medidor.js`; abrir com `?medir` mede no aparelho o tempo até ficar pronto e o que baixou); 2.7.2 (29/12) imagens das Notas guardam a qualidade original (sem reduzir a 1600 px nem regravar em JPEG). Histórico anterior: `docs/HISTORICO.md`.
Fonte da verdade dos dados: repo PRIVADO `arturaragao/pato-dados` (o app lê com a chave/auth de cada aparelho).
Kit UI v3.0 (19/12/2026): `vendor/kit-ui/kit-ui.css` e `vendor/kit-ui/kit-ui.js` incluídos e pré-cacheados no `sw.js`, com ponte semântica Lavanda & Sálvia escopada em `build/notas.css` (sem sobrescrever o visual das outras abas).

## Estrutura
- `fonte/` artefato-base; `build/` trocas e módulos (`montar.py`, `montar-node.js`, `notas.js`, `notas2.js`, `sync-notas.js`, `sync-fila.js`, `offline.js`, `busca.js`, `flashcards.js`, `questoes.js`, `pato-*.js`, `*.css`); `atlas/atlas-app.js`; `vendor/tiptap.js` e `vendor/kit-ui/`.
- `index.html` + `app.js` + `versao.txt` são GERADOS: nunca editar à mão. `shim.js` (GitHub/Worker `pato-auth`), `medidor.js` (tempo de abertura, `?medir`), `sw.js` (prefixo `pato-*`, offline e imagens), `manifest.webmanifest`, ícones.

## Comandos
- Gerar: `python build/montar.py` (ou `node build/montar-node.js`).
- Testar: `node --test teste/build.test.js teste/notas240.test.js teste/sync-notas.test.js teste/sync165.test.js teste/sync179.test.js teste/glossario.test.js`.
- Publicar: commit + push sozinho após testes e `auditar-segredo.ps1`.

## Regras vigentes
- Tema **Lavanda & Sálvia** (claro `#f6f4fa`/`#6f5aa8`/`#4a6655`, escuro `#17151d`/`#b9a8ec`/`#9cc0a8`) com contraste WCAG >= 4,5 nas cores do editor nos dois temas.
- Foco em **iPhone (Safari/PWA)**: alvos >= 44 px, inputs >= 16 px (anti-zoom), `cache: "reload"` no `sw.js`, `visualViewport` para teclado virtual, `pato-*` consistente em `sw.js` e `offline.js`.
- Notas: nunca perder texto (união de blocos por id, conflito do mesmo bloco arquivado em `notas-recuperadas`, toggles lazy protegidos, Recortar só apaga após copiar, Desfazer no toast).
- Imagens: manter a qualidade original em que foram baixadas (nunca reduzir resolução nem regravar em JPEG baixo; compressão só sem perda visível).
- Preservar Atlas Vivo de Patologia, Glossário das Aulas WHO e chaves `pato_*`.
- Sem "Recentes" na lateral esquerda das Notas (manter apenas filtro rápido com botão limpar).
