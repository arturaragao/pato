const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const s = fs.readFileSync(__dirname + '/../build/notas.js', 'utf8');

test('2.3.0: botão de Glossário das Aulas à esquerda de Renomear pasta somente na pasta Aulas', () => {
  assert.match(s, /const NT_GLOSS='glossario-aulas'/);
  const posGloss = s.indexOf('nt-pt-gloss');
  const posRenomear = s.indexOf('title="Renomear pasta"');
  assert.ok(posGloss > 0 && posRenomear > posGloss, 'botão glossário deve ficar à esquerda de Renomear pasta');
  assert.match(s, /norm\(p\.titulo\)==='aulas'\?/);
});

test('2.3.0: ntGlossClassifica agrupa estômago, CHC e pâncreas em Trato Gastrointestinal', () => {
  const m = s.match(/const NT_GLOSS_REGRAS=\[[\s\S]*?\];\s*function ntGlossClassifica[\s\S]*?\n\}/);
  assert.ok(m, 'ntGlossClassifica deve existir');
  const ctx = {};
  vm.runInNewContext(m[0], ctx);
  assert.deepStrictEqual([...ctx.ntGlossClassifica('Estômago: Pólipos das Glândulas Fúndicas')], ['Trato Gastrointestinal', 'Estômago']);
  assert.deepStrictEqual([...ctx.ntGlossClassifica('Carcinoma Hepatocelular Precoce e Subtipos do CHC Progredido')], ['Trato Gastrointestinal', 'Fígado e Vias Biliares']);
  assert.deepStrictEqual([...ctx.ntGlossClassifica('Neoplasias Serosas do Pâncreas')], ['Trato Gastrointestinal', 'Pâncreas']);
});
