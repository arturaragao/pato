// Pato 1.4.0: origem e ano (SBP 2012...) fora da árvore de temas, filtro Origem, cabeçalho da questão e Foco do Painel (lógica pura, sem navegador).
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.resolve(__dirname, '..');
const estudar = fs.readFileSync(path.join(raiz, 'build/pato-estudar.js'), 'utf8').replace(/\r\n/g, '\n');
const painel = fs.readFileSync(path.join(raiz, 'build/pato-painel.js'), 'utf8').replace(/\r\n/g, '\n');
const casc = fs.readFileSync(path.join(raiz, 'build/cascata.js'), 'utf8').replace(/\r\n/g, '\n') + '\n' + fs.readFileSync(path.join(raiz, 'build/pato-paineis.js'), 'utf8').replace(/\r\n/g, '\n');   // 1.5.0: vEstudarPt usa casHtml/pnHtml
const app = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function ctx(extra = {}) {
  const c = { norm, esc: s => String(s), log: [], Q: [], srs: {}, etapaDe: () => '?', ...extra };
  vm.createContext(c);
  // isMeta como no montar.py: META do artefato + ano solto + tag de origem
  vm.runInContext(casc + "\n" + estudar + "\nconst isMeta=t=>new Set(['medicina']).has(norm(t))||/^20\\d\\d$/.test(t)||ptTagOrigem(t);" + painel, c);
  Object.assign(c, vm.runInContext('({ptEs,ptOrigemTxt,ptCabQ,ptAreaId})', c));   // let/const do script não viram propriedades do contexto
  return c;
}
const sbp = (ano, ar = 'Patologia geral') => ({ id: `sbp-${ano}-1`, ar, gab: 'A', cl: [], origem: 'SBP — Título de Especialista', ano, tags: ['SBP', `TE ${ano}`, 'Prova teórica'] });
const po = { id: 'po-1', ar: 'Mama', gab: 'B', cl: ['Tema X', 'Subtema Y'], origem: 'Pathology Outlines', tags: ['Pathology Outlines', 'Mama', 'Tema X'] };

test('origem/ano viram só a grande área na árvore: nada de "SBP" nem "TE 2012" como tema', () => {
  const c = ctx();
  assert.deepEqual(Array.from(c.ptEsCaminho(sbp(2012))), ['Patologia geral']);
  assert.deepEqual(Array.from(c.ptEsCaminho(po)), ['Mama', 'Tema X', 'Subtema Y']);
  // mesmo sem cl, tags só de origem não viram filhos; tag de tema de verdade continua
  assert.deepEqual(Array.from(c.ptEsCaminho({ ar: 'Pele', gab: 'A', cl: [], tags: ['SBP', 'TE 2020', 'Dissertativa', 'Melanoma'] })), ['Pele', 'Melanoma']);
  const arv = c.ptEsArvore([sbp(2012), sbp(2023)].map(q => ({ id: q.id, caminho: c.ptEsCaminho(q), resp: 0, ok: 0 })));
  assert.equal(arv.areas.length, 1); assert.equal(arv.areas[0].n, 2); assert.equal(arv.areas[0].filhos.length, 0);
});

test('ptOrigemDe/ptOrigemTxt: fonte e ano, com as tags como reserva; sem ano só a origem', () => {
  const c = ctx();
  assert.deepEqual({ ...c.ptOrigemDe(sbp(2012)) }, { fonte: 'SBP', ano: '2012' });
  assert.equal(c.ptOrigemTxt(sbp(2012)), 'SBP 2012');
  assert.equal(c.ptOrigemTxt(po), 'Pathology Outlines');
  assert.equal(c.ptOrigemTxt({ id: 'x', tags: ['SBP', 'TE 2019'] }), 'SBP 2019');
  assert.equal(c.ptOrigemTxt({ id: 'x', tags: [] }), '');
  assert.equal(c.ptTagOrigem('TE 2012'), true); assert.equal(c.ptTagOrigem('Melanoma'), false);
});

test('filtro Origem: fonte e ano em multisseleção, combinando com os temas marcados', () => {
  const qs = [sbp(2012), sbp(2012, 'Pele'), sbp(2023), po].map((q, i) => ({ ...q, id: q.id + '-' + i }));
  const c = ctx({ Q: qs });
  assert.equal(c.ptEsFiltradas().length, 4);
  c.ptEs.orig.f.add('SBP');
  assert.equal(c.ptEsFiltradas().length, 3);
  c.ptEs.orig.a.add('2012');
  assert.deepEqual(Array.from(c.ptEsFiltradas().map(q => q.id)), [qs[0].id, qs[1].id]);
  c.ptEs.orig.a.add('2023');
  assert.equal(c.ptEsFiltradas().length, 3);
  c.ptEs.orig.f.clear(); c.ptEs.orig.f.add('Pathology Outlines'); c.ptEs.orig.a.clear();
  assert.deepEqual(Array.from(c.ptEsFiltradas().map(q => q.id)), [qs[3].id]);
  // a árvore e o "Começar" respeitam o filtro; a seleção de temas fica restrita ao que passa no filtro
  c.ptEs.orig.f.clear(); c.ptEs.orig.f.add('SBP');
  const itens = c.ptEsItens(); assert.equal(itens.length, 3);
  c.ptEs.sel = new Set([qs[3].id, qs[0].id]);
  const ok = new Set(c.ptEsFiltradas().map(q => q.id));
  assert.deepEqual([...c.ptEs.sel].filter(id => ok.has(id)), [qs[0].id]);
  // chips: anos só das fontes marcadas, mais recente primeiro; SBP primeiro nas fontes
  const d = c.ptEsOrigemDados(qs);
  assert.deepEqual(Array.from(d.fontes.map(x => x[0])), ['SBP', 'Pathology Outlines']);
  assert.deepEqual(Array.from(d.anos.map(x => x[0])), ['2023', '2012']);
});

test('tela Questões: sem origem/ano na árvore e com o bloco "Origem" abaixo', () => {
  const qs = [sbp(2012), sbp(2023), po].map((q, i) => ({ ...q, id: q.id + '-' + i }));
  const c = ctx({ Q: qs, DIF: { f: { nome: 'Fácil' } }, bannerEst: () => '', vQuestoes: () => '', toast() {}, render() {},
    arvNos: (raiz, o) => raiz.map(n => `[${o.nm(n)}|${o.ct(n)}]`).join('') });
  const h = c.vEstudarPt();
  assert.ok(!/TE 20|>SBP</.test(h.split('Temas e subtemas')[1].split('class="pt-orig"')[0]), 'árvore sem origem/ano');   // (os selects Prova/Ano da 1.6.0 ficam acima da árvore)
  assert.ok(h.includes('class="pt-orig"') && h.includes('Origem') && h.includes('Fonte') && h.includes('Ano'));
  assert.ok(h.indexOf('Temas e subtemas') < h.indexOf('class="pt-orig"'));
});

test('montagem: app.js tem Painel, isMeta com origem, cabeçalho só origem/ano e sem "Notion #"', () => {
  assert.ok(app.includes("['questoes','Questões'],['painel','Painel']];"));
  assert.ok(/const isMeta=t=>META\.has\(norm\(t\)\)\|\|\/\^20\\d\\d\$\/\.test\(t\)\|\|ptTagOrigem\(t\);/.test(app));
  assert.ok(!app.includes('Notion #${'), 'cabeçalho não mostra Notion');
  assert.ok(app.includes('${ptCabQ(q,fb)}') && app.includes("return esc(ptOrigemTxt(q)+"));
  assert.ok(!app.includes("['CBR',au?'Autoral'"), 'cabeçalho não escreve CBR');
  assert.match(fs.readFileSync(path.join(raiz, 'shim.js'), 'utf8'), /ano: u\.ano \?\? null/);
  assert.ok(app.includes("t=fcCap(og(p[1])||''),s=fcCap(og(p[2])||'')"),'chave de flashcard também ignora origem/ano');
});

test('Foco do Painel: ordena por incidência × erro × não vistas e ignora "sem área"', () => {
  const c = ctx();
  const q = (id, a, t) => ({ id, gab: 'A', _a: a, cl: t ? [t] : [] });
  const qs = [q('1', 'a-mama', ''), q('2', 'a-mama', ''), q('3', 'a-pele', ''), q('4', 'sem', ''), q('5', 'a-pele', 'Melanoma'), { id: '6', _a: 'a-pele', cl: [] }];
  const log = [{ q: '1', ok: false }, { q: '2', ok: false }, { q: '3', ok: true }];
  const r = c.ptFocoCalc(qs, log);
  assert.ok(!r.some(g => g.a === 'sem'), 'questão sem área e sem tema fica de fora');
  assert.equal(r[0].k, 'a-mama|'); assert.equal(r[0].n, 2); assert.equal(r[0].acerto, 0); assert.equal(r[0].restam, 0);
  const pele = r.find(g => g.k === 'a-pele|'); assert.equal(pele.n, 1); assert.equal(pele.acerto, 1);
  assert.ok(r.find(g => g.k === 'a-pele|Melanoma'));
  assert.equal(c.ptAreaId('Fígado, vias biliares e pâncreas'), 'a-figado-vias-biliares-e-pancreas');
});
