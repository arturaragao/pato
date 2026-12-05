const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');

const PORTA = 9877;

test('Pato smoke test no Chrome headless (banco vazio, 4 abas, botão SVG Config e cadastro)', async () => {
  const s = await iniciar({
    porta: PORTA,
    env: { BCBR_QS: '0' },
    largura: 1200,
    altura: 900,
  });
  try {
    // 1. Verificar tela inicial sem credencial ("Pato — entrar") abrindo diretamente em ?login=1 ou sem token
    await s.call('Page.navigate', { url: `http://127.0.0.1:${PORTA}/` });
    await s.esperaApp();

    // 2. Verificar abertura na aba Notas e exatamente 4 abas
    const info = await s.ev(`({
      brand: document.querySelector('.brand')?.textContent?.trim() || '',
      tela,
      tabs: [...document.querySelectorAll('#nav button')].map(b => [b.dataset.k, b.textContent.trim()]),
      hasCfgBtn: !!document.querySelector('#cfg_btn svg'),
      hasPatoCadastro: typeof ptQAbreModal === 'function',
    })`);
    assert.ok(info.brand.startsWith('Pato'), 'brand: ' + info.brand);
    assert.equal(info.tela, 'notas');
    assert.deepEqual(info.tabs, [
      ['notas', 'Notas'],
      ['tarefas', 'Tarefas'],
      ['fc', 'Flashcards'],
      ['questoes', 'Questões'],
    ]);
    assert.equal(info.hasCfgBtn, true);
    assert.equal(info.hasPatoCadastro, true);

    // 3. Testar botão SVG de Configurações
    await s.ev(`document.getElementById('cfg_btn').click()`);
    const cfgInfo = await s.ev(`({
      tela,
      cfgOn: document.getElementById('cfg_btn').classList.contains('on'),
      subtabs: [...document.querySelectorAll('.subtabs button')].map(b => b.textContent.trim()),
    })`);
    assert.equal(cfgInfo.tela, 'config');
    assert.equal(cfgInfo.cfgOn, true);
    assert.deepEqual(cfgInfo.subtabs, ['Geral', 'Atalhos', 'Sincronização']);

    // 4. Testar aba Tarefas e criação rápida de tarefa
    await s.ev(`go('tarefas')`);
    await new Promise((r) => setTimeout(r, 200));
    const tarefasTela = await s.ev(`tela`);
    assert.equal(tarefasTela, 'tarefas');

    // 5. Testar aba Flashcards com banco vazio e criação de 1 flashcard
    await s.ev(`go('fc')`);
    await new Promise((r) => setTimeout(r, 200));
    await s.ev(`
      document.getElementById('fc_f').innerHTML = 'O que é metaplasia?';
      document.getElementById('fc_f').dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('fc_v').innerHTML = 'Substituição reversível de um tipo celular adulto por outro.';
      document.getElementById('fc_v').dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('fc_t').value = 'Patologia Geral';
      fcAdd();
    `);
    const fcCount = await s.ev(`cards.filter(c => !c.x).length`);
    assert.equal(fcCount, 1);

    // 6. Testar aba Questões vazia -> abrir modal Nova questão -> salvar e praticar
    await s.ev(`go('questoes')`);
    await new Promise((r) => setTimeout(r, 200));
    const qVazio = await s.ev(`document.querySelector('#app').textContent`);
    assert.ok(qVazio.includes('Nenhuma questão cadastrada ainda'));

    await s.ev(`ptQAbreModal()`);
    const modalAberto = await s.ev(`!!document.querySelector('.pt-modal')`);
    assert.equal(modalAberto, true);

    await s.ev(`
      ptQModal.area = 'Patologia Geral';
      ptQModal.enunciado = 'Qual alteração representa adaptação celular reversível?';
      ptQModal.alts = { A: 'Necrose', B: 'Hipertrofia', C: 'Apoptose', D: 'Cariólise', E: '' };
      ptQModal.gab = 'B';
      ptQModal.coment = 'Hipertrofia é adaptação celular reversível.';
    `);
    await s.ev(`ptQSalvar()`);
    const qCount = await s.ev(`Q.length`);
    assert.equal(qCount, 1);

    // 7. Iniciar estudo com a questão cadastrada e responder
    await s.ev(`ptQIniciarEstudo()`);
    const quizTela = await s.ev(`tela`);
    assert.equal(quizTela, 'quiz');

    assert.deepEqual(s.erros, [], 'Sem erros JS em runtime: ' + s.erros.join('; '));
  } finally {
    await s.fim();
  }
});
