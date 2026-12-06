// Pato 1.2.0 (celular + Flashcards por tema + aba Estudar): lógica pura e estrutura do HTML/CSS gerados. Dados fictícios.
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(raiz, 'build', 'extra.css'), 'utf8');
const deq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);   // resultados de vm vêm de outro contexto
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// extrai "function nome(...){...}" do app.js (chaves balanceadas)
function fn(nome) {
  const i = app.indexOf('function ' + nome + '(');
  assert.ok(i >= 0, 'função ausente no app.js: ' + nome);
  let d = 0, k = app.indexOf('){', i) + 1;
  for (let j = k; j < app.length; j++) { if (app[j] === '{') d++; else if (app[j] === '}' && --d === 0) return app.slice(i, j + 1); }
  throw new Error('chaves não fecham: ' + nome);
}
const linha = prefixo => { const i = app.indexOf(prefixo); assert.ok(i >= 0, 'linha ausente: ' + prefixo); return app.slice(i, app.indexOf('\n', i)); };

test('painel de páginas fecha ao abrir uma página no celular (e não mexe no PC)', () => {
  const mk = (movel, latMov) => {
    const cls = new Set(), attrs = {};
    const corpo = { classList: { add: c => cls.add(c) } };
    const ctx = { NT: { latMov }, ntMovel: () => movel, cls, attrs,
      document: { querySelector: s => s === '.nt-corpo' ? corpo : null, getElementById: id => id === 'nt_lat_bt' ? { setAttribute: (k, v) => { attrs[k] = v } } : null } };
    vm.runInNewContext(fn('ntLateralFechaMovel') + ';ntLateralFechaMovel()', ctx);
    return ctx;
  };
  const a = mk(true, true);
  assert.equal(a.NT.latMov, false); assert.ok(a.cls.has('lat-off')); assert.equal(a.attrs['aria-expanded'], 'false');
  const b = mk(false, true); assert.equal(b.NT.latMov, true); assert.equal(b.cls.size, 0);
  assert.match(fn('ntPainelAbre'), /ntLateralFechaMovel\(\)/, 'ntPainelAbre chama o fechamento');
});

test('árvore de temas dos flashcards: agrupa por área/tema/subtema, conta cards e usa "Sem tema"', () => {
  const ctx = { norm, fcSelTemas: new Set() };
  vm.runInNewContext(linha('const fcFolhaChave=') + '\n' + fn('fcArvoreTemas') + ';ctx.f=fcArvoreTemas;ctx.k=fcFolhaChave', Object.assign(ctx, { ctx }));
  const P = (a, t, s) => ({ a, t, s, aNome: a === 'tor' ? 'Tórax' : 'Abdome' });
  const it = (p, venc, novo) => ({ p, venc: !!venc, novo: !!novo });
  const arv = ctx.f([
    it(P('tor', 'Infecções', 'Pneumonia'), 1, 0), it(P('tor', 'Infecções', 'Pneumonia'), 0, 1), it(P('tor', 'Infecções', 'Tuberculose'), 0, 1),
    it(P('dig', 'Fígado', ''), 1, 0), it(P('dig', '', ''), 0, 1), it(null, 0, 1), it(null, 1, 0)]);
  deq(arv.areas.map(a => [a.label, a.n]), [['Tórax', 3], ['Abdome', 2]]);
  const tor = arv.areas[0];
  assert.equal(tor.venc, 1); assert.equal(tor.novo, 2);
  deq(tor.filhos.map(t => [t.label, t.n]), [['Infecções', 3]]);
  deq(tor.filhos[0].filhos.map(s => [s.label, s.n, s.venc, s.novo]), [['Pneumonia', 2, 1, 1], ['Tuberculose', 1, 0, 1]]);
  assert.equal(tor.folhas.length, 2, 'folhas = subtemas distintos');
  assert.equal(arv.sem.n, 2); assert.equal(arv.sem.label, 'Sem tema'); deq(arv.sem.folhas, ['__sem__']);
  assert.equal(ctx.f([]).sem, null);
  // folha: cartão de nível raso (só área) não colide com subtema de mesmo tema
  assert.notEqual(ctx.k(P('dig', 'Fígado', '')), ctx.k(P('dig', 'Fígado', 'Esteatose')));
});

test('flashcard em revisão: "↺ Frente" vem DEPOIS dos 4 botões de nota e fora do rodapé do cartão', () => {
  const src = fs.readFileSync(path.join(raiz, 'build', 'flashcards.js'), 'utf8');
  const g1 = src.indexOf('<div class="fcg-fix"><div class="fcg"><button class="g1'), g4 = src.indexOf('<button class="g4', g1), fr = src.indexOf('class="fc-frente"');
  assert.ok(g1 > 0 && g4 > g1 && fr > g4, 'ordem no DOM: g1..g4 e depois fc-frente');
  assert.equal(src.split('class="fc-frente"').length - 1, 1, 'só um botão Frente');
  const rod = src.slice(src.indexOf('const avHtml='), src.indexOf('const barra=fcBarra()'));
  assert.ok(!rod.includes('fc-frente'), 'rodapé do cartão não tem mais o Frente');
  assert.match(css, /\.fcg-fix,\.fc-mostra\{position:sticky;bottom:calc\(64px \+ env\(safe-area-inset-bottom/, 'notas e "Mostrar resposta" ficam acima da barra');
});

test('barra de abas do celular: sem esconder ao rolar, só some com o teclado aberto, e nada fica por baixo dela', () => {
  const m = css.slice(css.indexOf('/* 1.2.0: celular'));
  assert.ok(!/ed-foco header nav\{display:none/.test(m), 'não some só por foco no editor');
  assert.match(m, /body\.kb-on header nav\{display:none\}/);
  assert.match(m, /body\.emquiz header nav\{display:flex!important\}/, 'layouts de questão não a escondem');
  assert.match(m, /body main,body\.emquiz main\{padding-bottom:calc\(152px \+ env\(safe-area-inset-bottom,0px\)\)!important\}/);
  assert.match(m, /header nav\{position:fixed;[^}]*bottom:0/);
  // o único listener de rolagem mexe na barra do topo das Notas (.nt-topo), nunca no nav
  const rolagem = app.slice(app.indexOf('/* 1.1.2: no celular a barra das Notas some'), app.indexOf('/* 1.2.0: celular — editor focado'));
  assert.ok(/\.nt-topo/.test(rolagem) && !/nav/.test(rolagem));
  assert.ok(!/classList\.(add|toggle)\([^)]*\)[^;]*header nav/.test(app));
  // o teclado só esconde a barra quando de fato aberto (k>120) e reconfere ao navegar
  assert.match(app, /classList\.toggle\('kb-on',mq\.matches&&\(kpx>120\|\|txt\(document\.activeElement\)\)\)/);
  assert.match(app, /\['popstate','pageshow','visibilitychange'\]/);
});

test('"Continuar estudando" removido e botões das Notas numa fileira; topo com folga embaixo', () => {
  assert.ok(!/Continuar estudando|nt-continua|pato_pagina_anterior/.test(app + css));
  assert.match(css, /\.nt \.nt-lat-acoes\{flex-wrap:nowrap/);
  assert.match(css, /body header\{padding:calc\(6px \+ env\(safe-area-inset-top,0px\)\) 12px 6px\}/);
  assert.match(css, /body \.nt-pm>\[data-type="details"\]\{margin-left:-24px\}/);
});

test('aba Estudar do Pato: árvore Área > Tema > Subtema com nº de questões e acerto; sem área vai para "Sem área"', () => {
  const ctx = { norm, isMeta: t => /^20\d\d$/.test(t) };
  vm.runInNewContext(fn('ptEsCaminho') + '\n' + fn('ptEsArvore') + ';ctx.c=ptEsCaminho;ctx.a=ptEsArvore', Object.assign(ctx, { ctx }));
  deq(ctx.c({ ar: 'Cardiologia', tags: ['2025', 'Arritmias', 'FA'] }), ['Cardiologia', 'Arritmias', 'FA']);
  deq(ctx.c({ ar: 'Pneumologia', cl: ['Asma'], tags: ['x'] }), ['Pneumologia', 'Asma']);
  deq(ctx.c({ tags: [] }), ['Sem área']);
  deq(ctx.c({ ar: 'Cardio', tags: ['cardio', 'Valvas'] }), ['Cardio', 'Valvas'], 'tag igual à área não repete');
  const it = (id, caminho, resp, ok) => ({ id, caminho, resp, ok });
  const arv = ctx.a([it('1', ['Cardio', 'Arritmias'], 2, 1), it('2', ['Cardio', 'Arritmias'], 0, 0), it('3', ['Cardio'], 1, 1), it('4', ['Sem área'], 0, 0)]);
  deq(arv.areas.map(a => [a.label, a.n, a.resp, a.ok]), [['Cardio', 3, 3, 2], ['Sem área', 1, 0, 0]]);
  deq(arv.areas[0].ids, ['1', '2', '3']);
  deq(arv.areas[0].filhos.map(f => [f.label, f.n, f.resp, f.ok]), [['Arritmias', 2, 2, 1]]);
});

test('Estudar entra nas abas do Pato e usa a tela nova', () => {
  assert.match(app, /const TABS=\[\['notas','Notas'\],\['tarefas','Tarefas'\],\['fc','Flashcards'\],\['estudar','Estudar'\],\['questoes','Questões'\]\];/);
  assert.match(app, /estudar:vEstudarPt,/);
  assert.match(css, /header nav button\[data-k="estudar"\]::before/);
});
