// ===== Pato 1.4.0: aba Painel (mesmo painel do Radio, adaptado à patologia) =====
// As "áreas" do Painel são o campo "ar" da questão (texto livre do Pato): cada valor vira uma área registrada na hora (AREAS/AREA_BY do artefato),
// com id estável derivado do nome (prefixo "a-"). As áreas fixas da radiologia continuam no artefato mas só aparecem se uma questão sem "ar" casar com elas. Sem data de prova do CBR: o Foco não fala em dias.
// 1.5.2: function (içada), não const — areaDe() chama ptAreaRegistra durante o carregamento do banco, antes deste trecho rodar (TDZ travava em "Carregando o banco").
function ptAreaId(s){return 'a-'+String(typeof norm==='function'?norm(s):s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')}
function ptAreaRegistra(ar){
  const nome=String(ar||'').trim();if(!nome)return 'sem';
  if(AREA_BY[nome])return nome;   // id já conhecido (compatível com o Radio)
  const id=ptAreaId(nome);
  if(!AREA_BY[id]){const a={id,nome,_n:nome,kw:[]};AREAS.push(a);AREA_BY[id]=a;try{aplicaNomes()}catch(e){}}
  return id;
}
// Foco: o que estudar primeiro. Agrupa por área > tema (cl[0], quando houver) e ordena por
// incidência no banco × erro (suavizado) × fração ainda não vista. Função pura (testada em teste/pato-origem.test.js).
function ptFocoCalc(qs,logs){
  const U={};(logs||[]).forEach(l=>{const x=U[l.q]??={n:0,ok:0};x.n++;if(l.ok)x.ok++});
  const com=(qs||[]).filter(q=>q&&q.gab),tot=com.length||1,G=new Map();
  com.forEach(q=>{
    const a=q._a||'sem',t=(Array.isArray(q.cl)&&q.cl[0])||'',k=a+'|'+t;
    let g=G.get(k);if(!g){g={k,a,t,ids:[],n:0,feitas:0,resp:0,ok:0};G.set(k,g)}
    g.ids.push(q.id);g.n++;const u=U[q.id];if(u){g.feitas++;g.resp+=u.n;g.ok+=u.ok}
  });
  return [...G.values()].filter(g=>g.a!=='sem'||g.t).map(g=>{
    const erro=g.resp?1-(g.ok+1)/(g.resp+2):.5,restam=g.n-g.feitas,incid=g.n/tot;
    return {...g,acerto:g.resp?g.ok/g.resp:null,restam,incid,prio:incid*(.2+erro)*(.5+.5*restam/g.n)};
  }).sort((x,y)=>y.prio-x.prio||y.n-x.n);
}
let ptFocoTop=[];
function ptFocoNome(g){const a=(AREA_BY[g.a]&&AREA_BY[g.a].nome)||g.a;return g.t&&norm(g.t)!==norm(a)?`${a} › ${g.t}`:a}
// treinar um grupo: inéditas e erradas primeiro; se não sobrar nada, o grupo todo
function ptFocoTreina(i){
  const g=ptFocoTop[i];if(!g)return;
  const ult={};(log||[]).forEach(l=>{ult[l.q]=l});
  let ids=g.ids.filter(id=>!ult[id]||!ult[id].ok);if(!ids.length)ids=g.ids.slice();
  iniciar(embaralha(ids).slice(0,cfg.diario||20),'estudo');
}
function vFoco(){
  const G=ptFocoCalc(Q,log);ptFocoTop=G.slice(0,6);
  if(!ptFocoTop.length)return '';
  const resp=log.length,ok=log.filter(l=>l.ok).length,vis=new Set(log.map(l=>l.q)).size,tot=Q.filter(q=>q.gab).length;
  const linhas=ptFocoTop.map((g,i)=>`<tr><td>${i+1}</td><td style="min-width:150px"><b>${esc(ptFocoNome(g))}</b></td><td>${g.n}</td><td>${g.feitas}/${g.n}</td><td>${g.acerto==null?'—':Math.round(g.acerto*100)+'%'}</td><td>${g.restam}</td><td style="text-align:right"><button type="button" class="b s" style="padding:4px 10px" onclick="ptFocoTreina(${i})">Treinar</button></td></tr>`).join('');
  return `<div class="card"><h2>Foco: o que estudar primeiro</h2>
  <p class="mut">Você viu <b style="color:var(--tx)">${vis}</b> de ${tot} questões${resp?` · acerto geral <b style="color:var(--tx)">${Math.round(ok/resp*100)}%</b> em ${resp} respostas`:''}. A ordem combina quanto o tema aparece no banco, o seu erro e o que ainda não foi visto.</p>
  <div class="tw"><table><tr><th>#</th><th>Área › Tema</th><th>Questões</th><th>Feitas</th><th>Acerto</th><th>Restam</th><th></th></tr>${linhas}</table></div></div>`;
}
