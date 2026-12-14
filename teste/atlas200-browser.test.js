// Pato 2.0.0 no Chrome (servidor --simulado, dados fictícios):
// (1) Pasta dedicada "Atlas Vivo" na barra lateral com "Atlas Completo" + áreas de Patologia reordenáveis.
// (2) Clicar numa área abre o Atlas focado nela (h1 da área e pilares diretos).
// (3) Abrir um tópico monta o editor Tiptap automaticamente (sem Editar/Concluir, fundo transparente) com barra no #nt_barra do topo e auto-save na aula original.
// (4) Foto 2: fechar toggle interno dentro do editor do Atlas não trava minHeight.
// (5) Arrasto de área pela alça .atl-alca + clique-e-segurar (>=350ms) para editar título do tópico.
const { test } = require('node:test'), assert = require('node:assert/strict');
const { iniciar, espera } = require('./chrome-util.js');

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('Pato 2.0.0: Atlas Vivo de Patologia, pasta lateral, editor vivo, Foto 2 e arrasto', { timeout: 120000 }, async t => {
  const C = await iniciar({ porta: 8829, env: { BCBR_QS: '10' } });
  t.after(() => C.fim());
  const { ev, ate, tg } = C;

  await C.abre('notas');
  await ate("typeof NT!=='undefined'&&!!NT.ed&&!NT.carregando");

  const img = { type: 'image', attrs: { src: 'data:image/png;base64,' + PNG_B64 } };

  await ev(`(async () => {
    ntPastasMuda(l => {
      l.push({ id: 'p_acc', titulo: 'AC Camargo', ordem: 10 });
    });
    const cria = async (id, titulo, blocos) => {
      const p = { id, titulo, pasta: 'p_acc', oculta: true, criado: ntAgora(), atualizado: ntAgora(), doc: { v: 1, blocos: blocos.map((b, i) => ({ id: id + '_b' + i, atualizado: ntAgora(), conteudo: { ...b, attrs: { ...(b.attrs || {}), id: id + '_b' + i } } })) } };
      await SyncNotas.salvarPagina(p);
      return p;
    };
    await cria('acc_figado', 'Tumores Hepáticos e CHC', [
      ${JSON.stringify(tg('CHC Macrotrabecular Maciço', tg('Lâmina H&E trabecular', img)))}
    ]);
    await cria('acc_mama', 'Carcinoma de Mama', [
      {
        type: 'details',
        content: [
          { type: 'detailsSummary', content: [{ type: 'text', text: 'Carcinoma ' }, { type: 'text', text: 'Ductal', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { backgroundColor: 'var(--ntb-amarelo)' } }] }, { type: 'text', text: ' Invasivo' }] },
          { type: 'detailsContent', content: [${JSON.stringify(tg('Invasão estromal', img))}] }
        ]
      }
    ]);
    await SyncNotas.listarPaginas();
    ntLateralPinta();
  })()`);
  await espera(150);

  // 1. Pasta "Atlas Vivo" na barra lateral (abre a pasta)
  await ev("document.querySelector('#nt_lat [data-pasta=\"atlas-vivo-pasta\"] .nt-pt-nome').click()");
  const latInfo = await ev(`(() => ({
    pastaExiste: !!document.querySelector('#nt_lat [data-pasta="atlas-vivo-pasta"]'),
    itens: [...document.querySelectorAll('#nt_lat [data-pasta="atlas-vivo-pasta"] .nt-pg-nome')].map(e => e.textContent.trim())
  }))()`);
  assert.equal(latInfo.pastaExiste, true, 'pasta Atlas Vivo na barra lateral');
  assert.equal(latInfo.itens[0], 'Atlas Completo');
  assert.ok(latInfo.itens.includes('Gastrointestinal e Fígado') && latInfo.itens.includes('Mama'));

  // 2. Abre Atlas Completo
  await ev("document.querySelector('#nt_lat [data-pg=\"atlas-vivo\"] a').click()");
  await ate("NT.atlas === true && !!document.querySelector('.atl-tgl-area')");
  const uiPato = await ev(`(() => {
    const headEl = document.querySelector('.atl-head');
    const headCs = headEl ? getComputedStyle(headEl) : null;
    const sum = [...document.querySelectorAll('.atl-tgl-topico > summary')].find(s => s.textContent.includes('Ductal'));
    const sumMark = sum?.querySelector('.atl-sum-txt span');
    const sumMarkBg = sumMark ? getComputedStyle(sumMark).backgroundColor : '';
    return {
      h1: document.querySelector('.atl-h1')?.textContent.trim(),
      semBuscaEContadores: !document.querySelector('#atl_busca') && !document.querySelector('.atl-meta-lin') && !document.querySelector('.atl-count'),
      headMarginTop: headCs?.marginTop,
      headPaddingLeft: headCs?.paddingLeft,
      sumMarkBg
    };
  })()`);
  assert.equal(uiPato.h1, 'Atlas');
  assert.equal(uiPato.semBuscaEContadores, true, 'sem #atl_busca, .atl-meta-lin e .atl-count');
  assert.equal(uiPato.headMarginTop, '88px', 'título do Atlas alinhado verticalmente com .nt-titulo-wrap');
  assert.equal(uiPato.headPaddingLeft, '30px', 'título do Atlas alinhado à esquerda com .nt-titulo-wrap');
  assert.notEqual(uiPato.sumMarkBg, '', 'marca-texto no título do tópico renderiza no Atlas do Pato');
  assert.notEqual(uiPato.sumMarkBg, 'rgba(0, 0, 0, 0)', 'marca-texto no título não é transparente');

  // Testa Ctrl+F integrado no Atlas do Pato (destaca trecho exato no título e no corpo, limpa no Esc)
  await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))");
  await ate("!!document.querySelector('.nt-busca .nt-busca-in')");
  await ev("(() => { const i = document.querySelector('.nt-busca .nt-busca-in'); i.value = 'Ductal'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await ate("document.querySelector('.nt-busca .nt-busca-n')?.textContent.trim() === '1/1'");
  const hitTitPato = await ev("document.querySelector('.atl-sum-txt .nt-busca-hit.atual')?.textContent");
  assert.equal(hitTitPato, 'Ductal', 'Ctrl+F no Pato destaca exatamente o trecho no título');

  await ev("(() => { const i = document.querySelector('.nt-busca .nt-busca-in'); i.value = 'estromal'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await ate("document.querySelector('.nt-busca .nt-busca-n')?.textContent.trim() === '1/1' && !!document.querySelector('.atl-ed-host .ProseMirror .nt-busca-hit.atual')");
  const hitCorpoPato = await ev("document.querySelector('.atl-ed-host .ProseMirror .nt-busca-hit.atual')?.textContent");
  assert.equal(hitCorpoPato, 'estromal', 'Ctrl+F no Pato destaca exatamente o trecho no corpo do tópico');

  await ev("document.querySelector('.nt-busca .nt-busca-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))");
  await ate("!document.querySelector('.nt-busca')");
  assert.equal(await ev("document.querySelectorAll('.nt-busca-hit').length"), 0, 'Esc limpa todos os destaques no Pato');

  // Arrasta 1ª área para depois da 2ª
  const ordAntes = await ev("[...document.querySelectorAll('.atl-tgl-area')].map(e => e.dataset.ordId)");
  assert.equal(ordAntes.length, 2);
  await ev(`(() => {
    const areas = [...document.querySelectorAll('.atl-tgl-area')];
    const alca = areas[0].querySelector(':scope > summary .atl-alca');
    const r0 = alca.getBoundingClientRect();
    const r1 = areas[1].querySelector(':scope > summary').getBoundingClientRect();
    alca.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1, clientX: r0.left + 4, clientY: r0.top + 4 }));
    alca.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: r0.left + 4, clientY: r1.bottom - 2 }));
    alca.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 1, clientX: r0.left + 4, clientY: r1.bottom - 2 }));
  })()`);
  await espera(100);
  const ordDepois = await ev("[...document.querySelectorAll('.atl-tgl-area')].map(e => e.dataset.ordId)");
  assert.equal(ordDepois[0], ordAntes[1], 'arrastar área reordenou no Atlas do Pato');

  // 3. Clica em Mama na lateral -> foca em Mama
  await ev("document.querySelector('#nt_lat [data-atlas-area=\"Mama\"] a').click()");
  await ate("document.querySelector('.atl-h1')?.textContent.trim() === 'Mama'");

  // Ctrl+F na página focada da área no Pato
  await ev("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))");
  await ate("!!document.querySelector('.nt-busca .nt-busca-in')");
  await ev("(() => { const i = document.querySelector('.nt-busca .nt-busca-in'); i.value = 'estromal'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await ate("document.querySelector('.nt-busca .nt-busca-n')?.textContent.trim() === '1/1' && !!document.querySelector('.atl-ed-host .ProseMirror .nt-busca-hit.atual')");
  await ev("document.querySelector('.nt-busca .nt-busca-in').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))");
  await ate("!document.querySelector('.nt-busca')");

  // 4. Abre pilar e tópico -> editor vivo sem Editar/Concluir, barra em #nt_barra, auto-save em acc_mama
  await ev("document.querySelector('.atl-tgl-pilar').open = true");
  await ev("(() => { const t = document.querySelector('.atl-tgl-topico'); t.open = true; t.dispatchEvent(new Event('toggle')); })()");
  await ate("NT._atlasEds && NT._atlasEds.size >= 1 && !!document.querySelector('.atl-ed-host .ProseMirror')");
  await ev("(() => { const ed = [...NT._atlasEds.values()][0].ed; ed.chain().focus().insertContent({ type: 'paragraph', content: [{ type: 'text', text: 'Auto-salvo Pato 2.0', marks: [{ type: 'textStyle', attrs: { backgroundColor: 'var(--ntb-amarelo)' } }] }] }).run(); })()");
  await ate("!!document.querySelector('#nt_barra .nt-barra')");
  await espera(1100);

  const salvoOrig = await ev(`(async () => {
    const pg = await SyncNotas.abrirPaginaCache('acc_mama');
    const s = JSON.stringify(pg.doc.blocos);
    return s.includes('Auto-salvo Pato 2.0') && s.includes('--ntb-amarelo');
  })()`);
  assert.equal(salvoOrig, true, 'edição inline com marca-texto auto-salva na página original do Pato');

  // 5. Foto 2: fechar toggle interno dentro do editor não trava minHeight
  await ev("document.querySelector('.atl-ed-host .nt-seta').click()");
  const minH = await ev("document.querySelector('.atl-ed-host .nt-ed').style.minHeight");
  assert.equal(minH, '', 'fechar toggle no Atlas do Pato não trava minHeight');

  // 6. Hold >= 350ms no título do tópico -> edita e salva na página original
  await ev(`(() => {
    const s = document.querySelector('.atl-tgl-topico > summary');
    const r = s.getBoundingClientRect();
    s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 28, clientY: r.top + 10 }));
  })()`);
  await espera(420);
  await ev(`(() => {
    const s = document.querySelector('.atl-tgl-topico > summary');
    s.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
    s.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    const sp = s.querySelector('.atl-sum-txt');
    sp.textContent = 'Carcinoma Ductal Atualizado';
    sp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  })()`);
  await espera(150);
  const titSalvo = await ev(`(async () => {
    const pg = await SyncNotas.abrirPaginaCache('acc_mama');
    return JSON.stringify(pg.doc.blocos[0].conteudo.content[0]).includes('Carcinoma Ductal Atualizado');
  })()`);
  assert.equal(titSalvo, true, 'título editado por hold-to-edit foi salvo na aula original do Pato');

  // 7. Ciclo bidirecional completo: Atlas -> Aula original -> editar na Aula -> voltar ao Atlas -> conferir
  await ev("ntPainelAbre('acc_mama')");
  await ate("NT.pagina === 'acc_mama' && !!NT.ed && !NT.carregando");
  const temDoAtlasNaAula = await ev("JSON.stringify(NT.ed.getJSON()).includes('Auto-salvo Pato 2.0')");
  assert.equal(temDoAtlasNaAula, true, 'alteração feita no Atlas apareceu na aula original do Pato');
  await ev("NT.ed.chain().focus('end').insertContent({ type: 'paragraph', content: [{ type: 'text', text: 'Vindo da aula Pato 2.1.2', marks: [{ type: 'textStyle', attrs: { backgroundColor: 'var(--ntb-verde)' } }] }] }).run()");
  await ev("ntSalvaDoc()");
  await ev("ntAtlasAbre('Mama')");
  await ate("NT.atlas === true && !!document.querySelector('.atl-tgl-topico')");
  await ev("ntSincroniza()");
  await ev("document.querySelector('.atl-tgl-pilar').open = true");
  await ev("(() => { const t = document.querySelector('.atl-tgl-topico'); t.open = true; t.dispatchEvent(new Event('toggle')); })()");
  await ate("NT._atlasEds && NT._atlasEds.size >= 1 && !!document.querySelector('.atl-ed-host .ProseMirror')");
  const temDaAulaNoAtlas = await ev("(() => { const s = JSON.stringify([...NT._atlasEds.values()][0].ed.getJSON()); return s.includes('Vindo da aula Pato 2.1.2') && s.includes('--ntb-verde'); })()");
  assert.equal(temDaAulaNoAtlas, true, 'alteração com marca-texto feita na aula apareceu no Atlas do Pato');
});
