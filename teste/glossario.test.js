const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const s = fs.readFileSync(__dirname + '/../build/notas.js', 'utf8');
const css = fs.readFileSync(__dirname + '/../build/notas.css', 'utf8');

test('2.3.1: botão de Glossário das Aulas à esquerda de Renomear pasta somente na pasta Aulas', () => {
  assert.match(s, /const NT_GLOSS='glossario-aulas'/);
  const posGloss = s.indexOf('nt-pt-gloss');
  const posRenomear = s.indexOf('title="Renomear pasta"');
  assert.ok(posGloss > 0 && posRenomear > posGloss, 'botão glossário deve ficar à esquerda de Renomear pasta');
  assert.match(s, /norm\(p\.titulo\)==='aulas'\?/);
});

test('2.3.1: ntGlossClassifica, ntGlossTituloCurto e ntGlossAgrupaWho seguem ordem e seções da WHO', () => {
  const m = s.match(/const NT_GLOSS_REGRAS=\[[\s\S]*?\];\s*function ntGlossClassifica[\s\S]*?function ntGlossAgrupaWho[\s\S]*?\n\}/);
  assert.ok(m, 'funções do glossário devem existir');
  const ctx = {};
  vm.runInNewContext(m[0], ctx);
  assert.deepStrictEqual([...ctx.ntGlossClassifica('Estômago: Pólipos das Glândulas Fúndicas')], ['Sistema Digestivo', 'Estômago']);
  assert.strictEqual(ctx.ntGlossTituloCurto('Estômago: Pólipos das Glândulas Fúndicas', 'Estômago'), 'Pólipos das Glândulas Fúndicas');
  assert.strictEqual(ctx.ntGlossTituloCurto('Neoplasias Serosas do Pâncreas', 'Pâncreas'), 'Neoplasias Serosas do Pâncreas');
  const est = ctx.ntGlossAgrupaWho('Estômago', [
    { id: '5', titulo: 'Estômago: Adenoma da Glândula Oxíntica' },
    { id: '2', titulo: 'Estômago: Pólipos das Glândulas Fúndicas' },
    { id: '1', titulo: 'Estômago: Tumores e Lesões Precursoras (Introdução)' },
    { id: '4', titulo: 'Estômago: Adenoma da Glândula Pilórica' },
    { id: '3', titulo: 'Estômago: Displasia Gástrica' },
    { id: '6', titulo: 'Estômago: Pólipos Hiperplásicos Gástricos' }
  ]);
  assert.strictEqual(est[0][0], '');
  assert.deepStrictEqual([...est[0][1].map(x => x.id)], ['1']);
  assert.strictEqual(est[1][0], 'Tumores epiteliais benignos e precursores');
  assert.deepStrictEqual([...est[1][1].map(x => x.id)], ['2', '6', '3', '4', '5']);
});

test('2.7.4: esôfago, jejuno/íleo, apêndice e cólon/reto saem na ordem da WHO, sem "Outros"', () => {
  const m = s.match(/const NT_GLOSS_REGRAS=\[[\s\S]*?\];\s*function ntGlossClassifica[\s\S]*?function ntGlossAgrupaWho[\s\S]*?\n\}/);
  const ctx = {};
  vm.runInNewContext(m[0], ctx);
  const casos = {
    'Esôfago': ['Introdução', 'Papiloma Escamoso', 'Metaplasia Epidermoide', 'Displasia Escamosa', 'Displasia de Barrett', 'Adenocarcinoma do Esôfago e da Junção Esofagogástrica', 'Carcinomas Mucoepidermoide, Adenoide Cístico e Adenoescamoso', 'Carcinoma de Células Escamosas', 'Carcinoma Indiferenciado'],
    'Jejuno e Íleo': ['Introdução', 'Adenoma Convencional', 'Pólipo de Peutz-Jeghers', 'Adenocarcinoma'],
    'Apêndice': ['Introdução', 'Lesões Serrilhadas', 'Adenoma Mucinoso', 'Adenoma Convencional', 'Neoplasias Mucinosas', 'Adenocarcinoma', 'Adenocarcinoma de Células Caliciformes'],
    'Cólon e Reto': ['Introdução', 'Pólipos Hiperplásicos', 'Lesões Serrilhadas Sésseis', 'Adenoma Serrilhado Tradicional', 'Polipose Serrilhada', 'Pólipo Juvenil', 'Adenoma Convencional', 'Displasia Associada à Doença Inflamatória Intestinal', 'Carcinoma Colorretal']
  };
  for (const [org, nomes] of Object.entries(casos)) {
    const lista = nomes.map((n, i) => ({ id: String(i), titulo: `${org}: ${n}` }));
    for (const p of lista) assert.deepStrictEqual([...ctx.ntGlossClassifica(p.titulo)], ['Sistema Digestivo', org], p.titulo);
    const g = ctx.ntGlossAgrupaWho(org, lista.slice().reverse());
    assert.deepStrictEqual([...g.map(x => x[0])], ['', 'Tumores epiteliais benignos e precursores', 'Tumores epiteliais malignos'], org);
    assert.deepStrictEqual([...g.flatMap(x => [...x[1]].map(p => p.id))], lista.map(p => p.id), org);
    assert.strictEqual(ctx.ntGlossTituloCurto(lista[1].titulo, org), nomes[1]);
  }
});

test('2.8.0: subtítulos do glossário em Title Case (partículas minúsculas), nome em inglês e abas', () => {
  const m = s.match(/const NT_GLOSS_MINUSC=[\s\S]*?\nfunction ntGlossTitulo\(t\)\{[^\n]*\}/);
  assert.ok(m, 'ntGlossTitulo deve existir');
  const ctx = {}; vm.runInNewContext(m[0], ctx);
  assert.strictEqual(ctx.ntGlossTitulo('Tumores epiteliais benignos e precursores'), 'Tumores Epiteliais Benignos e Precursores');
  assert.strictEqual(ctx.ntGlossTitulo('Tumores epiteliais malignos'), 'Tumores Epiteliais Malignos');
  assert.strictEqual(ctx.ntGlossTitulo('Tumores exócrinos benignos e precursores'), 'Tumores Exócrinos Benignos e Precursores');
  assert.match(s, /esc\(ntGlossTitulo\(sec\)\)/);
  assert.match(s, /function ntGlossAbasHtml\(\)/);
  assert.match(s, /<h1>Glossário das Aulas<\/h1><div class="nt-gloss-seg"/);
  assert.doesNotMatch(s, /aulas catalogadas/);
  assert.doesNotMatch(s, /nt-gloss-en/);
});

test('2.8.0: Voltar de uma aula aberta pelo Glossário/Atlas volta para ele; lateral sem pasta Atlas e com o Glossário na pasta Aulas', () => {
  assert.match(s, /const espSai=ntEspSnap\(\)/);
  assert.match(s, /const sai=espSai\|\|/);
  assert.match(s, /const atual=ntEspSnap\(\)\|\|/);
  assert.match(s, /if\(id===NT_GLOSS\)\{ntGlossarioAbre\(op\);return\}/);
  assert.match(s, /if\(!op\.restaura&&!op\.semPilha\)ntEmpilhaAntesEspecial\(NT_GLOSS\)/);
  assert.match(s, /if\(p\.id===NT_AT_PT\)return '';/);
  assert.match(s, /nt-pg-gloss/);
});

test('2.8.0: apagar o título inteiro não grava título vazio', () => {
  assert.match(s, /if\(!el\.value\.trim\(\)&&String\(p\.titulo\|\|''\)\.trim\(\)\)return;/);
  assert.match(s, /onblur="ntTituloSai\(this\)"/);
});

test('2.8.1: título da aula sem o prefixo do órgão no campo (gravado completo), órgão e inglês pequenos acima', () => {
  assert.match(s, /function ntTituloPartes\(/);
  assert.match(s, /const novo=ntTituloPartes\(p\)\.prefixo\+el\.value/);
  assert.match(s, /\$\{esc\(ntTituloVisivel\(NT\.paginaDados\)\)\}<\/textarea>/);
  assert.match(s, /function ntAulaMetaHtml\(/);
});

test('2.8.2: nome em inglês pequeno embaixo do título, sem empurrar para o lado', () => {
  assert.match(s, /<\/textarea>\$\{ntAulaMetaHtml\(\)\}/);
  assert.doesNotMatch(s, /\$\{ntAulaMetaHtml\(\)\}<textarea/);
  assert.match(s, /insertAdjacentHTML\('afterend',h\)/);
  assert.doesNotMatch(s, /Sistema Digestivo › \$\{/);
  assert.match(css, /\.nt-aula-meta\{flex:0 0 100%/);
});

test('2.8.3: capítulos novos da OMS (canal anal a síndromes genéticas) no glossário, pela org gravada', () => {
  const vm = require('vm');
  const c = { window: {}, String, Object, Map, Set };
  vm.createContext(c);
  const trecho = s.slice(s.indexOf('const NT_GLOSS_REGRAS='), s.indexOf('function ntGlossAbasHtml'));
  vm.runInContext(trecho + ';this.ntGlossOnde=ntGlossOnde;this.ntGlossTituloCurto=ntGlossTituloCurto;this.ORD=NT_GLOSS_ORG_ORD;this.ag=ntGlossAgrupaWho;', c);
  c.window.GLOSS_AULAS = { paginas: {
    a: { org: 'Canal anal', titulo: 'x' }, b: { org: 'Vesícula biliar e vias biliares extra-hepáticas' },
    f: { org: 'Fígado' }, n: { org: 'Neoplasias neuroendócrinas', grupo: 'Neoplasias neuroendócrinas do pâncreas' },
    n2: { org: 'Neoplasias neuroendócrinas', grupo: 'Neoplasias neuroendócrinas do tubo digestivo' }, g: { org: 'Síndromes tumorais genéticas' } } };
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'a', titulo: 'Canal Anal: Carcinoma' })], ['Sistema Digestivo', 'Canal Anal']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'b', titulo: 'Vesícula e Vias Biliares: Colangiocarcinoma Extra-hepático' })], ['Sistema Digestivo', 'Vesícula Biliar e Vias Biliares Extra-hepáticas']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'f', titulo: 'Carcinoma Hepatocelular Precoce' })], ['Sistema Digestivo', 'Fígado e Vias Biliares Intra-hepáticas']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'n', titulo: 'Neuroendócrinas: Insulinoma' })], ['Sistema Digestivo', 'Neoplasias Neuroendócrinas']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'z', titulo: 'Mesenquimais: Schwannoma' })], ['Sistema Digestivo', 'Tumores Mesenquimais']);
  assert.strictEqual(c.ntGlossTituloCurto('Vesícula e Vias Biliares: Carcinoma da Vesícula', 'Vesícula Biliar e Vias Biliares Extra-hepáticas'), 'Carcinoma da Vesícula');
  assert.strictEqual(c.ntGlossTituloCurto('Neuroendócrinas: Insulinoma', 'Neoplasias Neuroendócrinas'), 'Insulinoma');
  assert.ok(c.ORD.indexOf('Canal Anal') > c.ORD.indexOf('Cólon e Reto') && c.ORD.indexOf('Síndromes Tumorais Genéticas') < c.ORD.indexOf('Geral'));
  const gr = c.ag('Neoplasias Neuroendócrinas', [{ id: 'n', titulo: 'Neuroendócrinas: Insulinoma' }, { id: 'n2', titulo: 'Neuroendócrinas: Gástricas' }]);
  assert.deepStrictEqual([...gr.map(x => x[0])], ['Neoplasias neuroendócrinas do pâncreas', 'Neoplasias neuroendócrinas do tubo digestivo']);
});

test('2.8.4: glossário usa a largura toda e colunas que se moldam à tela', () => {
  assert.match(css, /\.nt\.glossario \.nt-gloss,\.nt\.glossario \.nt-gloss-abas[^{]*\{max-width:none\}/);
  assert.match(css, /\.nt\.glossario \.nt-gloss-orgs\{display:block;column-width:300px/);
  assert.match(css, /break-inside:avoid/);
});

test('2.9.0: grande área Mama vinda de GLOSS_AULAS (mesmo mesenquimal/hematolinfoide) e ordem OMS por ord/grupo', () => {
  const vm = require('vm');
  const c = { window: {}, String, Object, Map, Set, Number };
  vm.createContext(c);
  const trecho = s.slice(s.indexOf('const NT_GLOSS_REGRAS='), s.indexOf('function ntGlossAbasHtml'));
  vm.runInContext(trecho + ';this.ntGlossOnde=ntGlossOnde;this.ntGlossTituloCurto=ntGlossTituloCurto;this.ag=ntGlossAgrupaWho;', c);
  c.window.GLOSS_AULAS = { paginas: {
    m1: { area: 'Mama', org: 'Tumores mesenquimais da mama', grupo: 'Tumores vasculares', ord: 7061 },
    m2: { area: 'Mama', org: 'Tumores hematolinfoides da mama', grupo: 'Linfoma', ord: 8070 },
    m3: { area: 'Mama', org: 'Tumores mesenquimais da mama', grupo: 'Tumores vasculares', ord: 7057 },
    s1: { area: 'Mama', org: 'Síndromes tumorais genéticas da mama', ord: 11080 },
    g1: { area: 'Sistema Digestivo', org: 'Esôfago', ord: 2002 }
  } };
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'm1', titulo: 'Mama: Angiossarcoma Primário' })], ['Mama', 'Tumores mesenquimais da mama']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'm2', titulo: 'Mama: Linfoma BIA-ALCL' })], ['Mama', 'Tumores hematolinfoides da mama']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 's1', titulo: 'Síndromes Genéticas da Mama: BRCA' })], ['Mama', 'Síndromes tumorais genéticas da mama']);
  assert.deepStrictEqual([...c.ntGlossOnde({ id: 'g1', titulo: 'Esôfago: Papiloma' })], ['Sistema Digestivo', 'Esôfago']);
  assert.strictEqual(c.ntGlossTituloCurto('Mama: Angiossarcoma Primário', 'Tumores mesenquimais da mama'), 'Angiossarcoma Primário');
  assert.strictEqual(c.ntGlossTituloCurto('Síndromes Genéticas da Mama: BRCA', 'Síndromes tumorais genéticas da mama'), 'BRCA');
  const ag = c.ag('Tumores mesenquimais da mama', [
    { id: 'm1', titulo: 'Mama: Angiossarcoma Primário' },
    { id: 'm3', titulo: 'Mama: Hemangioma' }
  ]);
  assert.strictEqual(ag[0][0], 'Tumores vasculares');
  assert.deepStrictEqual([...ag[0][1].map(x => x.id)], ['m3', 'm1']);
});
