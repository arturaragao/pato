// Pato 1.1.7: Questoes/quiz seguem o tema do app (claro por padrao; escuro so se escolhido) e a barra das Notas e fina.
const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');

const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

test('Pato 1.1.7: tema claro em Questoes e barra das Notas fina', { timeout: 120000 }, async (t) => {
  const C = await iniciar({ porta: 9881, env: { BCBR_QS: '0' }, largura: 1000, altura: 900 });
  t.after(() => C.fim());
  const { ev, espera, ate } = C;
  const nav = async (k) => { await ev(`document.querySelector('#nav button[data-k=${k}]').click()`); await espera(500); };
  await C.abre();
  await ev(`(()=>{ptQAtualizaEmMemoria([
    {id:'po-teste-1',n:1,enunciado:'Enunciado ficticio 1',alts:{A:'Alt A',B:'Alt B',C:'Alt C',D:'Alt D',E:'Alt E'},gab:'B',ar:'Pancreas'}]);render();return 1})()`);
  const abreQuiz = async () => {
    await nav('questoes');
    if ((await ev('tela')) !== 'quiz') {
      await ev("[...document.querySelectorAll('button')].find(b=>/Praticar/.test(b.textContent)).click()");
      await ate("tela==='quiz'&&!!document.querySelector('.alt')");
    }
  };
  const fundo = () => ev("getComputedStyle(document.body).backgroundColor");
  const tema = () => ev("document.documentElement.dataset.theme");

  await t.test('auto e claro: quiz fica claro', async () => {
    for (const v of ['auto', 'claro']) {
      await ev(`cfg.tema='${v}';aplicaTema()`);
      await abreQuiz();
      assert.equal(await ev('tela'), 'quiz');
      assert.equal(await tema(), 'light', 'tema no quiz com ' + v);
      assert.ok(lum(await fundo()) > 150, 'fundo escuro no quiz com ' + v + ': ' + await fundo());
    }
  });

  await t.test('escuro escolhido: quiz fica escuro', async () => {
    await ev("cfg.tema='escuro';aplicaTema()");
    await abreQuiz();
    assert.equal(await tema(), 'dark');
    assert.ok(lum(await fundo()) < 100, 'fundo claro com tema escuro: ' + await fundo());
  });

  await t.test('barra de formatacao das Notas <= 40 px no computador', async () => {
    await ev("cfg.tema='claro';aplicaTema()");
    await nav('notas');
    await ate("!!document.querySelector('.nt-topo')");
    const h = await ev("document.querySelector('.nt-topo').getBoundingClientRect().height");
    assert.ok(h > 0 && h <= 40, 'altura da barra: ' + h);
    assert.deepEqual(C.erros, [], 'erro JS: ' + C.erros.join(' | '));
  });
});