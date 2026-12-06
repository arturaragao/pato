// Pato 1.1.4: (1) responder questao sem campos PersonalRad (prProvaBloco etc. nao existem no Pato), (2) Flashcards x Questoes nao se confundem,
// (3) botao "Frente" no verso do flashcard. Dados ficticios (--simulado), nenhuma questao com pr_stats/dif/acerto/claude.
const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');

test('Pato 1.1.4: responder questao, trocar de aba e voltar a frente do flashcard', { timeout: 120000 }, async (t) => {
  const C = await iniciar({ porta: 9879, env: { BCBR_QS: '0' }, largura: 1000, altura: 900 });
  t.after(() => C.fim());
  const { ev, espera, ate } = C;
  const nav = async (k) => { await ev(`document.querySelector('#nav button[data-k=${k}]').click()`); await espera(500); };
  const txt = () => ev("(document.querySelector('main')?.innerText||'')");
  await C.abre();

  // Questoes "cruas" como as do repo de dados do Pato: sem pr_stats, dif, acerto nem claude.
  await ev(`(()=>{ptQAtualizaEmMemoria([
    {id:'po-teste-1',n:1,enunciado:'Enunciado ficticio 1',alts:{A:'Alt A',B:'Alt B',C:'Alt C',D:'Alt D',E:'Alt E'},gab:'B',ar:'Pancreas'},
    {id:'po-teste-2',n:2,enunciado:'Enunciado ficticio 2',alts:{A:'Alt A',B:'Alt B',C:'Alt C',D:'Alt D',E:'Alt E'},gab:'C',ar:'Pancreas'}]);
    cards=[{id:'fc_t1',f:'Frente 1',v:'Verso 1',tg:'Pancreas',u:1},{id:'fc_t2',f:'Frente 2',v:'Verso 2',tg:'Pancreas',u:2}];persist();render();return 1})()`);
  await ev('fcStart()');   // bloco de estudo em andamento (as abas Flashcards/Questoes precisam alternar com ele aberto)
  await espera(300);

  await t.test('1) alternativa + Certeza registra a resposta e mostra o gabarito sem erro', async () => {
    await nav('questoes');
    await ev("[...document.querySelectorAll('button')].find(b=>/Praticar/.test(b.textContent)).click()");
    await ate("tela==='quiz'&&!!document.querySelector('.alt')");
    await ev("document.querySelector('.alt').click()");
    await ev("[...document.querySelectorAll('main button')].find(b=>/Certeza/.test(b.textContent)).click()");
    await espera(400);
    assert.equal(await ev('Object.keys(sess.resp).length'), 1, 'resposta nao registrada');
    assert.ok(await ev("!!document.querySelector('.alt.ok, .alt.bad, .alt.right, .alt.wrong, .alt.gab') || /Gabarito|Correta|Coment/i.test(document.querySelector('main').innerText)"), 'gabarito nao exibido');
    assert.deepEqual(C.erros, [], 'erro JS ao responder: ' + C.erros.join(' | '));
  });

  await t.test('2) Flashcards -> Questoes -> Flashcards mostra sempre a tela certa (nos dois sentidos)', async () => {
    // 1.3.0: clicar na aba abre a tela inicial dela (não retoma sozinho); "Continuar" é que volta ao cartão/questão
    await nav('fc');
    assert.equal(await ev('tela'), 'fc');
    assert.match(await txt(), /Continuar/);
    await ev('fcAbre()');
    assert.equal(await ev('tela'), 'fcstudy');
    assert.match(await txt(), /Frente 1|Frente 2/);
    await nav('questoes');
    assert.equal(await ev('tela'), 'questoes');
    assert.match(await txt(), /Temas e subtemas/);
    assert.doesNotMatch(await txt(), /Mostrar resposta/);
    await nav('fc');
    assert.equal(await ev('tela'), 'fc');
    await ev('fcAbre()');
    assert.equal(await ev('tela'), 'fcstudy');
    assert.match(await txt(), /Mostrar resposta|Frente \d/);
    assert.deepEqual(C.erros, []);
  });

  await t.test('3) botao Frente: some o verso, sem registrar nota', async () => {
    await nav('fc');
    await ev('fcAbre()');
    await espera(300);
    assert.equal(await ev("!!document.querySelector('.fc-frente')"), false, 'botao so aparece depois de mostrar a resposta');
    await ev("[...document.querySelectorAll('button')].find(b=>/Mostrar resposta/.test(b.textContent)).click()");
    await ate("document.querySelector('.fc-frente')");
    assert.match(await txt(), /Verso \d/);
    const antes = await ev('Object.keys(fq.resp).length');
    await ev("document.querySelector('.fc-frente').click()");
    await espera(300);
    assert.doesNotMatch(await txt(), /Verso \d/, 'verso deveria sumir');
    assert.match(await txt(), /Mostrar resposta/);
    assert.equal(await ev('Object.keys(fq.resp).length'), antes, 'nao deve registrar nota');
    assert.deepEqual(C.erros, []);
  });
});
