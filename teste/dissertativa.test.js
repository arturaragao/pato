// Pato 1.3.1: questão dissertativa (SBP) — mostra/oculta a resposta esperada e não aceita "gabarito" como letra.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raiz=path.resolve(__dirname,'..');
const fonte=fs.readFileSync(path.join(raiz,'build/questoes.js'),'utf8').replace(/\r\n/g,'\n');
const trecho=fonte.slice(fonte.indexOf('function ehDis('),fonte.indexOf('if(typeof editar'));
function ctx(sess){const c={sess,md:s=>'<md>'+s+'</md>',esc:s=>s};vm.createContext(c);vm.runInContext(trecho,c);return c}
const q={id:'x',tipo:'dissertativa',alts:{},gab:'dissertativa',resposta:'- achado A'};
test('dissertativa: botão antes, resposta + Acertei/Errei depois, só resposta na leitura',()=>{
  let c=ctx({rv:{},resp:{}});
  assert.equal(c.ehDis(q),true);assert.equal(c.ehDis({alts:{A:'x'}}),false);
  let h=c.qDis(q,null,false,false);
  assert.match(h,/Ver resposta esperada/);assert.doesNotMatch(h,/achado A|Acertei/);
  c=ctx({rv:{x:1},resp:{}});h=c.qDis(q,null,false,false);
  assert.match(h,/<md>- achado A<\/md>/);assert.match(h,/Acertei/);assert.match(h,/Errei/);
  h=c.qDis(q,{ok:true},true,false);assert.match(h,/achado A/);assert.doesNotMatch(h,/Acertei/);   // depois de responder o app mostra o resultado
  h=c.qDis(q,null,false,true);assert.match(h,/achado A/);assert.doesNotMatch(h,/Acertei|Ver resposta/);
  assert.match(c.qDis({...q,resposta:''},null,false,true),/não cadastrada/);
});
test('montagem: shim aceita dissertativa sem alternativas e o app foi regenerado',()=>{
  const shim=fs.readFileSync(path.join(raiz,'shim.js'),'utf8');
  assert.match(shim,/u\.tipo === "dissertativa" \|\|/);assert.match(shim,/resposta: u\.resposta/);
  assert.match(fs.readFileSync(path.join(raiz,'app.js'),'utf8'),/function qDis\(/);
});
