// 1.3.0: aba Questões = tela da Estudar; abrir aba não retoma; só 1 bloco visível; rota "estudar" -> Questões
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
function trecho(inicio,fim){
  const i=app.indexOf(inicio),j=app.indexOf(fim,i);
  assert.ok(i>=0&&j>i,`Trecho ausente: ${inicio}`);return app.slice(i,j);
}
const iab=n=>`<div class="iab"><p>bloco ${n}</p></div>`;

test('só o último bloco fica visível; os outros ficam em "Ver outros N blocos"', () => {
  const c=vm.createContext({});
  vm.runInContext(`let ptEs={outros:new Set()};`+trecho('function ptBlocosRetratil','function ptBannerEst'),c);
  const um=c.ptBlocosRetratil(iab(1),'q');
  assert.equal(um,iab(1)); assert.ok(!um.includes('<details'));
  const tres=c.ptBlocosRetratil(iab(1)+iab(2)+iab(3),'q');
  const [fora,dentro]=tres.split('<details');
  assert.ok(fora.includes('bloco 1')&&!fora.includes('bloco 2')&&!fora.includes('bloco 3'));
  assert.ok(dentro.includes('Ver outros 2 blocos')&&dentro.includes('bloco 2')&&dentro.includes('bloco 3'));
  assert.ok(!dentro.includes(' open'));
  assert.ok(c.ptBlocosRetratil(iab(1)+iab(2),'q').includes('Ver outros 1 bloco<'));
  assert.equal(c.ptBlocosRetratil('', 'q'),'');
});

test('clicar na aba não retoma bloco sozinho; "estudar" cai em Questões', () => {
  assert.ok(!/function go\(t,s\)\{[^\n]*qAbre/.test(app),'go não pode mais abrir a última questão sozinho');
  const chamadas=[];
  const c=vm.createContext({tela:'notas',sub:null,fcAbre:()=>{chamadas.push('fcAbre');return true},smkIni(){},render(){},scrollTo(){},setTimeout(){}});
  vm.runInContext(trecho('function goAba(k){','function render(){'),c);
  c.goAba('fc');
  assert.deepEqual(chamadas,[]); assert.equal(vm.runInContext('tela',c),'fc');
  c.go('fc'); assert.deepEqual(chamadas,['fcAbre']); // chamada programática segue retomando
  c.goAba('questoes'); assert.equal(vm.runInContext('tela',c),'questoes');
  c.go('estudar'); assert.equal(vm.runInContext('tela',c),'questoes');
  assert.ok(/onclick="goAba\('\$\{k\}'\)"/.test(app),'menu usa goAba');
});

test('aba Estudar saiu da navegação; Questões renderiza a tela da Estudar', () => {
  assert.ok(app.includes("const TABS=[['notas','Notas'],['tarefas','Tarefas'],['fc','Flashcards'],['questoes','Questões'],['painel','Painel']];"));
  assert.ok(app.includes('questoes:vEstudarPt,'));
  assert.ok(!app.includes("['estudar','Estudar']"));
});