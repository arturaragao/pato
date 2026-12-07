// Pato 1.5.0: painéis pastel das grandes áreas (build/pato-paineis.js) — lógica pura, sem navegador. Dados fictícios.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(raiz, 'build/pato-paineis.js'), 'utf8').replace(/\r\n/g, '\n');
function novo() {
  const c = { esc: s => String(s ?? '').replaceAll('"', '&quot;') };
  vm.createContext(c);
  vm.runInContext(src + ';this.api={pnCor,pnHtml,pnCartao,pnMarcados,PN_CORES}', c);
  return c.api;
}
const no = (k, label, n, filhos = []) => ({ k, label, n, filhos });
const AREAS = () => [no('a|', 'Patologia geral', 12, [no('a|x|', 'Tema X', 5)]), no('b|', 'Mama', 7, [no('b|y|', 'Tema Y', 7)]), no('__sem__', 'Sem tema', 2)];
function opcoes(api, extra = {}) {
  const sel = new Set(), aberto = new Set(), nos = [];
  const o = {
    areas: AREAS(), qn: '', kids: n => n.filhos, nm: n => n.label, key: n => n.k, ct: n => n.n, un: ['questão', 'questões'],
    prog: n => `prog ${n.k}`, est: k => (sel.has(k) ? 'on' : ''), aberto: n => aberto.has(n.k),
    idx: n => nos.push(n) - 1, tgl: i => `abre(${i})`, sel: i => `marca(${i})`, arvore: n => `<arvore ${n.k}>`, ...extra
  };
  return { o, sel, aberto, nos };
}

test('cor pastel estável por área: não depende de acento, caixa, ordem nem das outras áreas', () => {
  const api = novo();
  const nomes = ['Patologia geral', 'Mama', 'Hematopatologia', 'Pele', 'Sem tema', 'Neuropatologia'];
  const cores = nomes.map(api.pnCor);
  cores.forEach(c => assert.ok(Number.isInteger(c) && c >= 0 && c < api.PN_CORES));
  assert.deepEqual(nomes.slice().reverse().map(api.pnCor).reverse(), cores, 'ordem não muda a cor');
  assert.equal(api.pnCor('  MAMA '), api.pnCor('mama'));
  assert.equal(api.pnCor('Hematopatología'), api.pnCor('hematopatologia'), 'acento não muda a cor');
  assert.ok(new Set(cores.slice(0, 4)).size === 4, 'as 4 áreas fictícias usam cores diferentes');
});

test('grade: um cartão compacto por área com nome, contagem (sem linha de acerto), círculo e classe de cor; a área com filhos abre, a folha marca', () => {
  const api = novo(), { o, nos } = opcoes(api);
  const h = api.pnHtml(o);
  assert.equal((h.match(/class="pn pc\d/g) || []).length, 3);
  assert.match(h, /<span class="pn-nm">Patologia geral<\/span><span class="pn-ct">12<\/span>/);   // nome e número na mesma linha
  assert.match(h, /title="12 questões"/);
  assert.ok(!/acerto|sem respostas|pn-pg|pn-topo/.test(h), 'cartão sem a linha de acerto');
  assert.match(h, new RegExp(`class="pn pc${api.pnCor('Mama')}[ "]`));
  assert.match(h, /data-k="a\|"[^>]*aria-expanded="false" onclick="abre\(0\)"/);
  assert.match(h, /class="ck " role="checkbox"[^>]*onclick="stp\(event\);marca\(0\)"/);
  // "Sem tema" não tem filhos: clicar no cartão marca (sem aria-expanded, sem seta)
  const sem = h.match(/<div class="pn [^"]*lf[^"]*"[^>]*data-k="__sem__"[^>]*>/)[0];
  assert.match(sem, /onclick="marca\(\d\)"/); assert.ok(!sem.includes('aria-expanded'));
  assert.equal(nos.length, 3);
  assert.ok(!h.includes('pn-aberta'), 'nada aberto: sem seção de temas');
});

test('sem painel flutuante (cas), a área aberta mostra a seção de temas (só a dela); seleção marca on/part', () => {
  const api = novo(), { o, aberto, sel } = opcoes(api);
  aberto.add('b|'); sel.add('a|');
  const h = api.pnHtml(o);
  assert.equal((h.match(/class="pn-aberta pc\d/g) || []).length, 1);
  assert.match(h, /<h4>Temas de Mama<\/h4><arvore b\|>/);
  assert.match(h, /class="pn pc\d ab" [^>]*data-k="b\|"[^>]*aria-expanded="true"/);
  assert.match(h, /class="pn pc\d on" [^>]*data-k="a\|"/);
  assert.match(h, /class="ck on" role="checkbox" aria-checked="true"/);
});

test('busca: só as áreas que casam (pelo nome ou por tema dentro) e todas abertas; sem resultado devolve vazio', () => {
  const api = novo();
  let h = api.pnHtml(opcoes(api, { qn: 'tema y' }).o);
  assert.equal((h.match(/class="pn pc\d/g) || []).length, 1); assert.match(h, /Mama/); assert.match(h, /<arvore b\|>/);
  h = api.pnHtml(opcoes(api, { qn: 'zzz' }).o);
  assert.equal(h, '');
});

test('pnMarcados: nós inteiros mais altos de cada ramo', () => {
  const api = novo(), raizN = AREAS(), on = new Set(['a|', 'a|x|', 'b|y|']), part = new Set(['b|']);
  const est = k => (on.has(k) ? 'on' : part.has(k) ? 'part' : '');
  assert.deepEqual(Array.from(api.pnMarcados(raizN, n => n.filhos, est, n => n.k), n => n.k), ['a|', 'b|y|']);
});
