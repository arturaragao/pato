// 06/12/2026: comentário da questão em células (## Rótulo), grifo ==x== e legendasResp/créditos
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ler=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const banco=ler('build/banco.js'),questoes=ler('build/questoes.js');
const c=vm.createContext({console});
vm.runInContext(`const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  function md(s){return String(s).split('\\n').map(l=>/^- /.test(l)?'<li>'+l.slice(2)+'</li>':l).join('')}
  const iaParse=s=>({rest:s,fl:null});const imgSrc=String;`,c);
vm.runInContext(banco.slice(banco.indexOf('function claudeMdBloco'),banco.indexOf('function mdFlash')),c);
vm.runInContext(banco.slice(banco.indexOf('const gIdx='),banco.indexOf('function galVai')),c);
vm.runInContext(questoes.slice(questoes.indexOf('function qRevelou'),questoes.indexOf('// ===== 06/12/2026: recarregar')),c);
test('cada ## vira uma célula; sem ## é uma célula "Comentário"',()=>{
  const r=vm.runInContext("claudeMdCelulas('## Diagnóstico\\nTexto\\n\\n## Diferenciais\\n- a\\n- b')",c);
  assert.equal(JSON.stringify(r.map(x=>x.t)),JSON.stringify(['Diagnóstico','Diferenciais']));assert.equal(r[1].b,'- a\n- b');
  const s=vm.runInContext("claudeMdCelulas('Só texto')",c);assert.equal(s.length,1);assert.equal(s[0].t,'Comentário');
  assert.equal(vm.runInContext("claudeMdCelulas('')",c).length,0);
});
test('grifo ==x== vira <mark class="hl">',()=>{
  const h=vm.runInContext("md('a ==b== c')",c);assert.match(h,/<mark class="hl">b<\/mark>/);
});
test('legendasResp só aparece quando liberada; créditos em bloco próprio',()=>{
  vm.runInContext("const q={id:'x',imgs:['i'],legendas:['neutra'],legendasResp:['descrição'],creditos:'Fonte Y'};",c);
  assert.doesNotMatch(vm.runInContext("galeria(q,'q',true,false)",c),/descrição/);
  const h=vm.runInContext("galeria(q,'q',true,true)",c);assert.match(h,/gresp/);assert.match(h,/descrição/);assert.match(h,/neutra/);
  assert.match(vm.runInContext('creditosBloco(q)',c),/qcred.*Fonte Y/);
  assert.equal(vm.runInContext('creditosBloco({})',c),'');
});
test('qRevelou: após responder ou ver resposta da dissertativa',()=>{
  vm.runInContext("var sess={resp:{},rv:{},sim:false}",c);
  assert.equal(vm.runInContext("qRevelou({id:'x'})",c),false);
  vm.runInContext("sess.rv.x=1",c);assert.equal(vm.runInContext("qRevelou({id:'x'})",c),true);
  vm.runInContext("sess.rv={};sess.resp.x={ok:true}",c);assert.equal(vm.runInContext("qRevelou({id:'x'})",c),true);
});
