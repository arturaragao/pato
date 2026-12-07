// ===== Pato 1.2.0: aba Estudar (mapa de Grande área > Tema > Subtema com nº de questões e acerto por nó) =====
// 1.3.0: a aba Questões É esta tela (a aba Estudar separada saiu; "estudar" cai em Questões). Abrir a aba nunca retoma sozinho:
// mostra o mapa, os filtros e o estudo em andamento (só o último bloco; os outros ficam num recolhível).
// Adaptada da aba Estudar do Radio: aqui a Grande área é o campo "ar" da questão (texto livre do Pato); tema e subtema vêm de "cl"
// (se existir) ou das tags que não são de metadados. Questões sem área ficam em "Sem área" (nada some). Só conta questão com gabarito.
// 1.4.0: origem e ano da prova (SBP 2012...) NÃO são tema: saem da árvore (isMeta) e viram o filtro "Origem" (fonte + anos, chips).
// A árvore usa o mesmo HTML/CSS do Radio (arvNos: .arv/.trw/.ck).
let ptEs={abertos:new Set(),sel:new Set(),n:20,nos:[],f:{area:'',prova:'',status:'todas',ordem:'misto'},outros:new Set(),orig:{f:new Set(),a:new Set()},origL:{f:[],a:[]},q:''};
// tags que só dizem de onde a questão veio (fonte, ano/prova, tipo de prova): nunca viram tema/subtema
function ptTagOrigem(t){
  const n=String(typeof norm==='function'?norm(t):t||'').trim().toLowerCase();
  if(!n)return false;
  return n==='sbp'||n==='pathology outlines'||n==='prova teorica'||n==='dissertativa'||n==='microscopia'||n==='macroscopia e necropsia'||n==='macroscopia'||/^[a-z]{1,3}\s*(19|20)\d\d$/.test(n)||/^(19|20)\d\d$/.test(n)||n.startsWith('mais de uma resposta aceita');
}
// origem da questão: {fonte:'SBP'|'Pathology Outlines'|...|'', ano:'2012'|''}; vem dos campos origem/ano do pato-dados, com as tags como reserva
function ptOrigemDe(q){
  const bruta=String((q&&q.origem)||'').trim(),o=bruta.toLowerCase(),tgs=((q&&q.tags)||[]).map(t=>String(t).trim().toLowerCase());
  let fonte='';
  if(/^sbp(\b|$)/.test(o)||tgs.includes('sbp')||/^sbp-/.test(String((q&&q.id)||'')))fonte='SBP';
  else if(bruta&&!/^(extensao|manual|app|pato)$/.test(o))fonte=bruta.replace(/\s+[—–-]\s+.*$/,'').trim();
  else if(tgs.includes('pathology outlines'))fonte='Pathology Outlines';
  let ano=q&&q.ano!=null&&/^(19|20)\d\d$/.test(String(q.ano).trim())?String(q.ano).trim():'';
  if(!ano){const t=((q&&q.tags)||[]).map(x=>String(x).trim()).find(x=>/^[A-Za-z]{1,3}\s*(19|20)\d\d$/.test(x)||/^(19|20)\d\d$/.test(x));if(t)ano=t.match(/(19|20)\d\d/)[0]}
  return {fonte,ano};
}
const ptOrigemTxt=q=>{const o=ptOrigemDe(q);return [o.fonte,o.ano].filter(Boolean).join(' ')};
// cabeçalho do quiz: "· SBP 2012" (sem origem conhecida, nada)
const ptCabQ=(q,fb)=>{const t=tituloQ(q,fb);return t?`<span class="mut">·</span><b class="qtitle">${t}</b>`:''};
// 1.6.0: Prova (tipo de prova) e Ano (TE xxxx) derivados das tags; usados nos filtros de Questões e Flashcards
const PT_PROVAS=['Teórica','Microscopia','Macroscopia e necropsia','Dissertativa','Pathology Outlines'];
function ptProvasDeTags(tags,tipo,fonte){
  const n=(Array.isArray(tags)?tags:[]).map(t=>String(typeof norm==='function'?norm(t):t||'').trim().toLowerCase()),r=[];
  if(n.includes('prova teorica'))r.push('Teórica');
  if(n.includes('microscopia'))r.push('Microscopia');
  if(n.includes('macroscopia e necropsia')||n.includes('macroscopia'))r.push('Macroscopia e necropsia');
  if(tipo==='dissertativa'||n.includes('dissertativa'))r.push('Dissertativa');
  if(fonte==='Pathology Outlines'||n.includes('pathology outlines'))r.push('Pathology Outlines');
  return r;
}
const ptProvasDe=q=>ptProvasDeTags(q&&q.tags,q&&q.tipo,ptOrigemDe(q).fonte);
// ano como aparece na tag ("TE 2019"); sem tag de ano usa o campo ano
function ptAnoDeTags(tags,ano){
  const t=(Array.isArray(tags)?tags:[]).map(x=>String(x).trim().replace(/\s+/g,' ')).find(x=>/^[A-Za-z]{1,3} ?(19|20)\d\d$/.test(x));
  if(t)return t.replace(/^([A-Za-z]+) ?(\d{4})$/,(m,a,y)=>a.toUpperCase()+' '+y);
  return ano!=null&&/^(19|20)\d\d$/.test(String(ano).trim())?String(ano).trim():'';
}
const ptAnoDe=q=>ptAnoDeTags(q&&q.tags,q&&q.ano);
const ptAnoNum=a=>+(String(a).match(/\d{4}/)||[0])[0];
// opções dos selects Prova/Ano a partir de [{provas,ano}] (só o que existe nos dados; ano do mais recente ao mais antigo)
function ptProvaAnoOpcoes(itens){
  const P=new Set(),A=new Set();itens.forEach(i=>{i.provas.forEach(p=>P.add(p));if(i.ano)A.add(i.ano)});
  return {provas:PT_PROVAS.filter(p=>P.has(p)),anos:[...A].sort((a,b)=>ptAnoNum(b)-ptAnoNum(a)||String(b).localeCompare(String(a)))};
}
// 1.6.0: chips Área › Tema › Subtema (ar, cl[0], cl[1]) em bloco próprio, no mesmo estilo das tags da questão (depois de responder)
function ptClChips(q){
  const L=[q&&q.ar,...((q&&Array.isArray(q.cl)?q.cl:[]).slice(0,2))].map(x=>String(x??'').trim()).filter(Boolean);
  return L.length?`<div class="tagstop pt-clchips" aria-label="Área, tema e subtema">${L.map(t=>`<span class="tag">${esc(t)}</span>`).join('<span class="mut" aria-hidden="true"> › </span>')}</div>`:'';
}
function ptEsCaminho(q){
  const area=(q.ar&&String(q.ar).trim())||'Sem área',ar0=norm(area);
  const base=Array.isArray(q.cl)&&q.cl.length?q.cl:(q.tags||[]).filter(t=>t&&!isMeta(t));
  return [area,...base.map(s=>String(s).trim()).filter(s=>s&&norm(s)!==ar0)].slice(0,3);
}
// "Ver outros N blocos": recebe o HTML dos cartões .iab (já do mais recente ao mais antigo); mostra só o primeiro e recolhe o resto
function ptBlocosRetratil(html,chave){
  const cards=String(html||'').split(/(?=<div class="iab")/).filter(s=>s.trim());
  if(cards.length<=1)return cards.join('');
  const n=cards.length-1,ab=ptEs.outros.has(chave)?' open':'';
  return cards[0]+`<details class="pt-outros"${ab} ontoggle="ptEs.outros[this.open?'add':'delete']('${chave}')"><summary class="b s">Ver outros ${n} ${n===1?'bloco':'blocos'}</summary>${cards.slice(1).join('')}</details>`;
}
function ptBannerEst(){return ptBlocosRetratil(typeof bannerEst==='function'?bannerEst():'','q')}
// itens: [{id, caminho:[area,tema?,sub?], resp, ok}] -> {areas:[{k,label,n,resp,ok,ids,filhos}]}; k = caminho normalizado
function ptEsArvore(itens){
  const raiz=new Map();
  itens.forEach(it=>{
    let mapa=raiz,k='';
    it.caminho.forEach(label=>{const nk=norm(label);k+=nk+'|';let o=mapa.get(nk);if(!o){o={k,label,n:0,resp:0,ok:0,ids:[],filhos:new Map()};mapa.set(nk,o)}o.n++;o.resp+=it.resp;o.ok+=it.ok;o.ids.push(it.id);mapa=o.filhos});
  });
  const ord=(a,b)=>b.n-a.n||String(a.label).localeCompare(String(b.label),'pt');
  const fecha=o=>({...o,filhos:[...o.filhos.values()].map(fecha).sort(ord)});
  return {areas:[...raiz.values()].map(fecha).sort(ord)};
}
// filtro Origem: qualquer fonte marcada E qualquer ano marcado (grupo vazio = sem restrição)
function ptOrigemOk(q,orig=ptEs.orig){
  if(!orig.f.size&&!orig.a.size)return true;
  const o=ptOrigemDe(q);
  return (!orig.f.size||orig.f.has(o.fonte))&&(!orig.a.size||orig.a.has(o.ano));
}
// filtros Área/Prova/Ano/Status (1.6.0: Etapa e Dificuldade saíram); a área é o campo "ar" do Pato
function ptEsOk(q,ult,now){
  const f=ptEs.f,u=ult[q.id];
  if(f.area&&ptEsCaminho(q)[0]!==f.area)return false;
  if(f.prova&&!ptProvasDe(q).includes(f.prova))return false;
  if(!ptOrigemOk(q))return false;
  if(f.status==='novas')return !u;
  if(f.status==='erradas')return !!u&&!u.ok;
  if(f.status==='duvida')return !!u&&u.conf!=='certeza';
  if(f.status==='vencidas')return !!(srs[q.id]&&srs[q.id].due<=now);
  return true;
}
function ptEsFiltradas(){const ult={},now=Date.now();(log||[]).forEach(l=>{ult[l.q]=l});return (Q||[]).filter(q=>q.gab&&ptEsOk(q,ult,now))}
function ptEsItens(){
  const st={};(log||[]).forEach(l=>{const s=st[l.q]??={resp:0,ok:0};s.resp++;if(l.ok)s.ok++});
  return ptEsFiltradas().map(q=>({id:q.id,caminho:ptEsCaminho(q),resp:st[q.id]?.resp||0,ok:st[q.id]?.ok||0}));
}
// árvore no mesmo HTML/CSS do Radio (arvNos: grande área em faixa, tema em cartão, subtema em linha, círculo de seleção, contagem à direita)
function ptEsArvoreHtml(arv){
  ptEs.nos=[];
  const mapa=new Map(),reg=o=>{mapa.set(o.k,o);o.filhos.forEach(reg)};arv.areas.forEach(reg);
  const est=k=>{const o=mapa.get(k),s=o.ids.filter(id=>ptEs.sel.has(id)).length;return !s?'':s===o.ids.length?'on':'part'};
  const ct=o=>{const ac=o.resp?Math.round(o.ok/o.resp*100):null;return `${o.n}${ac==null?' <em class="fc-nv">nova</em>':` <em class="${ac>=70?'fc-ok':ac>=60?'fc-nv':'fc-v'}">${ac}%</em>`}`};
  ptEs.mapa=mapa;ptEs.raiz=arv.areas;ptEs.est=est;
  const idx=o=>{ptEs.nos.push(o);return ptEs.nos.length-1};
  const opt={qn:norm(ptEs.q||''),nm:o=>o.label,kids:o=>o.filhos,ct,open:o=>ptEs.abertos.has(o.k),key:o=>o.k,
    arg:k=>idx(mapa.get(k)),
    tglJs:(i,leaf)=>leaf?`ptEsSel(${i})`:`ptEsAbre(${i})`,selJs:i=>`ptEsSel(${i})`,est};
  // 1.5.0: grandes áreas em painéis pastel (pato-paineis.js); clicar abre a árvore de temas da área
  const html=pnHtml({areas:arv.areas,qn:opt.qn,kids:opt.kids,nm:opt.nm,key:opt.key,ct:o=>o.n,un:['questão','questões'],
    cas:{pre:'est',base:ptEsCasCfg()},
    est,aberto:o=>ptEs.abertos.has(o.k),idx,tgl:i=>`ptEsAbre(${i})`,sel:i=>`ptEsSel(${i})`,arvore:o=>arvNos([o],opt)});
  return `<div class="arv fc-arv-nos" role="tree" aria-label="Temas das questões">${html||'<p class="mut">Nada neste filtro.</p>'}</div>`;
}
function ptEsSel(i){const o=ptEs.nos[i];if(!o)return;const todos=o.ids.every(id=>ptEs.sel.has(id));o.ids.forEach(id=>todos?ptEs.sel.delete(id):ptEs.sel.add(id));render()}
function ptEsSelK(k){const o=ptEs.mapa&&ptEs.mapa.get(k);if(!o)return;const todos=o.ids.every(id=>ptEs.sel.has(id));o.ids.forEach(id=>todos?ptEs.sel.delete(id):ptEs.sel.add(id));render()}
function ptEsAbre(i){const o=ptEs.nos[i];if(!o)return;ptEs.abertos.has(o.k)?ptEs.abertos.delete(o.k):ptEs.abertos.add(o.k);render()}
function ptEsFiltro(c,v){ptEs.f[c]=v;render()}
// chips de Origem: fontes (SBP primeiro) e anos (mais recente primeiro; só os das fontes marcadas); contagens sobre todas as questões com gabarito
function ptEsOrigemDados(todas){
  const F=new Map(),A=new Map();
  todas.forEach(q=>{const o=ptOrigemDe(q);if(o.fonte)F.set(o.fonte,(F.get(o.fonte)||0)+1);if(o.ano&&(!ptEs.orig.f.size||ptEs.orig.f.has(o.fonte)))A.set(o.ano,(A.get(o.ano)||0)+1)});
  ptEs.orig.f.forEach(v=>{if(!F.has(v))F.set(v,0)});ptEs.orig.a.forEach(v=>{if(!A.has(v))A.set(v,0)});
  const fontes=[...F].sort((a,b)=>(a[0]==='SBP'?-1:b[0]==='SBP'?1:0)||a[0].localeCompare(b[0],'pt')),anos=[...A].sort((a,b)=>b[0].localeCompare(a[0]));
  return {fontes,anos};
}
function ptEsOrig(c,i){const v=ptEs.origL[c][i];if(v==null)return;const s=ptEs.orig[c];s.has(v)?s.delete(v):s.add(v);ptEs.sel.clear();render()}
function ptEsOrigLimpa(){ptEs.orig.f.clear();ptEs.orig.a.clear();ptEs.sel.clear();render()}
function ptEsOrigemHtml(todas){
  const {fontes,anos}=ptEsOrigemDados(todas);
  ptEs.origL={f:fontes.map(x=>x[0]),a:anos.map(x=>x[0])};
  if(!fontes.length&&!anos.length)return '';
  const chip=(c,i,v,n,on)=>`<button type="button" class="tag ${on?'on':''}" style="cursor:pointer" aria-pressed="${on}" onclick="ptEsOrig('${c}',${i})">${esc(v)} <small>${n}</small></button>`;
  const nOr=ptEs.orig.f.size+ptEs.orig.a.size;
  return `<div class="pt-orig"><div class="fc-arv-cab"><h3>Origem</h3>${nOr?`<button type="button" class="b s fc-limpa" onclick="ptEsOrigLimpa()">Limpar (${nOr})</button>`:''}</div>
  ${fontes.length?`<div class="dimg"><div class="kick">Fonte</div>${fontes.map(([v,n],i)=>chip('f',i,v,n,ptEs.orig.f.has(v))).join('')}</div>`:''}
  ${anos.length?`<div class="dimg"><div class="kick">Ano</div>${anos.map(([v,n],i)=>chip('a',i,v,n,ptEs.orig.a.has(v))).join('')}</div>`:''}
  <p class="mut fc-arv-res">Combina com os temas marcados: qualquer fonte e qualquer ano marcados; sem marcar nada, vale tudo.</p></div>`;
}
function ptEsComeca(){
  const ok=new Set(ptEsFiltradas().map(q=>q.id));
  const ids=[...(ptEs.sel.size?[...ptEs.sel].filter(id=>ok.has(id)):ok)];
  if(!ids.length){toast('Nenhuma questão neste filtro.');return}
  const n=Math.max(1,Math.min(200,+ptEs.n||20));
  iniciar((ptEs.f.ordem==='misto'?embaralha(ids):ids).slice(0,n),'estudo',false);
}
function ptEsSelect(rot,campo,opcoes){
  return `<label>${rot} <select onchange="ptEsFiltro('${campo}',this.value)">${opcoes.map(([v,t])=>`<option value="${esc(v)}"${ptEs.f[campo]===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
function vEstudarPt(){
  const todas=(Q||[]).filter(q=>q.gab),itens=ptEsItens(),arv=ptEsArvore(itens),tot=itens.length,resp=itens.reduce((a,x)=>a+x.resp,0),ok=itens.reduce((a,x)=>a+x.ok,0);
  const nSel=ptEs.sel.size;
  const banner=ptBannerEst();
  // gestão (cadastrar/editar/excluir/lista) vem do pato-cadastro.js; recolhida quando já há questões para estudar
  const gestao=typeof vQuestoes==='function'?vQuestoes():'';
  if(!todas.length)return `${banner}${gestao}`;
  const areas=[...new Set(todas.map(q=>ptEsCaminho(q)[0]))].sort((a,b)=>String(a).localeCompare(String(b),'pt'));
  const pa=ptProvaAnoOpcoes(todas.map(q=>({provas:ptProvasDe(q),ano:ptAnoDe(q)})));
  const filtros=[
    ptEsSelect('Prova','prova',[['','Todas'],...pa.provas.map(p=>[p,p])]),
    ptEsSelect('Status','status',[['todas','Todas'],['novas','Não vistas'],['erradas','Que errei'],['duvida','Dúvida/chute'],['vencidas','Revisão vencida']]),
    `<label>Nº <input type="number" min="1" max="200" value="${ptEs.n}" style="width:72px" onchange="ptEs.n=+this.value"></label>`,
    ptEsSelect('Ordem','ordem',[['misto','Misturar (recomendado)'],['bloco','Em bloco']])
  ].join('');
  return `${banner}<div class="card"><h2>Questões</h2>
  <div class="fc-cab"><div class="fc-cab-t"><b>${tot}</b> questões no filtro${resp?` · acerto <b>${Math.round(ok/resp*100)}%</b> em ${resp} respostas`:''}</div><button type="button" class="b fc-cab-bt" ${tot?'':'disabled'} onclick="ptEsComeca()">Começar${nSel?` (${Math.min(nSel,+ptEs.n||20)} de ${nSel})`:''}</button></div>
  <div class="row">${filtros}</div>
  <div class="fc-arv-cab"><h3>Temas e subtemas</h3>${nSel?`<button type="button" class="b s fc-limpa" onclick="ptEs.sel.clear();render()">Limpar (${nSel})</button>`:''}</div>
  <div class="row fc-arv-bus"><input id="pt_tq" type="search" placeholder="Buscar tema (ex.: mama, linfoma)" aria-label="Buscar tema" value="${esc(ptEs.q||'')}" onchange="ptEs.q=this.value;render()"></div>
  ${(()=>{const h=ptEsArvoreHtml(arv);return `<div class="pn-barra">${casHtml('est',ptEsCasCfg())}</div>`+h})()}
  <p class="mut fc-arv-res">Marque áreas, temas ou subtemas (o círculo marca todos os de dentro) e toque em Começar; sem marcar nada, sorteia de todo o filtro. O número ao lado é a quantidade de questões; a porcentagem, o seu acerto.</p>
  ${ptEsOrigemHtml(todas)}
  <div class="row"><button type="button" class="b s" onclick="ptQAbreModal()">+ Nova questão</button></div></div>
  <details class="pt-outros pt-gestao"${ptEs.gestao?' open':''} ontoggle="ptEs.gestao=this.open"><summary class="b s">Gerenciar questões (cadastrar, editar, excluir)</summary>${gestao}</details>`;
}
