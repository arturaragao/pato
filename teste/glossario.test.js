const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const s = fs.readFileSync(__dirname + '/../build/notas.js', 'utf8');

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
  assert.deepStrictEqual([...ctx.ntGlossClassifica('Estômago: Pólipos das Glândulas Fúndicas')], ['Trato Gastrointestinal', 'Estômago']);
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
