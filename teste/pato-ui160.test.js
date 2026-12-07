// Pato 1.6.0 (lógica pura, sem navegador): filtros Prova/Ano no lugar de Etapa/Dificuldade, cartão compacto + painel flutuante da área,
// chips Área › Tema › Subtema na questão, capitalização nos flashcards e células do comentário. Dados fictícios.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.resolve(__dirname, '..');
const ler = p => fs.readFileSync(path.join(raiz, p), 'utf8').replace(/\r\n/g, '\n');
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function ctx(extra = {}) {
  const c = { norm, esc, log: [], Q: [], srs: {}, DIF: { f: { nome: 'Fácil' } }, bannerEst: () => '', vQuestoes: () => '', toast() {}, render() {},
    arvNos: (r, o) => r.map(n => `[${o.nm(n)}]`).join(''), document: { getElementById: () => null, querySelector: () => null }, window: {}, clearTimeout, setTimeout, ...extra };
  vm.createContext(c);
  vm.runInContext(ler('build/cascata.js') + '\n' + ler('build/pato-paineis.js') + '\n' + ler('build/pato-estudar.js') +
    '\nconst isMeta=t=>ptTagOrigem(t);this.api={ptEs,casSt,CAS,casAbreFecha,casFecha,casPainel,casAjusta,pnHtml,ptEsOk,ptEsFiltradas,vEstudarPt,ptClChips,ptProvasDe,ptAnoDe,ptProvaAnoOpcoes}', c);
  return c;
}
const Q = (id, extra) => ({ id, gab: 'A', ar: 'Mama', cl: ['Carcinomas invasivos', 'Carcinoma lobular invasivo'], tags: ['SBP', 'TE 2019', 'Prova teórica'], ...extra });
const QS = () => [Q('1'), Q('2', { tags: ['SBP', 'TE 2021', 'Microscopia'] }), Q('3', { ar: 'Pele', cl: ['Melanoma', 'Superficial'], tags: ['SBP', 'TE 2021', 'Dissertativa'], tipo: 'dissertativa' }),
  Q('4', { tags: ['Pathology Outlines'] }), Q('5', { tags: ['SBP', 'TE 2020', 'Macroscopia e necropsia'] })];

test('filtros da aba Questões: Etapa e Dificuldade saem; Prova entra (Ano fica só na seção Origem) e filtra', () => {
  const c = ctx({ Q: QS() }), A = c.api;
  const h = A.vEstudarPt();
  assert.ok(!/<label>Etapa/.test(h) && !/<label>Dificuldade/.test(h));
  for (const r of ['Prova', 'Status', 'Nº', 'Ordem']) assert.ok(h.includes(`<label>${r} `), r);
  assert.ok(!h.includes('<label>Ano '), 'select Ano removido (a seção Origem já tem chips de Ano)');
  const prova = h.split('<label>Prova ')[1].split('</select>')[0];
  assert.deepEqual([...prova.matchAll(/<option value="([^"]*)"/g)].map(m => m[1]), ['', 'Teórica', 'Microscopia', 'Macroscopia e necropsia', 'Dissertativa', 'Pathology Outlines']);
  A.ptEs.f.prova = 'Dissertativa'; assert.deepEqual(A.ptEsFiltradas().map(q => q.id), ['3']);
  A.ptEs.f.prova = 'Pathology Outlines'; assert.deepEqual(A.ptEsFiltradas().map(q => q.id), ['4']);
  A.ptEs.f.prova = ''; assert.equal(A.ptEsFiltradas().length, 5);
});

test('cartão compacto na tela Questões: nome e número na mesma linha, sem "acerto" nem "sem respostas"', () => {
  const A = ctx({ Q: QS() }).api, h = A.vEstudarPt();
  const g = h.split('class="pn-grade"')[1].split('<p class="mut fc-arv-res">')[0];
  assert.match(g, /<span class="pn-nm">Mama<\/span><span class="pn-ct">4<\/span>/);
  assert.ok(!/acerto|sem respostas/.test(g), 'sem a linha de acerto');
  assert.match(h, /onclick="casAbreFecha\('est_mama_'\)"/);
});

test('painel flutuante: abre pelo cartão, traz temas e subtemas da área (mesmo componente do "Selecionar temas") e fecha', () => {
  const A = ctx({ Q: QS() }).api;
  assert.ok(!A.vEstudarPt().includes('class="cas-menu"'), 'fechado por padrão');
  A.casAbreFecha('est_mama_');
  assert.equal(A.casSt.id, 'est_mama_');
  const h = A.vEstudarPt();
  assert.equal((h.match(/class="cas-menu"/g) || []).length, 1, 'um painel só (o da área aberta)');
  const painel = h.split('class="cas cas-fl" id="cas_est_mama_"')[1];
  assert.match(painel, /aria-label="Temas de Mama"/);
  assert.match(painel, /aria-haspopup="true"[^>]*data-k="mama\|carcinomas invasivos\|"/, 'tema com subtemas abre coluna (▸)');
  assert.match(h, /class="pn pc\d ab"/);
  // abrir o painel de outra área troca; segundo clique no mesmo fecha; casFecha limpa
  A.casAbreFecha('est_pele_'); assert.equal(A.casSt.id, 'est_pele_');
  A.casAbreFecha('est_pele_'); assert.equal(A.casSt.id, null);
  A.casAbreFecha('est_mama_'); A.casFecha(); assert.equal(A.casSt.id, null);
  assert.ok(!A.vEstudarPt().includes('class="cas-menu"'));
});

test('painel e "Selecionar temas" compartilham a seleção (mesma função de marcar)', () => {
  const A = ctx({ Q: QS() }).api;
  A.vEstudarPt();
  const cfg = A.CAS['est_mama_'], k = cfg.kids(cfg.raiz[0])[0].k;
  assert.equal(cfg.est(cfg.raiz[0].k), '');
  cfg.toggle(k);   // subtema "Carcinoma lobular invasivo": as 3 questões de Mama com esse caminho
  assert.equal(A.ptEs.sel.size, 4);
  assert.equal(cfg.est(cfg.raiz[0].k), 'on');
});

test('chips Área › Tema › Subtema na questão (ar, cl[0], cl[1]) em bloco próprio, no estilo das tags', () => {
  const A = ctx().api;
  const h = A.ptClChips(Q('1'));
  assert.match(h, /class="tagstop pt-clchips"/);
  assert.deepEqual([...h.matchAll(/<span class="tag">([^<]+)<\/span>/g)].map(m => m[1]), ['Mama', 'Carcinomas invasivos', 'Carcinoma lobular invasivo']);
  assert.deepEqual([...A.ptClChips({ ar: 'Pele' }).matchAll(/<span class="tag">([^<]+)</g)].map(m => m[1]), ['Pele']);
  assert.equal(A.ptClChips({ tags: ['SBP'] }), '');
  assert.ok(ler('fonte/artefato-app.js').includes("ptClChips==='function'?ptClChips(q):''"), 'vQuiz chama o bloco depois de responder');
});

test('flashcards: ar/cl dos cartões e nomes com inicial maiúscula (fallback da chave em minúsculas)', () => {
  const src = ler('build/flashcards.js'), c = { norm, esc, AREA_BY: {}, ptTagOrigem: () => false };
  vm.createContext(c);
  vm.runInContext(src.slice(src.indexOf('const fcCap='), src.indexOf('function fcChaveLabel')) + ';this.api={fcCap,fcChaveParts}', c);
  const p = c.api.fcChaveParts('pancreas|neoplasias|adenocarcinoma');
  assert.deepEqual([p.aNome, p.t, p.s], ['Pancreas', 'Neoplasias', 'Adenocarcinoma']);
  assert.equal(c.api.fcChaveParts('Pâncreas|Tumores|').aNome, 'Pâncreas');
  c.AREA_BY = { ped: { nome: 'Pediatria' } };   // card antigo: id minúsculo acha o nome do AREA_BY antes de capitalizar
  assert.equal(c.api.fcChaveParts('ped|Tumores|').aNome, 'Pediatria');
  assert.equal(c.api.fcChaveParts('xyz|a|').aNome, 'Xyz', 'sem AREA_BY: só capitaliza');
  assert.ok(/const chave=ar\?\[ar,cl\[0\]\|\|'',cl\[1\]\|\|''\]/.test(src), 'chave sai de ar/cl quando o cartão tem');
});

test('flashcards: Prova/Ano a partir das tags', () => {
  const A = ctx().api;
  assert.deepEqual(Array.from(A.ptProvasDe({ tags: ['Microscopia', 'Prova teórica'] })), ['Teórica', 'Microscopia']);
  assert.equal(A.ptAnoDe({ tags: ['te 2019'] }), 'TE 2019');
  const o = A.ptProvaAnoOpcoes([{ provas: ['Microscopia'], ano: 'TE 2019' }, { provas: [], ano: 'TE 2022' }]);
  assert.deepEqual([Array.from(o.provas), Array.from(o.anos)], [['Microscopia'], ['TE 2022', 'TE 2019']]);
});

test('comentário: qualquer "## Rótulo" vira célula; tabela, negrito, grifo e lista renderizam dentro dela', () => {
  const app = ler('fonte/artefato-app.js'), banco = ler('build/banco.js'), qs = ler('build/questoes.js'), css = ler('build/questoes.css');
  const c = { console }; vm.createContext(c);
  vm.runInContext(app.slice(app.indexOf('const mdI='), app.indexOf('// ===== texto formatado')).replace(/^const esc=.*$/m, '') , Object.assign(c, { esc }));
  vm.runInContext(qs.slice(qs.indexOf("if(typeof md==='function')md="), qs.indexOf('\n', qs.indexOf("if(typeof md==='function')md="))), c);
  vm.runInContext(banco.slice(banco.indexOf('function claudeMdBloco'), banco.indexOf('function mdFlash')) + ';var iaParse=s=>({rest:s,fl:null});', c);
  const txt = ['## Resposta', '**Carcinoma** ==lobular==', '## Critérios diagnósticos', '| a | b |', '|---|---|', '| **x** | ==y== |', '', '## IHQ e molecular', '- E-caderina negativa', '## Gradação', '1. um'].join('\n');
  const h = vm.runInContext('claudeMdBloco({id:"q",claudeMd:' + JSON.stringify(txt) + '})', c);
  assert.deepEqual([...h.matchAll(/<div class="qcel-t">([^<]+)</g)].map(m => m[1]), ['Resposta', 'Critérios diagnósticos', 'IHQ e molecular', 'Gradação']);
  assert.match(h, /<b>Carcinoma<\/b> <mark class="hl">lobular<\/mark>/);
  assert.match(h, /<table><tr><th>a<\/th><th>b<\/th><\/tr><tr><td><b>x<\/b><\/td><td><mark class="hl">y<\/mark><\/td><\/tr><\/table>/);
  assert.match(h, /<ul><li>E-caderina negativa<\/li><\/ul>/); assert.match(h, /<ol><li>um<\/li><\/ol>/);
  assert.match(css, /\.qcel-t\{[^}]*text-transform:uppercase/);
});
