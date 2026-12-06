// ===== Pato: cadastro fácil de Questões e suporte a imagens em Questões/Flashcards =====
// Pato nao embute personalrad.js/foco.js: as telas de questao chamam estas funcoes (opcionais); sem elas o clique em Certeza/Duvida/Chute quebrava (ReferenceError em vQuiz).
function prAvisoBloco(){return ''}
function prProvaBloco(){return ''}
function prDadosBloco(){return ''}
function prTagsBloco(){return ''}
// vFoco (card "Foco" do Painel) está em pato-painel.js

const PATO_AREAS_SUG = [
  'Patologia Geral', 'Ginecopatologia', 'Mama', 'Gastrointestinal',
  'Dermatopatologia', 'Hematopatologia', 'Neuropatologia', 'Uropatologia',
  'Patologia Pulmonar', 'Partes Moles', 'Cabeça e Pescoço', 'Citopatologia',
  'Nefropatologia', 'Patologia Endócrina', 'Patologia Óssea'
];

let ptQFiltroArea = '';
let ptQBusca = '';
let ptQDelId = null;
let ptQModal = null;   // {id?, area, tags, dif, enunciado, alts:{A..E}, gab, coment, imgs:[]}
let ptQSalvando = false;

function ptDatalistAreas() {
  const usadas = new Set(PATO_AREAS_SUG);
  (Q || []).forEach((q) => { if (q.ar) usadas.add(q.ar); });
  return `<datalist id="pato_areas_dl">${[...usadas].sort((a, b) => a.localeCompare(b, 'pt')).map((a) => `<option value="${esc(a)}">`).join('')}</datalist>`;
}

// Redimensiona e comprime imagem para JPEG (até 1600 px), igual ao editor de Notas
function ptImgParaJpg(blob) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1600;
        let w = img.naturalWidth || img.width || 800;
        let h = img.naturalHeight || img.height || 600;
        if (w > max || h > max) {
          if (w >= h) { h = Math.round(h * max / w); w = max; }
          else { w = Math.round(w * max / h); h = max; }
        }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = cv.toDataURL('image/jpeg', 0.86);
        URL.revokeObjectURL(url);
        ok(dataUrl.split(',')[1]);
      } catch (e) { URL.revokeObjectURL(url); no(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Imagem inválida')); };
    img.src = url;
  });
}

async function ptSobeImagem(blob, prefixo = 'q') {
  if (!window.BCBR?.api) throw new Error('Conexão indisponível para enviar imagem.');
  const b64 = await ptImgParaJpg(blob);
  const nome = `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.jpg`;
  await BCBR.api(`/repos/${BCBR.REPO}/contents/imagens/${encodeURIComponent(nome)}`, {
    method: 'PUT',
    body: JSON.stringify({ message: `imagem ${nome}`, content: b64 }),
  });
  return nome;
}

function ptQSerializar(q) {
  const alts = {};
  for (const k of ['A', 'B', 'C', 'D', 'E']) {
    const v = String(q.alts?.[k] || '').trim();
    if (v) alts[k] = v;
  }
  const comentTxt = String(q.coment || '').trim();
  const tags = String(q.tags || '').split(/[;,]/).map((x) => x.trim()).filter(Boolean);
  return {
    id: q.id,
    n: q.n,
    enunciado: String(q.enunciado || '').trim(),
    alts,
    gab: q.gab || 'A',
    dif: q.dif || null,
    ar: String(q.ar || '').trim() || 'Geral',
    tags,
    cl: tags,
    imgs: Array.isArray(q.imgs) ? q.imgs : [],
    claude: comentTxt ? { coment: { geral: comentTxt }, ponto: comentTxt } : {},
  };
}

function ptQDeserializarParaModal(q) {
  const comentTxt = q?.coment?.geral || q?.ponto || '';
  const imgs = (q?.imgs || []).map((x) => String(x).replace(/^gh:/, ''));
  return {
    id: q?.id || '',
    n: q?.n || 0,
    area: q?.ar || '',
    tags: Array.isArray(q?.tags) ? q.tags.join(', ') : '',
    dif: q?.dif || '',
    enunciado: q?.enunciado || '',
    alts: {
      A: q?.alts?.A || '',
      B: q?.alts?.B || '',
      C: q?.alts?.C || '',
      D: q?.alts?.D || '',
      E: q?.alts?.E || '',
    },
    gab: q?.gab || 'A',
    coment: comentTxt,
    imgs,
  };
}

function ptQAtualizaEmMemoria(listaBruta) {
  const dec = (u) => ({
    id: u.id,
    n: u.n,
    grupo: null,
    enunciado: u.enunciado || '',
    alts: u.alts || {},
    gab: u.gab || null,
    tipo: u.tipo,
    resposta: u.resposta || '',
    coment: (u.claude && u.claude.coment) || {},
    ponto: (u.claude && u.claude.ponto) || '',
    tags: Array.isArray(u.tags) ? u.tags : [],
    imgs: (u.imgs || []).map((f) => (String(f).startsWith('gh:') ? f : 'gh:' + f)),
    imgsCom: (u.imgsCom || []).map((f) => (String(f).startsWith('gh:') ? f : 'gh:' + f)),
    acerto: null,
    ar: u.ar || 'Geral',
    cl: Array.isArray(u.cl) ? u.cl : [],
    dif: u.dif || null,
    pr_tags: {},
    pr_prova: {},
    legendas: u.legendas || [],
    legendasCom: u.legendasCom || [],
    legendasResp: u.legendasResp || [],
    creditos: u.creditos || '',
    curso: u.curso || null,
    claudeMd: u.claude_md_suspeito ? '' : (u.claudeMd || u.claude_md || ''),
  });
  window.QUESTOES = listaBruta.map(dec);
  Q = window.QUESTOES;
  QID = Object.fromEntries(Q.map((q) => [q.id, q]));
  Q.forEach(aplicaEd);   // mesmo preparo do carregamento: sem isso falta q._a/_x/_d e a tela de questao quebra (AREA_BY[undefined])
  if (typeof recalc === 'function') recalc();
}

async function ptQGravaNoRepo(mutador) {
  if (!window.BCBR?.api) throw new Error('Sincronização indisponível.');
  for (let tent = 0; tent < 2; tent++) {
    let sha = null;
    let lista = [];
    try {
      const f = await BCBR.api(`/repos/${BCBR.REPO}/contents/dados/questoes.json`);
      sha = f.sha || null;
      if (f.content) {
        const txt = decodeURIComponent(escape(atob(String(f.content).replace(/\n/g, ''))));
        const j = JSON.parse(txt);
        if (Array.isArray(j)) lista = j;
      } else if (f.sha) {
        const txt = await BCBR.raw(f.sha);
        const j = JSON.parse(txt);
        if (Array.isArray(j)) lista = j;
      }
    } catch (e) {
      if (e.status !== 404) throw e;
    }
    const novaLista = mutador(lista);
    const body = {
      message: 'Atualizar questões (Pato)',
      content: BCBR.b64(JSON.stringify(novaLista, null, 2)),
    };
    if (sha) body.sha = sha;
    try {
      await BCBR.api(`/repos/${BCBR.REPO}/contents/dados/questoes.json`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      ptQAtualizaEmMemoria(novaLista);
      return novaLista;
    } catch (e) {
      if (e.status === 409 && tent === 0) continue;
      throw e;
    }
  }
}

function ptQAbreModal(id) {
  const q = id ? QID[id] : null;
  ptQModal = ptQDeserializarParaModal(q);
  ptQRascPinta();
}

function ptQFechaModal() {
  ptQModal = null;
  const el = document.getElementById('pt_q_modal_root');
  if (el) el.innerHTML = '';
}

function ptQRascPinta() {
  let root = document.getElementById('pt_q_modal_root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'pt_q_modal_root';
    document.body.appendChild(root);
  }
  if (!ptQModal) { root.innerHTML = ''; return; }
  const m = ptQModal;
  const imgsHtml = (m.imgs || []).map((nm, idx) => {
    const src = typeof imgSrc === 'function' ? imgSrc('gh:' + nm) : './img/' + nm;
    return `<div class="pt-img-it"><img src="${esc(src)}" alt="Imagem ${idx + 1}"><button type="button" title="Remover imagem" onclick="ptQRemoveImg(${idx})">×</button></div>`;
  }).join('');

  root.innerHTML = `<div class="pt-modal-bg" onclick="if(event.target===this)ptQFechaModal()">
    <div class="pt-modal" role="dialog" aria-modal="true" aria-label="${m.id ? 'Editar questão' : 'Nova questão'}">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h2>${m.id ? 'Editar questão' : 'Nova questão'}</h2>
        <button type="button" class="b s" onclick="ptQFechaModal()">Fechar</button>
      </div>
      ${ptDatalistAreas()}
      <div class="row">
        <label class="pt-campo" style="flex:1;min-width:180px"><b>Área / Tema</b>
          <input type="text" list="pato_areas_dl" placeholder="Ex.: Ginecopatologia" value="${esc(m.area)}" oninput="ptQModal.area=this.value">
        </label>
        <label class="pt-campo" style="flex:1;min-width:160px"><b>Tags / Subtema (opcional)</b>
          <input type="text" placeholder="Ex.: colo uterino, NIC" value="${esc(m.tags)}" oninput="ptQModal.tags=this.value">
        </label>
        <label class="pt-campo" style="min-width:120px"><b>Dificuldade</b>
          <select onchange="ptQModal.dif=this.value">
            <option value="" ${!m.dif ? 'selected' : ''}>Opcional</option>
            <option value="facil" ${m.dif === 'facil' ? 'selected' : ''}>Fácil</option>
            <option value="media" ${m.dif === 'media' ? 'selected' : ''}>Média</option>
            <option value="dificil" ${m.dif === 'dificil' ? 'selected' : ''}>Difícil</option>
          </select>
        </label>
      </div>
      <label class="pt-campo"><b>Enunciado <span class="mut" style="font-weight:400">(aceita Ctrl+V de imagem)</span></b>
        <textarea id="pt_q_enun" rows="4" placeholder="Escreva ou cole o enunciado aqui…" oninput="ptQModal.enunciado=this.value" onpaste="ptQPasteImg(event)">${esc(m.enunciado)}</textarea>
      </label>
      <div class="pt-campo">
        <div class="row" style="justify-content:space-between;align-items:center">
          <b>Imagens da questão</b>
          <label class="b s" style="cursor:pointer;margin:0">+ Anexar imagem<input type="file" accept="image/*" multiple hidden onchange="ptQAnexarArquivos(this.files);this.value=''"></label>
        </div>
        <div class="pt-imgs" id="pt_q_imgs">${imgsHtml || '<span class="mut" style="font-size:.82rem">Nenhuma imagem anexada.</span>'}</div>
      </div>
      <div class="pt-campo"><b>Alternativas (marque o gabarito)</b>
        ${['A', 'B', 'C', 'D', 'E'].map((k) => `<div class="pt-alt-row">
          <input type="radio" name="pt_q_gab" value="${k}" ${m.gab === k ? 'checked' : ''} onchange="ptQModal.gab='${k}'" aria-label="Gabarito ${k}">
          <b>${k})</b>
          <input type="text" placeholder="Alternativa ${k}${k === 'E' ? ' (opcional)' : ''}" value="${esc(m.alts[k] || '')}" oninput="ptQModal.alts['${k}']=this.value">
        </div>`).join('')}
      </div>
      <label class="pt-campo"><b>Comentário / explicação (opcional)</b>
        <textarea rows="3" placeholder="Por que a resposta está certa, diferenciais, ponto-chave…" oninput="ptQModal.coment=this.value">${esc(m.coment)}</textarea>
      </label>
      <div class="row" style="justify-content:flex-end;margin-top:14px">
        <button type="button" class="b s" onclick="ptQFechaModal()">Cancelar</button>
        <button type="button" class="b" id="pt_q_salvar_bt" ${ptQSalvando ? 'disabled' : ''} onclick="ptQSalvar()">${ptQSalvando ? 'Salvando…' : 'Salvar questão'}</button>
      </div>
    </div>
  </div>`;
}

function ptQRemoveImg(idx) {
  if (!ptQModal) return;
  ptQModal.imgs.splice(idx, 1);
  ptQRascPinta();
}

async function ptQAnexarArquivos(files) {
  if (!files || !files.length || !ptQModal) return;
  toast('Enviando imagem…');
  for (const f of files) {
    try {
      const nome = await ptSobeImagem(f, 'q');
      ptQModal.imgs.push(nome);
    } catch (e) {
      toast(e?.message || 'Erro ao enviar imagem.');
    }
  }
  ptQRascPinta();
}

async function ptQPasteImg(e) {
  const items = [...(e.clipboardData?.items || [])];
  const imgItem = items.find((i) => i.type && i.type.startsWith('image/'));
  if (!imgItem) return;
  e.preventDefault();
  const blob = imgItem.getAsFile();
  if (!blob) return;
  await ptQAnexarArquivos([blob]);
}

async function ptQSalvar() {
  if (!ptQModal || ptQSalvando) return;
  const m = ptQModal;
  if (!m.enunciado.trim()) { toast('Escreva o enunciado da questão.'); return; }
  const preenchidas = ['A', 'B', 'C', 'D', 'E'].filter((k) => String(m.alts[k] || '').trim());
  if (preenchidas.length < 2) { toast('Preencha pelo menos 2 alternativas.'); return; }
  if (!String(m.alts[m.gab] || '').trim()) { toast('O gabarito selecionado está vazio.'); return; }

  ptQSalvando = true;
  ptQRascPinta();
  try {
    await ptQGravaNoRepo((lista) => {
      const next = [...lista];
      const maxN = next.reduce((acc, x) => Math.max(acc, Number(x.n) || 0), 0);
      const id = m.id || ('q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
      const reg = ptQSerializar({
        id,
        n: m.id ? (m.n || maxN + 1) : (maxN + 1),
        enunciado: m.enunciado,
        alts: m.alts,
        gab: m.gab,
        dif: m.dif,
        ar: m.area,
        tags: m.tags,
        imgs: m.imgs,
        coment: m.coment,
      });
      const idx = next.findIndex((x) => x.id === id);
      if (idx >= 0) next[idx] = reg;
      else next.unshift(reg);
      return next;
    });
    ptQModal = null;
    ptQSalvando = false;
    ptQRascPinta();
    render();
    toast('Questão salva!');
  } catch (e) {
    ptQSalvando = false;
    ptQRascPinta();
    toast(e?.message || 'Erro ao salvar questão.');
  }
}

async function ptQExcluir(id) {
  if (ptQDelId !== id) { ptQDelId = id; render(); return; }
  ptQDelId = null;
  try {
    await ptQGravaNoRepo((lista) => lista.filter((x) => x.id !== id));
    render();
    toast('Questão excluída.');
  } catch (e) {
    toast(e?.message || 'Erro ao excluir questão.');
  }
}

function ptQFiltradas() {
  const busca = norm(ptQBusca || '');
  return (Q || []).filter((q) => {
    if (ptQFiltroArea && (q.ar || '') !== ptQFiltroArea) return false;
    if (!busca) return true;
    const txt = norm([q.enunciado, q.resposta, q.ar, ...(q.tags || [])].join(' '));
    return txt.includes(busca);
  });
}

function ptQIniciarEstudo() {
  const ids = ptQFiltradas().filter((q) => q.gab).map((q) => q.id);
  if (!ids.length) { toast('Nenhuma questão com gabarito neste filtro.'); return; }
  iniciar(ids, 'estudo', false);
}

// Substitui a tela padrão de Questões para oferecer gestão completa + estudo
function vQuestoes() {
  const areas = [...new Set((Q || []).map((q) => q.ar).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
  const filtradas = ptQFiltradas();
  const comGab = filtradas.filter((q) => q.gab).length;
  const blocosHtml = ''; // 1.3.0: o estudo em andamento agora aparece no topo da tela de Questões (vEstudarPt); aqui fica só a gestão

  if (!Q.length) {
    return `${blocosHtml}<div class="card">
      <h2>Questões</h2>
      <p class="mut">Nenhuma questão cadastrada ainda. Adicione suas próprias questões aos poucos — você pode colar imagens direto do Ctrl+V ou anexar pelo celular.</p>
      <div class="row" style="margin-top:12px">
        <button type="button" class="b" onclick="ptQAbreModal()">+ Nova questão</button>
      </div>
    </div>`;
  }

  return `${blocosHtml}<div class="card">
    <div class="row" style="justify-content:space-between;align-items:center">
      <div><h2 style="margin-bottom:2px">Questões (${Q.length})</h2><span class="mut">${filtradas.length} exibidas · ${comGab} com gabarito</span></div>
      <div class="row">
        <button type="button" class="b" onclick="ptQAbreModal()">+ Nova questão</button>
        <button type="button" class="b s" ${comGab ? '' : 'disabled'} onclick="ptQIniciarEstudo()">Praticar (${comGab})</button>
      </div>
    </div>
    <div class="row" style="margin-top:12px">
      <select aria-label="Filtrar por área" onchange="ptQFiltroArea=this.value;render()">
        <option value="">Todas as áreas (${Q.length})</option>
        ${areas.map((a) => `<option value="${esc(a)}" ${ptQFiltroArea === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
      </select>
      <input type="search" placeholder="Buscar no enunciado ou tags…" value="${esc(ptQBusca)}" oninput="ptQBusca=this.value;render()" style="flex:1;min-width:180px">
    </div>
  </div>
  <div class="blist">
    ${filtradas.map((q, idx) => {
      const ult = (log || []).filter((l) => l.q === q.id).pop();
      const st = ult ? (ult.ok ? '<span class="bok">✓</span>' : '<span class="bbad">✗</span>') : '<span class="mut">·</span>';
      return `<details class="bq">
        <summary>
          <span class="bn">#${q.n || (idx + 1)}</span>
          <span class="bs">${st}</span>
          <span class="bm">
            <span class="be">${esc((q.enunciado || '').slice(0, 140))}${(q.enunciado || '').length > 140 ? '…' : ''}</span>
            <span class="bl">${q.ar ? `<span class="ba">${esc(q.ar)}</span>` : ''}${(q.tags || []).slice(0, 4).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${q.imgs?.length ? `<span class="tag">${q.imgs.length} img</span>` : ''}</span>
          </span>
        </summary>
        <div class="bc">
          <p style="white-space:pre-wrap;margin-top:4px">${esc(q.enunciado)}</p>
          ${ehDis(q) ? qDis(q, null, false, true) : ''}${['A', 'B', 'C', 'D', 'E'].filter((k) => q.alts?.[k]).map((k) => `<div style="margin:3px 0;${q.gab === k ? 'color:var(--ok);font-weight:600' : ''}">${k}) ${esc(q.alts[k])}${q.gab === k ? ' ✓' : ''}</div>`).join('')}
          ${q.ponto ? `<p class="mut" style="margin-top:8px"><b>Comentário:</b> ${esc(q.ponto)}</p>` : ''}
          <div class="row" style="margin-top:10px">
            <button type="button" class="b s" onclick="iniciar(['${esc(q.id)}'],'estudo',false)">Responder</button>
            <button type="button" class="b s" onclick="ptQAbreModal('${esc(q.id)}')">Editar</button>
            <button type="button" class="b s" onclick="ptQExcluir('${esc(q.id)}')">${ptQDelId === q.id ? 'Confirmar exclusão' : 'Excluir'}</button>
          </div>
        </div>
      </details>`;
    }).join('')}
  </div>`;
}

// ===== Flashcards: colar/anexar imagem em Frente/Verso =====
async function ptFcAnexaImg(alvo, blob) {
  try {
    toast('Enviando imagem…');
    const nome = await ptSobeImagem(blob, 'fc');
    const html = `<br><img src="./img/${esc(nome)}" alt="Imagem do flashcard" style="max-width:100%;border-radius:8px;margin-top:4px">`;
    const el = document.getElementById(alvo);
    if (el) {
      el.innerHTML = (el.innerHTML || '') + html;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    toast('Imagem adicionada ao flashcard.');
  } catch (e) {
    toast(e?.message || 'Erro ao enviar imagem.');
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('paste', (e) => {
    const t = e.target;
    if (!t || !['fc_f', 'fc_v', 'ed_f', 'ed_v'].includes(t.id)) return;
    const items = [...(e.clipboardData?.items || [])];
    const imgItem = items.find((i) => i.type && i.type.startsWith('image/'));
    if (!imgItem) return;
    e.preventDefault();
    const blob = imgItem.getAsFile();
    if (blob) ptFcAnexaImg(t.id, blob);
  }, true);
}

// Pato 1.1.5: se uma tela der erro, mostra aviso em vez de deixar a tela anterior parada (causa da confusão Flashcards × Questões).
(function(){
  if(typeof render!=='function'||render.__protegido)return;
  const r0=render;
  render=function(){
    try{return r0.apply(this,arguments)}
    catch(e){
      console.error('Erro ao desenhar a tela',tela,e);
      const el=document.getElementById('app');
      if(el){
        const prim=(typeof tabsOrdenadas==='function'&&tabsOrdenadas()[0]?.[0])||'';
        el.innerHTML=`<div class="card" style="max-width:520px;margin:24px auto;text-align:center"><h3>Esta tela deu erro</h3>
<p class="mut" style="font-size:.85rem">Nada foi perdido. Volte e tente de novo; se repetir, avise o Artur.</p>
<p class="mut" style="font-size:.72rem;opacity:.7;word-break:break-word">${String(e&&e.message||e).replace(/[<>&]/g,'')}</p>
<div class="row" style="justify-content:center">${prim?`<button class="b" onclick="go('${prim}')">Voltar ao início</button>`:''}<button class="b s" onclick="location.reload()">Recarregar</button></div></div>`;
      }
      setTimeout(()=>{throw e},0);   // continua visível como erro (testes e diagnóstico)
    }
  };
  render.__protegido=true;
})();