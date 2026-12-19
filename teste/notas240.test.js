// Regressões do Pato v2.4.0 (Notas + iPhone/PWA + Kit UI v3 Lavanda & Sálvia).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '..');
const ler = p => fs.readFileSync(path.join(raiz, p), 'utf8').replace(/\r\n/g, '\n');

test('2.4.0 offline.js: usa prefixo pato-*, storage.persist sempre chamado e preserva imagens pendentes em pato-img', async () => {
  const src = ler('build/offline.js');
  let persistChamado = 0;
  const apagadosCache = [], removidosChaves = [];
  const imgKeys = [
    { url: 'https://app/img/nota-pend1.jpg' },
    { url: 'https://app/img/nota-ok2.jpg' },
    { url: 'https://app/img/nota%20%C3%A3.png' },
  ];
  const imgCache = {
    keys: async () => imgKeys,
    delete: async k => { removidosChaves.push(k.url); },
  };
  let confirmMsg = '';
  const ctx = vm.createContext({
    window: { ntImgsPendentes: () => ['nota-pend1.jpg', 'nota ã.png'], addEventListener() {}, BCBR_VERSAO: '2.4.0' },
    document: { addEventListener() {}, getElementById: () => null, visibilityState: 'visible' },
    localStorage: { getItem: () => '1', setItem() {}, removeItem() {} },
    navigator: {
      onLine: true,
      storage: { persist: async () => { persistChamado++; return true; }, estimate: async () => ({ usage: 0 }) },
      serviceWorker: { getRegistration: async () => null, getRegistrations: async () => [], register: async () => ({}) },
    },
    caches: {
      keys: async () => ['pato-2.4.0', 'pato-img'],
      delete: async k => { apagadosCache.push(k); return true; },
      open: async n => n === 'pato-img' ? imgCache : null,
    },
    confirm: msg => { confirmMsg = msg; return true; },
    setTimeout: (fn) => { if (fn) fn(); return 0; },
    setInterval: () => 0,
    clearTimeout() {},
    Promise, Set, Map, Array, Object, String, Number, Date, Math, JSON,
    encodeURIComponent, decodeURIComponent,
  });
  ctx.window.localStorage = ctx.localStorage;
  const srcSemTimer = src.replace(/\nsetTimeout\(\(\)=>\{[\s\S]*?\},1000\);\s*$/, '\n(async()=>{' + src.match(/setTimeout\(\(\)=>\{([\s\S]*?)\},1000\);/)[1] + '})();');
  vm.runInContext(srcSemTimer, ctx);
  await new Promise(r => setImmediate(r));
  assert.ok(persistChamado >= 1, 'storage.persist deve rodar mesmo sem Baixar offline ativo');

  await ctx.ofDesligar();
  assert.match(confirmMsg, /2.*imagem|2/, 'confirm deve avisar sobre imagens pendentes');
  assert.deepEqual(apagadosCache, ['pato-2.4.0'], 'nao pode apagar cache pato-img inteiro com pendencias');
  assert.deepEqual(removidosChaves, ['https://app/img/nota-ok2.jpg'], 'deve apagar apenas imagens ja enviadas');
});

test('2.4.0 sync-notas.js: conflito no mesmo bloco salva perdedor e lote mantem fila se indice falhar', async () => {
  const src = ler('build/sync-notas.js');
  const mkSync = (api) => {
    const ctx = vm.createContext({ Promise, Set, Map, Array, Object, String, Number, Date, Math, JSON, Error, RegExp, encodeURIComponent, decodeURIComponent, unescape, escape, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), setTimeout: (fn) => { const t = setTimeout(fn, 0); t.unref?.(); return t; }, clearTimeout });
    vm.runInContext(src, ctx);
    const mem = new Map();
    const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
    return { sync: ctx.criarSyncNotas({ api, repo: 'u/r', storage, atraso: 50000 }), mem };
  };

  // Caso 1: conflito salva perdedor em notas-recuperadas
  const arquivos = new Map();
  arquivos.set('notas/paginas/p1.json', { d: { id: 'p1', titulo: 'Pato', pasta: '', ordem: 0, atualizado: '2026-12-19T12:00:00Z', doc: { v: 1, blocos: [{ id: 'b1', atualizado: '2026-12-19T12:00:00Z', conteudo: { type: 'paragraph', content: [{ type: 'text', text: 'versao PC' }] } }] } }, sha: 's1' });
  arquivos.set('notas/indice.json', { d: [{ id: 'p1', titulo: 'Pato', pasta: '', ordem: 0, atualizado: '2026-12-19T12:00:00Z', sha: 's1' }], sha: 'i1' });
  let seq = 1;
  const { sync } = mkSync(async (url, opt = {}) => {
    const p = url.match(/contents\/(.+)$/)?.[1] || url;
    if ((opt.method || 'GET') === 'GET') {
      const a = arquivos.get(p); if (!a) throw Object.assign(new Error('404'), { status: 404 });
      return { content: Buffer.from(JSON.stringify(a.d)).toString('base64'), sha: a.sha, etag: 'e' + a.sha };
    }
    const decoded = JSON.parse(Buffer.from(JSON.parse(opt.body).content, 'base64').toString('utf8'));
    const novoSha = 's' + (++seq); arquivos.set(p, { d: decoded, sha: novoSha });
    return { content: { sha: novoSha }, etag: 'e' + novoSha };
  });
  await sync.pronto;
  sync.salvarPagina({ id: 'p1', titulo: 'Pato', pasta: '', ordem: 0, atualizado: '2026-12-19T11:50:00Z', doc: { v: 1, blocos: [{ id: 'b1', atualizado: '2026-12-19T11:50:00Z', conteudo: { type: 'paragraph', content: [{ type: 'text', text: 'versao iPhone offline' }] } }] } });
  assert.equal(await sync.enviar(), true);
  assert.match(JSON.stringify(arquivos.get('notas/paginas/notas-recuperadas.json')?.d?.doc), /versao iPhone offline/);

  // Caso 2: falha ao gravar indice em lote NAO remove paginas da fila
  const arqs2 = new Map([['notas/indice.json', { d: [], sha: 'i0' }]]);
  const { sync: sync2 } = mkSync(async (url, opt = {}) => {
    const p = url.match(/contents\/(.+)$/)?.[1] || url;
    if ((opt.method || 'GET') === 'GET') {
      const a = arqs2.get(p); if (!a) throw Object.assign(new Error('404'), { status: 404 });
      return { content: Buffer.from(JSON.stringify(a.d)).toString('base64'), sha: a.sha, etag: 'e' + a.sha };
    }
    if (p === 'notas/indice.json') throw Object.assign(new Error('rede caiu'), { status: 500 });
    const decoded = JSON.parse(Buffer.from(JSON.parse(opt.body).content, 'base64').toString('utf8'));
    const novoSha = 'k' + (++seq); arqs2.set(p, { d: decoded, sha: novoSha });
    return { content: { sha: novoSha }, etag: 'e' + novoSha };
  });
  await sync2.pronto; await sync2.listarPaginas();
  sync2.salvarPagina({ id: 'a1', titulo: 'A1', pasta: '', ordem: 0, atualizado: '2026-12-19T12:00:00Z', doc: { v: 1, blocos: [{ id: 'b1', atualizado: '2026-12-19T12:00:00Z', conteudo: { type: 'paragraph', content: [{ type: 'text', text: '1' }] } }] } });
  sync2.salvarPagina({ id: 'a2', titulo: 'A2', pasta: '', ordem: 1, atualizado: '2026-12-19T12:00:00Z', doc: { v: 1, blocos: [{ id: 'b2', atualizado: '2026-12-19T12:00:00Z', conteudo: { type: 'paragraph', content: [{ type: 'text', text: '2' }] } }] } });
  assert.equal(await sync2.enviar(), false);
  assert.equal(sync2.resumo().pendentes, 2, 'fila deve manter os 2 itens se o indice falhar');
});

test('2.4.0 Pato estrutural: iPhone PWA, contraste Lavanda & Salvia >= 4.5, sem Recentes e recursos exclusivos preservados', () => {
  const n1 = ler('build/notas.js'), n2 = ler('build/notas2.js'), head = ler('fonte/artefato-head.html'), css = ler('build/notas.css'), sw = ler('sw.js'), idx = ler('index.html');
  assert.match(sw, /cache:\s*"reload"/, 'sw.js deve forcar reload no install (fix iOS Safari)');
  assert.match(sw, /vendor\/kit-ui\/kit-ui\.css/);
  assert.match(sw, /vendor\/kit-ui\/kit-ui\.js/);
  assert.match(idx, /vendor\/kit-ui\/kit-ui\.css/);
  assert.match(idx, /vendor\/kit-ui\/kit-ui\.js/);
  assert.match(idx, /apple-mobile-web-app-status-bar-style/);
  assert.match(head, /interactive-widget=resizes-content/);
  assert.match(n1, /function ntGaranteToggleMontado\(/);
  assert.match(n1, /window\.ntImgsPendentes=/);
  assert.match(n1, /function ntToastDesfazer\(/);
  assert.match(n1, /function ntRedeEconomica\(/);
  assert.match(n1, /function ntSoTextoEmBloco\(/);
  assert.match(n1, /NT_TOC_MIN=3/);
  assert.match(n1, /ntGlossarioAbre/);
  assert.match(n1, /ntAtlasAbre/);
  assert.match(n1, /pato_img_pend/);
  assert.doesNotMatch(n1, /nt-lat-rec|bcbr_notas_recentes/, 'Pato nao deve ter secao Recentes na lateral');
  assert.match(n2, /ntJsonContemTexto/);
  assert.match(n2, /blocoTxt/, 'Ctrl+F lazy deve concatenar texto inline por bloco');

  // Contraste das 9 cores do editor nos dois temas Lavanda & Salvia
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const [tema, re, bgs] of [
    ['dark', /:root\[data-theme="dark"\] \.nt-ed[^{]*\{([^}]+)\}/, ['#17151d', '#221f2b', '#2c2837']],
    ['light', /:root\[data-theme="light"\] \.nt-ed[^{]*\{([^}]+)\}/, ['#f6f4fa', '#ffffff', '#f0edf7']],
  ]) {
    const m = css.match(re); assert.ok(m, tema);
    for (const [, k, v] of m[1].matchAll(/--(ntc-[\w-]+):(#[0-9a-fA-F]{6})/g)) {
      for (const bg of bgs) assert.ok(razao(v, bg) >= 4.5, `${tema} --${k} (${v}) sobre ${bg} = ${razao(v, bg).toFixed(2)}`);
    }
  }
});
