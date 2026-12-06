// Pato 1.4.0: questões FICTÍCIAS (formato do pato-dados: ar, cl, origem, ano, tags) para os testes de navegador. Nada real.
function questoesFicticias() {
  const areas = ['Patologia geral', 'Mama', 'Hematopatologia', 'Pele'];
  const L = [];
  let n = 0;
  // SBP: sem cl (tema/subtema vazios); tags só de origem/ano/tipo de prova
  for (const ano of [2012, 2023, 2024]) {
    for (let i = 0; i < 8; i++) {
      n++;
      L.push({ id: `sbp-${ano}-teo-${i + 1}`, n: i + 1, enunciado: `Pergunta fictícia ${n} sobre ${areas[i % 4]}.`, alts: { A: 'Opção A', B: 'Opção B', C: 'Opção C', D: 'Opção D' },
        gab: 'ABCD'[i % 4], tags: ['SBP', `TE ${ano}`, 'Prova teórica'], cl: [], ar: areas[i % 4], origem: 'SBP — Título de Especialista', prova: 'Prova teórica', ano });
    }
  }
  // outro site: com tema e subtema (cl), sem ano
  for (let i = 0; i < 4; i++) {
    n++;
    L.push({ id: `po-ficticio-${i + 1}`, n: 100 + i, enunciado: `Pergunta fictícia de outro site ${i + 1}.`, alts: { A: 'Opção A', B: 'Opção B', C: 'Opção C', D: 'Opção D' },
      gab: 'ABCD'[i % 4], tags: ['Pathology Outlines', 'Tema X', 'Subtema Y'], cl: ['Tema X', 'Subtema Y'], ar: 'Mama', origem: 'Pathology Outlines' });
  }
  return L;
}
// troca as questões do app aberto pelas fictícias (e refaz os índices); devolve a quantidade
const INJETA = (qs) => `(()=>{const L=${JSON.stringify(qs)};Q.length=0;L.forEach(x=>{Q.push({imgs:[],imgsCom:[],legendas:[],legendasCom:[],coment:{},ponto:'',pr_tags:{},pr_prova:{},classif:null,...x})});
  Object.keys(QID).forEach(k=>delete QID[k]);Q.forEach(q=>{QID[q.id]=q});Q.forEach(aplicaEd);recalc();render();return Q.length})()`;
module.exports = { questoesFicticias, INJETA };
