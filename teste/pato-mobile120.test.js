// Pato 1.2.0 (celular profissional, 390x844): topo, flashcards, Notas (Aa, fileira superior, painel de paginas, titulo, toggles, imagens), teclado, transicoes.
// Dados ficticios (--simulado); nada vai ao GitHub. Itens do plano: 1-3 topo, 4 sem toast, 5-9 flashcards, 11 teclado, 12-13 Notas, 14 painel, 15 titulo, 16 leitura, 17 imagem, 19 placeholder, 20 transicao.
const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('./chrome-util.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('Pato 1.2.0: celular 390x844', { timeout: 240000 }, async (t) => {
  const C = await iniciar({ porta: 9893, env: { BCBR_QS: '0' }, largura: 390, altura: 844 });
  t.after(() => C.fim());
  const { ev, espera, ate, reset, tg, par } = C;
  await C.call('Emulation.setFocusEmulationEnabled', { enabled: true });   // headless: sem isto o foco nao dispara focusin/focusout
  await C.abre();
  const rect = (sel) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return {x:r.left,y:r.top,w:r.width,h:r.height,b:r.bottom,r:r.right,d:cs.display,pos:cs.position,fs:parseFloat(cs.fontSize),op:cs.opacity,vis:cs.visibility}})()`);
  const abreNotas = async () => {
    await ev("go('notas')");
    await ate("typeof NT!=='undefined'&&!!NT.ed&&!!document.querySelector('.nt-pm')");
    await ev(`BCBR.imgPronta=()=>'${PNG}';0`);
  };

  await t.test('1-3) topo fino: botoes 32px, centralizados, engrenagem visivel', async () => {
    const hb = await rect('.hb'), tgb = await rect('#tg'), cfg = await rect('#cfg_btn'), sy = await rect('#sync');
    assert.ok(hb.h <= 40, 'primeira fileira fina: ' + hb.h);
    assert.ok(cfg && cfg.d !== 'none' && cfg.w >= 30 && cfg.w <= 34 && cfg.r <= 390, 'engrenagem visivel no celular: ' + JSON.stringify(cfg));
    assert.equal(Math.round(tgb.w), Math.round(cfg.w), 'mesmo tamanho dos icones');
    const c = (o) => o.y + o.h / 2;
    assert.ok(Math.abs(c(tgb) - c(cfg)) <= 1 && Math.abs(c(sy) - c(cfg)) <= 1 && Math.abs(c(hb) - c(cfg)) <= 2, 'centralizados verticalmente');
    assert.ok(cfg.b <= hb.b + 6, 'nao encosta na borda inferior do topo');
  });

  await t.test('4) sem aviso "sincronizando / pendente" no canto inferior esquerdo', async () => {
    await ev("(()=>{estDirty=true;try{ofPinta()}catch(e){};return 1})()");
    await espera(400);
    assert.equal(await ev("!!document.getElementById('pato_off')"), false);
    assert.equal(await ev("[...document.querySelectorAll('body *')].filter(e=>getComputedStyle(e).position==='fixed'&&/sincronizando|pendente/i.test(e.textContent||'')&&e.getBoundingClientRect().left<120&&e.getBoundingClientRect().top>500&&getComputedStyle(e).display!=='none').length"), 0);
    await ev("estDirty=false");
  });

  await t.test('5-9) flashcards: Sair, bloco largo, Encerrar discreto, sem colunas laterais, deslizar, Frente', async () => {
    await ev(`(()=>{cards=[{id:'fc_t1',f:'Frente 1',v:'Verso 1',tg:'Pancreas',u:1},{id:'fc_t2',f:'Frente 2',v:'Verso 2',tg:'Pancreas',u:2},{id:'fc_t3',f:'Frente 3',v:'Verso 3',tg:'Pancreas',u:3}];persist();render();return 1})()`);
    await ev('fcStart()'); await espera(500);
    const txt = await ev("document.querySelector('main').innerText");
    assert.doesNotMatch(txt, /\(Esc\)/, 'sem atalho Esc no celular');
    assert.doesNotMatch(txt, /anterior \/ próximo · /, 'sem dicas de teclado no celular');
    assert.doesNotMatch(txt, /Bloco:/, 'sem rotulo Bloco:');
    assert.match(await ev("document.querySelector('.fc-sair').innerText"), /^Sair$/);
    const sel = await rect('.fcbar .qblocos select');
    if (sel) assert.ok(sel.w >= 150, 'seletor de bloco largo: ' + sel.w);
    const enc = await rect('.fc-enc');
    assert.ok(enc.fs <= 12.5, 'Encerrar bloco pequeno: ' + enc.fs);
    assert.equal((await rect('.fcprev')).d, 'none', 'coluna lateral removida');
    assert.equal((await rect('.fcnext')).d, 'none');
    const card = await rect('.fcard'), main = await rect('main');
    assert.ok(card.w >= main.w - 34, `cartao ocupa toda a largura do conteudo: ${card.w} de ${main.w}`);
    assert.match(await ev("document.querySelector('.fc-nav2').innerText"), /1 de 3/);
    // deslizar para a esquerda = proximo cartao
    const desliza = (dx) => ev(`(()=>{const e=document.querySelector('.fcf'),o={bubbles:true,pointerType:'touch',pointerId:7};e.dispatchEvent(new PointerEvent('pointerdown',{...o,clientX:250,clientY:300}));e.dispatchEvent(new PointerEvent('pointerup',{...o,clientX:${250 + 0} + (${dx}),clientY:305}));return fq.i})()`);
    assert.equal(await desliza(-150), 1, 'deslizar p/ esquerda avanca');
    assert.equal(await desliza(150), 0, 'deslizar p/ direita volta');
    // botao Frente
    await ev('fq.shown=true;render()'); await espera(300);
    const fr = await rect('.fc-frente');
    assert.ok(fr && fr.h >= 40, 'alvo do botao Frente >= 40px: ' + (fr && fr.h));
    await ev("document.querySelector('.fc-frente').click()");
    assert.equal(await ev('fq.shown'), false);
    assert.deepEqual(C.erros, [], C.erros.join(' | '));
  });

  await t.test('10/20) barra de abas e transicao entre abas', async () => {
    const k = await ev("getComputedStyle(document.querySelector('header nav button[data-k=questoes]'),'::before').maskImage||getComputedStyle(document.querySelector('header nav button[data-k=questoes]'),'::before').webkitMaskImage");
    assert.doesNotMatch(k, /circle/, 'icone de Questoes nao e mais a interrogacao');
    await ev("go('tarefas')"); await espera(50);
    assert.equal(await ev("getComputedStyle(document.getElementById('app')).animationName"), 'pt-fade');
  });

  await t.test('11) foco sem teclado NAO esconde a barra de abas (so o teclado aberto esconde)', async () => {
    await abreNotas();
    assert.notEqual((await rect('header nav')).d, 'none', 'barra visivel sem teclado');
    await ev("document.getElementById('nt_titulo').focus()"); await espera(400);
    assert.notEqual((await rect('header nav')).d, 'none', 'barra continua visivel com campo em foco e sem teclado');
    await ev("document.activeElement.blur()"); await espera(500);
    assert.notEqual((await rect('header nav')).d, 'none', 'barra volta ao fechar o teclado');
  });

  await t.test('12-13) Notas: sem barra flutuante, botao Aa, fileira fina, sem seta de nova aba, botoes a direita', async () => {
    await ev("localStorage.removeItem('pato_fmt');go('tarefas');go('notas')");
    await ate("!!document.querySelector('.nt-pm')&&!!document.querySelector('.nt-barra')");
    await ev("document.querySelector('.nt-pm').focus()"); await espera(300);
    const slot = await rect('.nt-barra-slot');
    assert.ok(slot.d === 'none' || slot.pos !== 'fixed', 'sem barra fixa acima do teclado');
    assert.equal(slot.d, 'none', 'formatacao escondida por padrao');
    const topo0 = await rect('.nt-topo');
    assert.ok(topo0.h <= 42, 'fileira superior fina: ' + topo0.h);
    assert.equal((await rect('.nt-aba-bt')).d, 'none', 'sem botao de aba separada no celular');
    const busca = await rect('.nt-busca-bt'), mais = await rect('.nt-pg-opcoes'), aa = await rect('.nt-aa');
    const cw = await ev('document.documentElement.clientWidth');
    assert.ok(mais.r >= cw - 24 && busca.x > 200 && aa.x > busca.x && mais.x > aa.x, 'busca, Aa e ... a direita: ' + JSON.stringify({ busca: busca.x, aa: aa.x, mais: mais.x }));
    await ev("document.getElementById('nt_aa').click()"); await espera(300);
    const slot2 = await rect('.nt-barra-slot');
    assert.notEqual(slot2.d, 'none', 'Aa mostra a fileira de formatacao');
    assert.notEqual(slot2.pos, 'fixed');
    assert.ok((await rect('.nt-barra button')).h <= 32, 'botoes de formatacao compactos');
    await ev("document.getElementById('nt_aa').click()"); await espera(200);
    assert.equal((await rect('.nt-barra-slot')).d, 'none', 'Aa esconde de novo');
  });

  await t.test('14) lista de paginas: painel flutuante grande com X', async () => {
    await ev("document.getElementById('nt_lat_bt').click()"); await espera(500);
    const p = await rect('#nt_lat');
    assert.ok(p.w >= 390 * 0.9 && p.h >= 844 * 0.85, `painel quase tela cheia: ${p.w}x${p.h}`);
    assert.ok((await rect('.nt-lat-x')).w >= 36, 'botao fechar');
    assert.equal(await ev('history.state&&history.state.ntLat===true'), true, 'abrir o painel cria entrada no history');
    await ev('history.back()'); await espera(500);
    assert.equal(await ev("document.querySelector('.nt-corpo').classList.contains('lat-off')"), true, 'Voltar do sistema fecha so o painel');
    assert.equal(await ev('typeof NT.ed'), 'object', 'continua nas Notas');
    await ev("document.getElementById('nt_lat_bt').click()"); await espera(400);
    await ev("document.querySelector('.nt-lat-x').click()"); await espera(500);
    assert.equal(await ev("document.querySelector('.nt-corpo').classList.contains('lat-off')"), true, 'X fecha o painel');
  });

  await t.test('15) titulo alinhado a esquerda com o texto, mesmo com setas voltar/avancar', async () => {
    await reset(par('primeiro paragrafo'), tg('Toggle A', par('dentro')));
    await ev("NTN.pilha.push({pagina:'notas',scroll:0});NTN.fut.push({pagina:'notas',scroll:0});ntAtualizaCabecalho()"); await espera(300);
    const tit = await ev("(()=>{const t=document.getElementById('nt_titulo'),r=t.getBoundingClientRect();return {x:r.left,al:getComputedStyle(t).textAlign}})()");
    const p1 = await ev("document.querySelector('.nt-pm p').getBoundingClientRect().left");
    assert.equal(tit.al === 'left' || tit.al === 'start', true);
    assert.ok(Math.abs(tit.x - p1) <= 4, `titulo (${tit.x}) alinhado ao texto (${p1})`);
    const setas = await rect('.nt-nav-lat');
    const t2 = await rect('#nt_titulo');
    assert.ok(setas.b <= t2.y + 2, 'setas numa linha propria acima do titulo');
    await ev("NTN.pilha.length=0;NTN.fut.length=0;ntAtualizaCabecalho()");
  });

  await t.test('16) toggles: alvo maior e toque na linha abre/fecha sem abrir o teclado', async () => {
    await reset(tg('Toggle A', par('conteudo do toggle')));
    await ev("document.activeElement.blur()"); await espera(300);
    assert.ok((await rect('.nt-seta')).h >= 44, 'triangulo com alvo de 44px');
    const antes = await ev("document.querySelector('.nt-pm [data-type=details]').classList.contains('is-open')");
    const tx = await ev("(()=>{const s=document.querySelector('.nt-pm summary'),r=document.createRange();r.selectNodeContents(s);const b=r.getBoundingClientRect(),sb=s.getBoundingClientRect();return {tx:b.left+b.width/2,ty:b.top+b.height/2,vx:(b.right+sb.right)/2}})()");
    await C.mouse('mouseMoved', tx.tx, tx.ty); await C.mouse('mousePressed', tx.tx, tx.ty, true); await C.mouse('mouseReleased', tx.tx, tx.ty); await espera(300);
    assert.equal(await ev("document.querySelector('.nt-pm [data-type=details]').classList.contains('is-open')"), antes, 'toque no TEXTO nao alterna (edita)');
    await ev('document.activeElement.blur()'); await espera(200);
    await C.mouse('mouseMoved', tx.vx, tx.ty); await C.mouse('mousePressed', tx.vx, tx.ty, true); await C.mouse('mouseReleased', tx.vx, tx.ty); await espera(300);
    assert.notEqual(await ev("document.querySelector('.nt-pm [data-type=details]').classList.contains('is-open')"), antes, 'toque na area vazia a direita do texto alterna');
    assert.equal(await ev("!!document.activeElement.closest('.nt-ed')"), false, 'sem foco no editor (sem teclado)');
    assert.match(await ev("document.querySelector('.nt-pm').innerText"), /Toggle A/, 'texto do toggle preservado');
  });

  await t.test('16/17) imagem: toque abre o visualizador; Enter mantem e colar substitui a imagem selecionada', async () => {
    const selImg = () => ev(`(()=>{const v=NT.ed.view;let p=-1;v.state.doc.descendants((n,q)=>{if(n.type.name==='image'&&p<0)p=q});if(p<0)return false;v.dispatch(v.state.tr.setSelection(TT.pm.state.NodeSelection.create(v.state.doc,p)));v.focus();return true})()`);
    const nImg = () => ev("(()=>{let n=0;NT.ed.state.doc.descendants(x=>{if(x.type.name==='image')n++});return n})()");
    const img = { type: 'image', attrs: { src: './img/teste-a.png' } };
    await reset(par('antes'), img, par('depois'));
    await ev("document.activeElement.blur()"); await espera(300);
    await ate("document.querySelector('img.nt-img')&&document.querySelector('img.nt-img').complete");
    await C.click('img.nt-img'); await espera(400);
    assert.equal(await ev("!document.getElementById('zoom').hidden"), true, 'toque abre o visualizador');
    await ev("zClose()");
    // toque longo seleciona a imagem (sem abrir o visualizador)
    await ev("document.activeElement.blur()"); await espera(200);
    await ev("(()=>{const i=document.querySelector('img.nt-img');i.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:3,clientX:100,clientY:300}));return 1})()"); await espera(700);
    assert.equal(await ev('NT.ed.state.selection.node?.type.name'), 'image', 'toque longo seleciona a imagem');
    // Enter
    await reset(par('antes'), img, par('depois'));
    assert.equal(await selImg(), true);
    await C.especial('Enter'); await espera(250);
    assert.equal(await nImg(), 1, '1.7.0: Enter com imagem selecionada NAO remove a imagem');
    assert.match(await ev("NT.ed.getText()"), /antes[\s\S]*depois/, 'texto ao redor preservado');
    // Colar texto
    await reset(par('antes'), img, par('depois'));
    assert.equal(await selImg(), true);
    await ev(`(()=>{const dt=new DataTransfer();dt.setData('text/plain','colado');NT.ed.view.dom.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));return 1})()`);
    await espera(300);
    assert.equal(await nImg(), 0, 'colar com imagem selecionada substitui a imagem');
    assert.match(await ev("NT.ed.getText()"), /colado/);
    assert.match(await ev("NT.ed.getText()"), /antes[\s\S]*depois/);
  });

  await t.test('19) imagem carregando: placeholder neutro; falha: "tocar para tentar de novo"', async () => {
    await ev("window.__ntImgErroMs=300;BCBR.imgPronta=()=>null;0");
    await reset(par('x'), { type: 'image', attrs: { src: './img/nao-existe-xyz.png' } });
    const w0 = await ev("(()=>{const w=document.querySelector('.nt-img-wrap');return w?{c:w.classList.contains('carregando'),e:w.classList.contains('erro'),h:w.getBoundingClientRect().height,op:getComputedStyle(w.querySelector('img')).opacity}:null})()");
    assert.ok(w0 && (w0.c || w0.e) && w0.h >= 100, 'bloco reservado com altura: ' + JSON.stringify(w0));
    assert.equal(w0.op, '0', 'nunca mostra a imagem quebrada');
    await ate("!!document.querySelector('.nt-img-wrap.erro')", 8000).catch(async (e) => { throw new Error(e.message + ' :: ' + await ev("JSON.stringify([...document.querySelectorAll('.nt-img-wrap')].map(w=>w.className+' '+w.querySelector('img').complete+' '+w.querySelector('img').src))")) });
    assert.match(await ev("getComputedStyle(document.querySelector('.nt-img-wrap'),'::after').content"), /tentar de novo/);
    assert.equal(await ev("getComputedStyle(document.querySelector('.nt-img-wrap img')).opacity"), '0');
    await ev("BCBR.imgPronta=()=>null;document.querySelector('.nt-img-wrap').click()");
    assert.equal(await ev("document.querySelector('.nt-img-wrap').classList.contains('erro')"), false, 'toque tenta de novo');
  });

  assert.deepEqual(C.erros, [], 'erro JS: ' + C.erros.join(' | '));
});
