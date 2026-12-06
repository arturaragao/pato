// Pato 1.5.0 no Chrome headless (dados fictícios): painéis pastel das grandes áreas (Questões e Flashcards) e seletor em cascata.
// Com PATO_SHOTS=<pasta>, também grava as capturas pato3-{questoes,flashcards,cascata}-{1280,390}.png (revisão visual).
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { iniciar } = require('./chrome-util.js');
const { questoesFicticias, INJETA } = require('./pato-ficticio.js');
const SHOTS = process.env.PATO_SHOTS || '';
const largura = (C, w, h) => C.call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });

// contraste WCAG entre duas cores "rgb(r, g, b)" (a segunda sobre a primeira com opacidade op)
const CONTRASTE = `(()=>{
  const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number),lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
  const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const out={};
  for(const tema of ['dark','light']){
    document.documentElement.setAttribute('data-theme',tema);
    const el=document.createElement('div');el.className='pn';el.innerHTML='<span class="pn-ct">x</span><span class="pn-pg">y</span>';document.body.appendChild(el);
    let pior=99;
    for(let i=0;i<10;i++){
      el.className='pn pc'+i;const cs=getComputedStyle(el),bg=rgb(cs.backgroundColor),tx=rgb(cs.color);
      const pg=getComputedStyle(el.querySelector('.pn-pg')),op=parseFloat(pg.opacity),mix=bg.map((v,j)=>tx[j]*op+v*(1-op));
      pior=Math.min(pior,cr(bg,tx),cr(bg,mix));
    }
    el.remove();out[tema]=Math.round(pior*100)/100;
  }
  return out})()`;

test('Pato 1.5.0: painéis pastel e cascata nas Questões', { timeout: 180000 }, async (t) => {
  const C = await iniciar({ porta: 9941, env: { BCBR_QS: '3' }, largura: 1280, altura: 900 });
  t.after(() => C.fim());
  const { ev, espera, click, ate, call, tecla } = C;
  await C.abre();
  assert.equal(await ev(INJETA(questoesFicticias())), 28);
  await ev("go('questoes');1"); await ate("document.querySelector('.pn-grade')");

  await t.test('uma grade de painéis (4 áreas), contagem e progresso; sem barras escuras de área', async () => {
    assert.equal(await ev("document.querySelectorAll('.pn-grade .pn').length"), 4);
    const mama = await ev("[...document.querySelectorAll('.pn')].find(p=>p.textContent.includes('Mama')).innerText");
    assert.match(mama, /Mama/); assert.match(mama, /\d+\s*questões/); assert.match(mama, /sem respostas/);
    assert.equal(await ev("document.querySelectorAll('.trw.ar').length"), 0, 'nenhuma área fechada vira barra');
    assert.equal(await ev("document.querySelectorAll('.pn-aberta').length"), 0);
  });

  await t.test('cor estável por área (re-render, troca de aba e filtro não mudam)', async () => {
    const cores = "JSON.stringify([...document.querySelectorAll('.pn')].map(p=>p.querySelector('.pn-nm').textContent+':'+(p.className.match(/pc\\d/)||[''])[0]))";
    const a = await ev(cores);
    await ev("render();1"); await espera(150);
    assert.equal(await ev(cores), a);
    await ev("go('painel');1"); await espera(200); await ev("go('questoes');1"); await ate("document.querySelector('.pn-grade')");
    assert.equal(await ev(cores), a);
    assert.ok(new Set(JSON.parse(a).map(x => x.split(':')[1])).size === 4, 'cores diferentes entre as 4 áreas');
  });

  await t.test('contraste >= 4,5 nos dois temas, em todas as 10 cores', async () => {
    const r = await ev(CONTRASTE);
    assert.ok(r.dark >= 4.5 && r.light >= 4.5, JSON.stringify(r));
  });

  await t.test('clicar no painel abre os temas daquela área (sem a faixa roxa); o círculo seleciona a área', async () => {
    await click('.pn[data-k]'); await ate("document.querySelector('.pn-aberta')");
    assert.equal(await ev("document.querySelectorAll('.pn-aberta').length"), 1);
    assert.equal(await ev("document.querySelector('.pn.ab').getAttribute('aria-expanded')"), 'true');
    assert.equal(await ev("getComputedStyle(document.querySelector('.pn-aberta .trw.ar')).display"), 'none');
    await click('.pn.ab'); await ate("!document.querySelector('.pn-aberta')");   // clicar de novo recolhe
    const k = await ev("document.querySelector('.pn').dataset.k");
    await click('.pn .ck'); await ate("ptEs.sel.size>0");
    assert.equal(await ev("document.querySelector('.pn').classList.contains('on')"), true);
    assert.equal(await ev("!!document.querySelector('.pn-aberta')"), false, 'o círculo não abre a área');
    const n = await ev("ptEs.sel.size"), cont = await ev("+document.querySelector('.pn .pn-ct b').textContent");
    assert.equal(n, cont, 'marcar a área marca todas as questões dela');
    assert.ok(k);
    await click('.pn .ck'); await ate("ptEs.sel.size===0");
  });

  await t.test('grade responsiva: 4 colunas no computador, 2 no celular', async () => {
    const col = () => ev("getComputedStyle(document.querySelector('.pn-grade')).gridTemplateColumns.split(' ').length");
    assert.equal(await col(), 4);
    await largura(C, 390, 800); await espera(300);
    assert.equal(await col(), 2);
    assert.equal(await ev("document.documentElement.scrollWidth<=innerWidth+1"), true, 'sem rolagem horizontal');
    await largura(C, 1280, 900); await espera(300);
  });

  await t.test('cascata nas Questões: hover abre temas, clique marca sem fechar, Esc fecha mantendo; mesma seleção dos painéis', async () => {
    await ev("go('questoes');1"); await ate("document.querySelector('.cas-btn')");
    await click('.cas-btn'); await ate("document.querySelector('.cas-menu')");
    const area = await ev("[...document.querySelectorAll('.cas-col[data-n=\"0\"] .cas-row')].find(r=>r.textContent.includes('Mama')).dataset.k");
    const centro = await ev(`(()=>{const r=document.querySelector('.cas-row[data-k=${JSON.stringify(area)}]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...centro }); await ate("document.querySelectorAll('.cas-col').length===2");
    const tema = await ev("document.querySelector('.cas-col[data-n=\"1\"] .cas-row').dataset.k");
    await click(`.cas-row[data-k=${JSON.stringify(tema)}]`); await ate("ptEs.sel.size>0");
    assert.equal(await ev("!!document.querySelector('.cas-menu')"), true, 'não fecha ao marcar');
    assert.match(await ev("document.querySelector('.cas-res').textContent"), /questões? · 1 tema/);
    assert.match(await ev("document.querySelector('.cas-btn').textContent"), /Selecionar temas · 1/);
    if (SHOTS) await C.shot(path.join(SHOTS, 'pato3-cascata-1280.png'));
    await tecla('Escape', { code: 'Escape', windowsVirtualKeyCode: 27 }); await ate("!document.querySelector('.cas-menu')");
    assert.ok((await ev("ptEs.sel.size")) > 0, 'Esc mantém a seleção');
    await ev("ptEs.sel.clear();render();1");
    assert.deepEqual(C.erros, []);
  });

  if (SHOTS) await t.test('capturas', async () => {
    await ev("go('questoes');1"); await ate("document.querySelector('.pn-grade')");
    await click('.pn[data-k]'); await ate("document.querySelector('.pn-aberta')"); await espera(200);
    await ev("document.querySelector('.pn-grade').scrollIntoView({block:'start'});window.scrollBy(0,-70);1"); await espera(200);
    await C.shot(path.join(SHOTS, 'pato3-questoes-1280.png'));
    await largura(C, 390, 800); await espera(300);
    await ev("document.querySelector('.pn-grade').scrollIntoView({block:'start'});window.scrollBy(0,-70);1"); await espera(200);
    await C.shot(path.join(SHOTS, 'pato3-questoes-390.png'));
    await ev("ptEs.abertos.clear();render();1"); await espera(200);
    await click('.cas-btn'); await ate("document.querySelector('.cas-menu')");
    await click('.cas-col .cas-row'); await espera(300);
    await click('.cas-col .cas-row'); await espera(300);
    await C.shot(path.join(SHOTS, 'pato3-cascata-390.png'));
  });
});

test('Pato 1.5.0: painéis pastel e cascata nos Flashcards', { timeout: 180000 }, async (t) => {
  const C = await iniciar({ porta: 9942, env: { BCBR_QS: '10' }, largura: 1280, altura: 900 });
  t.after(() => C.fim());
  const { ev, call, click, tecla, ate, espera } = C;
  const card = (id, chave, tema, incid) => ({ id, q: id, chave, tema, comImagem: false, incid, f: 'Frente ' + id, v: 'Verso ' + id, fi: [], vi: [] });
  const fqDados = { v: 1, cards: [card('fq_tor_a', 'tor|Infecções|Pneumonia', 'Pneumonia', 20), card('fq_tor_b', 'tor|Infecções|Tuberculose', 'Tuberculose', 45),
    card('fq_tor_c', 'tor|Nódulos|Solitário', 'Solitário', 30), card('fq_dig_a', 'dig|Fígado|Esteatose', 'Esteatose', 80), card('fq_neu_a', 'neu|Vascular|AVC', 'AVC', 60)] };
  await C.abre('fc');
  // semeia os cartões fictícios do questoes.json (sem rede); repete se uma sincronização tardia os apagar
  const SEMEIA = `(()=>{window.FC_QUESTOES=${JSON.stringify(fqDados)};if(!cards.some(c=>c.id==='fq_tor_a')){rsSemeia();render()}return cards.some(c=>c.id==='fq_tor_a')&&!!document.querySelector('.pn-grade')})()`;
  await ate(SEMEIA, 15000);

  await t.test('painéis das áreas com "N cartões" e progresso; clicar abre os temas; o círculo marca a área inteira', async () => {
    const n = await ev("document.querySelectorAll('.pn-grade .pn').length");
    assert.ok(n >= 3, 'ao menos 3 áreas: ' + n);
    assert.equal(await ev("document.querySelectorAll('.trw.ar').length"), 0);
    assert.match(await ev("document.querySelector('.pn').innerText"), /\d+\s*cartões?/);
    await click('.pn[data-k]'); await ate("document.querySelector('.pn-aberta')");
    assert.ok((await ev("document.querySelectorAll('.pn-aberta .trw').length")) >= 1);
    await click('.pn.ab'); await ate("!document.querySelector('.pn-aberta')");
    await click('.pn .ck'); await ate("fcSelTemas.size>0");
    assert.equal(await ev("document.querySelector('.pn').classList.contains('on')"), true);
    await click('.pn .ck'); await ate("fcSelTemas.size===0");
    assert.equal(await ev("getComputedStyle(document.querySelector('.pn-grade')).gridTemplateColumns.split(' ').length"), 4);
    if (SHOTS) {
      await click('.pn[data-k]'); await ate("document.querySelector('.pn-aberta')"); await espera(200);
      await ev("document.querySelector('.pn-grade').scrollIntoView({block:'start'});window.scrollBy(0,-70);1"); await espera(200);
      await C.shot(path.join(SHOTS, 'pato3-flashcards-1280.png'));
      await largura(C, 390, 800); await espera(300);
      await ev("document.querySelector('.pn-grade').scrollIntoView({block:'start'});window.scrollBy(0,-70);1"); await espera(200);
      await C.shot(path.join(SHOTS, 'pato3-flashcards-390.png'));
      await largura(C, 1280, 900); await espera(300);
    }
    await ev("fcArvAberto.clear();render();1");
  });

  await t.test('cascata nos Flashcards: hover abre níveis; clique marca em níveis diferentes sem fechar; Esc fecha mantendo', async () => {
    await click('.cas-btn'); await ate("document.querySelector('.cas-menu')");
    const topo = await ev("[...document.querySelectorAll('.cas-col[data-n=\"0\"] .cas-row')].filter(r=>r.querySelector('i').textContent.trim()).map(r=>r.dataset.k)");
    assert.ok(topo.length >= 2);
    const p = await ev(`(()=>{const r=document.querySelector('.cas-row[data-k=${JSON.stringify(topo[0])}]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...p }); await ate("document.querySelectorAll('.cas-col').length>=2");
    const filho = await ev("document.querySelector('.cas-col[data-n=\"1\"] .cas-row').dataset.k");
    await click(`.cas-row[data-k=${JSON.stringify(filho)}]`); await ate("fcSelTemas.size>0");
    await click(`.cas-col[data-n="0"] .cas-row[data-k=${JSON.stringify(topo[1])}]`); await ate("document.querySelectorAll('.cas-row.on').length>=1");
    assert.equal(await ev("!!document.querySelector('.cas-menu')"), true);
    assert.match(await ev("document.querySelector('.cas-res').textContent"), /cartões? · 2 temas/);
    const n = await ev("fcSelTemas.size");
    await tecla('Escape', { code: 'Escape', windowsVirtualKeyCode: 27 }); await ate("!document.querySelector('.cas-menu')");
    assert.equal(await ev("fcSelTemas.size"), n);
    assert.ok((await ev("document.querySelectorAll('.pn.on, .pn .ck.part').length")) >= 1, 'os painéis refletem a seleção da cascata');
    assert.deepEqual(C.erros, []);
  });
});
