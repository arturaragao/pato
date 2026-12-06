// ===== Pato 1.2.0: aba Estudar (mapa de Grande área > Tema > Subtema com nº de questões e acerto por nó) =====
// 1.3.0: a aba Questões É esta tela (a aba Estudar separada saiu; "estudar" cai em Questões). Abrir a aba nunca retoma sozinho:
// mostra o mapa, os filtros e o estudo em andamento (só o último bloco; os outros ficam num recolhível).
// Adaptada da aba Estudar do Radio: aqui a Grande área é o campo "ar" da questão (texto livre do Pato); tema e subtema vêm de "cl"
// (se existir) ou das tags que não são de metadados. Questões sem área ficam em "Sem área" (nada some). Só conta questão com gabarito.
let ptEs={abertos:new Set(),sel:new Set(),n:20,nos:[],f:{area:'',etapa:'',dif:'',status:'todas',ordem:'misto'},outros:new Set()};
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
// filtros Área/Etapa/Dificuldade/Status (mesma regra do Estudar do Radio); a área é o campo "ar" do Pato
function ptEsOk(q,ult,now){
  const f=ptEs.f,u=ult[q.id];
  if(f.area&&ptEsCaminho(q)[0]!==f.area)return false;
  if(f.etapa&&etapaDe(q)!==f.etapa)return false;
  if(f.dif&&q._d!==f.dif)return false;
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
function ptEsNoHtml(o,d){
  const i=ptEs.nos.push(o)-1,sel=o.ids.filter(id=>ptEs.sel.has(id)).length,st=!sel?'false':sel===o.ids.length?'true':'mixed',tem=o.filhos.length>0,ab=tem&&ptEs.abertos.has(o.k);
  const ac=o.resp?Math.round(o.ok/o.resp*100):null;
  return `<div class="fc-no d${d}"><button type="button" class="fc-no-ck ${st==='true'?'on':st==='mixed'?'mx':''}" role="checkbox" aria-checked="${st}" aria-label="Selecionar ${esc(o.label)}" onclick="ptEsSel(${i})"></button><button type="button" class="fc-no-nm" ${tem?`aria-expanded="${ab}" `:''}onclick="${tem?`ptEsAbre(${i})`:`ptEsSel(${i})`}"><i class="fc-no-ch" aria-hidden="true">${tem?'▸':''}</i><span>${esc(o.label)}</span></button><span class="fc-no-ct"><b>${o.n}</b>${ac==null?' <em class="fc-nv">nova</em>':` <em class="${ac>=70?'fc-ok':ac>=60?'fc-nv':'fc-v'}">${ac}%</em>`}</span></div>${ab?`<div class="fc-no-fil">${o.filhos.map(f=>ptEsNoHtml(f,d+1)).join('')}</div>`:''}`;
}
function ptEsSel(i){const o=ptEs.nos[i];if(!o)return;const todos=o.ids.every(id=>ptEs.sel.has(id));o.ids.forEach(id=>todos?ptEs.sel.delete(id):ptEs.sel.add(id));render()}
function ptEsAbre(i){const o=ptEs.nos[i];if(!o)return;ptEs.abertos.has(o.k)?ptEs.abertos.delete(o.k):ptEs.abertos.add(o.k);render()}
function ptEsFiltro(c,v){ptEs.f[c]=v;render()}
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
  ptEs.nos=[];
  const banner=ptBannerEst();
  // gestão (cadastrar/editar/excluir/lista) vem do pato-cadastro.js; recolhida quando já há questões para estudar
  const gestao=typeof vQuestoes==='function'?vQuestoes():'';
  if(!todas.length)return `${banner}${gestao}`;
  const areas=[...new Set(todas.map(q=>ptEsCaminho(q)[0]))].sort((a,b)=>String(a).localeCompare(String(b),'pt'));
  const filtros=[
    ptEsSelect('Área','area',[['','Todas'],...areas.map(a=>[a,a])]),
    ptEsSelect('Etapa','etapa',[['','Todas'],['teórica','teórica'],['prática','prática']]),
    ptEsSelect('Dificuldade','dif',[['','Todas'],...Object.entries(DIF).map(([k,v])=>[k,v.nome])]),
    ptEsSelect('Status','status',[['todas','Todas'],['novas','Não vistas'],['erradas','Que errei'],['duvida','Dúvida/chute'],['vencidas','Revisão vencida']]),
    `<label>Nº <input type="number" min="1" max="200" value="${ptEs.n}" style="width:72px" onchange="ptEs.n=+this.value"></label>`,
    ptEsSelect('Ordem','ordem',[['misto','Misturar (recomendado)'],['bloco','Em bloco']])
  ].join('');
  return `${banner}<div class="card"><h2>Questões</h2>
  <div class="fc-cab"><div class="fc-cab-t"><b>${tot}</b> questões no filtro${resp?` · acerto <b>${Math.round(ok/resp*100)}%</b> em ${resp} respostas`:''}</div><button type="button" class="b fc-cab-bt" ${tot?'':'disabled'} onclick="ptEsComeca()">Começar${nSel?` (${Math.min(nSel,+ptEs.n||20)} de ${nSel})`:''}</button></div>
  <div class="row">${filtros}</div>
  <div class="fc-arv-cab"><h3>Temas e subtemas</h3>${nSel?`<button type="button" class="b s fc-limpa" onclick="ptEs.sel.clear();render()">Limpar (${nSel})</button>`:''}</div>
  <div class="fc-arv" role="tree" aria-label="Temas das questões">${arv.areas.map(a=>ptEsNoHtml(a,0)).join('')||'<p class="mut">Nada neste filtro.</p>'}</div>
  <p class="mut fc-arv-res">Marque áreas, temas ou subtemas (a caixa marca todos os de dentro) e toque em Começar; sem marcar nada, sorteia de todo o filtro. O número ao lado é a quantidade de questões; a porcentagem, o seu acerto.</p>
  <div class="row"><button type="button" class="b s" onclick="ptQAbreModal()">+ Nova questão</button></div></div>
  <details class="pt-outros pt-gestao"${ptEs.gestao?' open':''} ontoggle="ptEs.gestao=this.open"><summary class="b s">Gerenciar questões (cadastrar, editar, excluir)</summary>${gestao}</details>`;
}
