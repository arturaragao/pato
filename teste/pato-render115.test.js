// Pato 1.1.5: render() protegido — uma tela que lança erro mostra aviso (não deixa a tela anterior parada) e o app segue usável.
// Dados fictícios (--simulado).
const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');

test('Pato 1.1.5: erro numa tela vira aviso e dá para voltar', { timeout: 120000 }, async (t) => {
  const C = await iniciar({ porta: 9881, env: { BCBR_QS: '3' }, largura: 1000, altura: 900 });
  t.after(() => C.fim());
  const { ev, espera } = C;
  await C.abre();
  assert.equal(await ev('render.__protegido===true'), true, 'render deve estar protegido');

  // força a tela Flashcards a quebrar
  await ev("window.__vFc0=vFc;vFc=function(){throw new Error('falha de teste')};go('fc');1");
  await espera(400);
  const txt = await ev("document.getElementById('app').innerText");
  assert.match(txt, /Esta tela deu erro/);
  assert.match(txt, /falha de teste/);

  // volta a funcionar: restaura e troca de aba — a tela nova aparece (não a de erro)
  await ev("vFc=window.__vFc0;go('fc');1");
  await espera(400);
  const txt2 = await ev("document.getElementById('app').innerText");
  assert.doesNotMatch(txt2, /Esta tela deu erro/);

  // o erro continua registrado como exceção (diagnóstico/testes)
  assert.ok(C.erros.some(e => /falha de teste/.test(e)), 'erro deve continuar visível no console');
});
