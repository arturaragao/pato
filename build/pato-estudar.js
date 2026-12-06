// ===== Pato 1.2.0: aba Estudar (mapa de Grande área > Tema > Subtema com nº de questões e acerto por nó) =====
// Adaptada da aba Estudar do Radio: aqui a Grande área é o campo "ar" da questão (texto livre do Pato); tema e subtema vêm de "cl"
// (se existir) ou das tags que não são de metadados. Questões sem área ficam em "Sem área" (nada some). Só conta questão com gabarito.
let ptEs={abertos:new Set(),sel:new Set(),n:20,nos:[]};
function ptEsCaminho(q){
  const area=(q.ar&&String(q.ar).trim())||'Sem área',ar0=norm(area);
  const base=Array.isArray(q.cl)&&q.cl.length?q.cl:(q.tags||[]).filter(t=>t&&!isMeta(t));
  return [area,...base.map(s=>String(s).trim()).filter(s=>s&&norm(s)!==ar0)].slice(0,3);
}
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
function ptEsItens(){
  const st={};(log||[]).forEach(l=>{const s=st[l.q]??={resp:0,ok:0};s.resp++;if(l.ok)s.ok++});
  return (Q||[]).filter(q=>q.gab).map(q=>({id:q.id,caminho:ptEsCaminho(q),resp:st[q.id]?.resp||0,ok:st[q.id]?.ok||0}));
}
function ptEsNoHtml(o,d){
  const i=ptEs.nos.push(o)-1,sel=o.ids.filter(id=>ptEs.sel.has(id)).length,st=!sel?'false':sel===o.ids.length?'true':'mixed',tem=o.filhos.length>0,ab=tem&&ptEs.abertos.has(o.k);
  const ac=o.resp?Math.round(o.ok/o.resp*100):null;
  return `<div class="fc-no d${d}"><button type="button" class="fc-no-ck ${st==='true'?'on':st==='mixed'?'mx':''}" role="checkbox" aria-checked="${st}" aria-label="Selecionar ${esc(o.label)}" onclick="ptEsSel(${i})"></button><button type="button" class="fc-no-nm" ${tem?`aria-expanded="${ab}" `:''}onclick="${tem?`ptEsAbre(${i})`:`ptEsSel(${i})`}"><i class="fc-no-ch" aria-hidden="true">${tem?'▸':''}</i><span>${esc(o.label)}</span></button><span class="fc-no-ct"><b>${o.n}</b>${ac==null?' <em class="fc-nv">nova</em>':` <em class="${ac>=70?'fc-ok':ac>=60?'fc-nv':'fc-v'}">${ac}%</em>`}</span></div>${ab?`<div class="fc-no-fil">${o.filhos.map(f=>ptEsNoHtml(f,d+1)).join('')}</div>`:''}`;
}
function ptEsSel(i){const o=ptEs.nos[i];if(!o)return;const todos=o.ids.every(id=>ptEs.sel.has(id));o.ids.forEach(id=>todos?ptEs.sel.delete(id):ptEs.sel.add(id));render()}
function ptEsAbre(i){const o=ptEs.nos[i];if(!o)return;ptEs.abertos.has(o.k)?ptEs.abertos.delete(o.k):ptEs.abertos.add(o.k);render()}
function ptEsComeca(){
  const ids=ptEs.sel.size?[...ptEs.sel]:(Q||[]).filter(q=>q.gab).map(q=>q.id);
  if(!ids.length){toast('Nenhuma questão com gabarito.');return}
  const n=Math.max(1,Math.min(200,+ptEs.n||20));
  iniciar(embaralha(ids).slice(0,n),'estudo',false);
}
function vEstudarPt(){
  const itens=ptEsItens(),arv=ptEsArvore(itens),tot=itens.length,resp=itens.reduce((a,x)=>a+x.resp,0),ok=itens.reduce((a,x)=>a+x.ok,0);
  const nSel=ptEs.sel.size;
  ptEs.nos=[];
  const banner=typeof bannerEst==='function'?bannerEst():'';
  if(!tot)return `${banner}<div class="card"><h2>Estudar</h2><p class="mut">Nenhuma questão com gabarito ainda. Cadastre questões na aba Questões e volte aqui para estudar por tema.</p><div class="row"><button type="button" class="b" onclick="go('questoes')">Ir para Questões</button></div></div>`;
  return `${banner}<div class="card"><h2>Estudar</h2>
  <div class="fc-cab"><div class="fc-cab-t"><b>${tot}</b> questões${resp?` · acerto <b>${Math.round(ok/resp*100)}%</b> em ${resp} respostas`:''}</div><button type="button" class="b fc-cab-bt" onclick="ptEsComeca()">Começar${nSel?` (${Math.min(nSel,+ptEs.n||20)} de ${nSel})`:''}</button></div>
  <div class="fc-arv-cab"><h3>Temas</h3><label class="mut">Nº de questões <input type="number" min="1" max="200" value="${ptEs.n}" style="width:72px" onchange="ptEs.n=+this.value"></label>${nSel?`<button type="button" class="b s fc-limpa" onclick="ptEs.sel.clear();render()">Limpar (${nSel})</button>`:''}</div>
  <div class="fc-arv" role="tree" aria-label="Temas das questões">${arv.areas.map(a=>ptEsNoHtml(a,0)).join('')}</div>
  <p class="mut fc-arv-res">Marque áreas, temas ou subtemas (a caixa marca todos os de dentro) e toque em Começar; sem marcar nada, sorteia de todas. O número ao lado é a quantidade de questões; a porcentagem, o seu acerto.</p></div>`;
}
