// Pato 1.4.0 no Chrome headless (dados fictícios): Painel abre sem erro (computador e celular, com e sem respostas), árvore sem origem/ano,
// filtro Origem filtra, cabeçalho da questão só com origem e ano.
const test = require('node:test'), assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');
const { questoesFicticias, INJETA } = require('./pato-ficticio.js');

test('Pato 1.4.0: Painel, árvore de temas, filtro Origem e cabeçalho', { timeout: 150000 }, async (t) => {
  const C = await iniciar({ porta: 9923, env: { BCBR_QS: '3' }, largura: 1280, altura: 900 });
  t.after(() => C.fim());
  const { ev, espera } = C;
  await C.abre();
  assert.equal(await ev(INJETA(questoesFicticias())), 28);

  await t.test('Painel na navegação do computador e abre sem erro (sem e com respostas)', async () => {
    const abas = await ev("[...document.querySelectorAll('#nav button[data-k]')].map(b=>b.dataset.k+':'+b.classList.contains('nav-extra'))");
    assert.deepEqual(abas, ['notas:false', 'tarefas:false', 'fc:false', 'questoes:false', 'painel:false']);
    await ev("go('painel');1"); await espera(400);
    let txt = await ev("document.getElementById('app').innerText");
    assert.match(txt, /Foco: o que estudar primeiro/); assert.match(txt, /Incidência no banco/); assert.match(txt, /Patologia geral/);
    assert.doesNotMatch(txt, /CBR|radiologia|Esta tela deu erro/i);
    // com respostas: todos os cartões do Painel renderizam
    await ev(`(()=>{const ids=Q.slice(0,10).map(q=>q.id);ids.forEach((id,i)=>{const l={q:id,t:Date.now()-i*36e5,ok:i%3!==0,conf:i%2?'certeza':'duvida',ms:20000,modo:'estudo'};all.push(l);log.push(l)});recalc();render();return 1})()`);
    await espera(400);
    txt = await ev("document.getElementById('app').innerText");
    for (const t of ['Visão geral', 'Calendário de estudo', 'Cobertura do banco', 'Evolução do acerto', 'Fila de revisão', 'Desempenho por área', 'Marcos', 'Foco: o que estudar primeiro']) assert.ok(txt.includes(t), 'falta: ' + t);
    assert.doesNotMatch(txt, /CBR|radiologia|Esta tela deu erro/i);
    assert.deepEqual(C.erros, []);
  });

  await t.test('árvore sem SBP/TE 20xx e filtro Origem', async () => {
    await ev("go('questoes');1"); await espera(400);
    const arv = await ev("document.querySelector('.arv').innerText");
    assert.doesNotMatch(arv, /SBP|TE 20/);
    assert.match(arv, /Patologia geral/);
    assert.equal(await ev("document.querySelectorAll('.arv .trw.ar').length"), 4);
    assert.equal(await ev("document.querySelector('.fc-cab-t b').textContent"), '28');
    assert.match(await ev("document.querySelector('.pt-orig').innerText"), /Fonte[\s\S]*SBP[\s\S]*Pathology Outlines[\s\S]*Ano[\s\S]*2024[\s\S]*2023[\s\S]*2012/i);
    // fonte SBP: 24; + ano 2012: 8; + ano 2023: 16; limpar volta a 28
    await ev("[...document.querySelectorAll('.pt-orig .tag')].find(b=>b.textContent.startsWith('SBP')).click();1"); await espera(200);
    assert.equal(await ev("document.querySelector('.fc-cab-t b').textContent"), '24');
    await ev("[...document.querySelectorAll('.pt-orig .tag')].find(b=>b.textContent.startsWith('2012')).click();1"); await espera(200);
    assert.equal(await ev("document.querySelector('.fc-cab-t b').textContent"), '8');
    await ev("[...document.querySelectorAll('.pt-orig .tag')].find(b=>b.textContent.startsWith('2023')).click();1"); await espera(200);
    assert.equal(await ev("document.querySelector('.fc-cab-t b').textContent"), '16');
    // combina com tema marcado: marca a área Mama (6 SBP de 2012+2023 → 4 + 0 de outro site fora da fonte) e confere o "Começar (n de m)"
    await ev("[...document.querySelectorAll('.arv .trw.ar')].find(b=>b.textContent.includes('Mama')).querySelector('.ck').click();1"); await espera(200);
    const bt = await ev("document.querySelector('.fc-cab-bt').textContent");
    assert.match(bt, /\(4 de 4\)/);
    await ev("ptEsOrigLimpa();ptEs.sel.clear();render();1"); await espera(200);
    assert.equal(await ev("document.querySelector('.fc-cab-t b').textContent"), '28');
  });

  await t.test('cabeçalho da questão: só origem e ano, sem Notion nem CBR', async () => {
    await ev("go('questoes');1"); await espera(300);
    const id = await ev("Q.find(q=>q.id==='sbp-2012-teo-1').id");
    await ev(`iniciar(['${id}'],'estudo',false);1`); await espera(500);
    const cab = await ev("document.querySelector('.qlay .card .row.mut').innerText.replace(/\\s+/g,' ')");
    assert.match(cab, /^Questão 1\/1 · SBP 2012/);
    assert.doesNotMatch(cab, /Notion|CBR/);
    await ev("go('questoes');1");
  });

  await t.test('celular: Painel fica em "Mais" na barra inferior', async () => {
    await C.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await espera(500);
    await ev("go('questoes');1"); await espera(400);
    const barra = await ev("[...document.querySelectorAll('#nav > button')].filter(b=>getComputedStyle(b).display!=='none').map(b=>(b.dataset.k||'mais'))");
    assert.deepEqual(barra, ['notas', 'tarefas', 'fc', 'questoes', 'mais']);
    await ev("document.querySelector('.nav-mais').click();1"); await espera(200);
    assert.deepEqual(await ev("[...document.querySelectorAll('#nav_mais button')].map(b=>b.dataset.k)"), ['painel']);
    await ev("document.querySelector('#nav_mais button[data-k=painel]').click();1"); await espera(400);
    assert.equal(await ev('tela'), 'painel');
    assert.equal(await ev("!!document.getElementById('nav_mais')"), false);
    assert.match(await ev("document.getElementById('app').innerText"), /Foco: o que estudar primeiro/);
    assert.deepEqual(C.erros, []);
  });
});
