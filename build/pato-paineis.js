// ===== Pato 1.6.0 (cartões compactos + painel flutuante); 1.5.0: painéis pastel das grandes áreas (Questões e Flashcards) + configuração do seletor em cascata =====
// Cada grande área vira um cartãozinho (cor pastel estável pelo nome, contagem, progresso e círculo de seleção); clicar abre os temas daquela área
// (a mesma árvore arvNos, sem a faixa roxa da área). Substitui as barras escuras das grandes áreas. O seletor "Selecionar temas" (build/cascata.js) usa a mesma seleção.
const PN_CORES=10;
const pnNorm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
// cor estável (semente escolhida para separar as áreas mais comuns): depende só do nome da área (sem acento/caixa), nunca da posição nem das outras áreas
function pnCor(nome){let h=1;for(const ch of pnNorm(nome))h=((h*33)^ch.codePointAt(0))>>>0;return h%PN_CORES}
const pnUni=(n,u)=>n===1?u[0]:u[1];
// c: {k,nome,ct,un:[sing,plur],est,aberto,folha,tgl(js),sel(js)}
// 1.6.0: cartão compacto de uma linha (nome + contagem discreta + seta + círculo), sem a linha de acerto
function pnCartao(c){
  const on=c.est==='on',cls=`pn pc${pnCor(c.nome)}${c.aberto?' ab':''}${on?' on':''}${c.folha?' lf':''}`;
  return `<div class="${cls}" role="button" tabindex="0" data-k="${esc(c.k)}" title="${c.ct} ${pnUni(c.ct,c.un)}" ${c.folha?'':`aria-expanded="${c.aberto?'true':'false'}" `}onclick="${c.tgl}" onkeydown="if((event.key==='Enter'||event.key===' ')&&event.target===this){event.preventDefault();this.click()}">`+
    `<span class="pn-nm">${esc(c.nome)}</span><span class="pn-ct">${c.ct}</span>${c.folha?'':'<i class="pn-seta" aria-hidden="true">▸</i>'}`+
    `<span class="ck ${c.est}" role="checkbox" aria-checked="${on?'true':c.est==='part'?'mixed':'false'}" aria-label="Marcar ${esc(c.nome)}" title="Marcar a área inteira" onclick="stp(event);${c.sel}"></span></div>`;
}
// painel flutuante de uma área (temas e, dentro de cada tema, subtemas): é o mesmo componente do "Selecionar temas" (cascata.js) com os temas da área como raiz
const pnId=(pre,k)=>pre+'_'+String(k).replace(/[^A-Za-z0-9]/g,'_');
const pnAreaCfg=(base,n,rot)=>({...base,raiz:base.kids(n),_m:null,fl:true,rot});
// o: {areas, qn, kids(n), nm(n), key(n), ct(n), un, est(k), aberto(n), idx(n)->int, tgl(i), sel(i), arvore(n)->html, cas?:{pre,base}}
// com cas: a seta/cartão abre o painel flutuante (casAbreFecha) em vez da seção inline; com busca (qn) só ficam as áreas que casam e todas abrem inline; sem resultado devolve ''
function pnHtml(o){
  const hit=n=>pnNorm(o.nm(n)).includes(o.qn)||o.kids(n).some(hit);
  const lista=o.qn?o.areas.filter(hit):o.areas;
  if(!lista.length)return '';
  const cartoes=lista.map(n=>{const folha=!o.kids(n).length,i=o.idx(n),id=o.cas?pnId(o.cas.pre,o.key(n)):'';
    const aberto=!folha&&(!!o.qn||(o.cas?typeof casSt!=='undefined'&&casSt.id===id:o.aberto(n)));
    const painel=o.cas&&!folha&&!o.qn?casPainel(id,pnAreaCfg(o.cas.base,n,'Temas de '+o.nm(n))):'';
    return `<div class="pn-w">`+pnCartao({k:o.key(n),nome:o.nm(n),ct:o.ct(n),un:o.un,est:o.est(o.key(n)),aberto,folha,tgl:folha?o.sel(i):o.cas?`casAbreFecha('${id}')`:o.tgl(i),sel:o.sel(i)})+painel+`</div>`});
  const abertas=lista.filter(n=>o.kids(n).length&&(o.qn||(!o.cas&&o.aberto(n)))).map(n=>`<section class="pn-aberta pc${pnCor(o.nm(n))}" aria-label="Temas de ${esc(o.nm(n))}"><h4>Temas de ${esc(o.nm(n))}</h4>${o.arvore(n)}</section>`);
  return `<div class="pn-grade" role="group" aria-label="Grandes áreas">${cartoes.join('')}</div>${abertas.join('')}`;
}// nós inteiros marcados (o mais alto de cada ramo): base do contador "Selecionar temas · N" e do resumo da cascata
function pnMarcados(raiz,kids,est,key){const L=[],v=n=>{const e=est(key(n));if(e==='on')L.push(n);else if(e==='part')kids(n).forEach(v)};raiz.forEach(v);return L}
// ---- configuração do seletor em cascata (cascata.js) para cada aba ----
function ptEsCasCfg(){
  const raiz=ptEs.raiz||[],est=k=>ptEs.est(k);
  return {raiz,nm:o=>o.label,kids:o=>o.filhos,key:o=>o.k,ct:o=>o.n,est,sel:()=>pnMarcados(raiz,o=>o.filhos,est,o=>o.k),toggle:k=>ptEsSelK(k),
    resumo:()=>casResumo(ptEs.sel.size,['questão','questões'],pnMarcados(raiz,o=>o.filhos,est,o=>o.k).length)};
}
function fcCasCfg(){
  const raiz=fcNoRaiz,est=k=>fcNoEst(fcNoMapa.get(k));
  const marc=()=>pnMarcados(raiz,o=>o.filhos,est,o=>o.k);
  return {raiz,nm:o=>o.label,kids:o=>o.filhos,key:o=>o.k,ct:o=>o.n,est,sel:marc,toggle:k=>fcNoSelK(k),
    resumo:()=>casResumo(fcAtivos().filter(fcFiltroOk).length,['cartão','cartões'],marc().length)};
}
