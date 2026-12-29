/* Lista de crianças atendidas: contas, folha impressa e planilha. Quem busca os dados é o app.js.
   Um atendimento = uma visita com as 5 fotos concluídas e enviadas para laudo. A lista leva NOMES: é confidencial. */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SEM_ESCOLA = 'Sem escola informada';

/* f: escola, turma, de e ate (aaaa-mm-dd); vazio = tudo */
export function filtra(at, f) {
  return at.filter(a => (!f.escola || a.escola == f.escola) && (!f.turma || a.turma == f.turma) &&
    (!f.de || (a.dia && a.dia >= f.de)) && (!f.ate || (a.dia && a.dia <= f.ate)))
    .sort((a, b) => a.escola.localeCompare(b.escola, 'pt-BR') || a.turma.localeCompare(b.turma, 'pt-BR', { numeric: true }) ||
      a.nome.localeCompare(b.nome, 'pt-BR') || a.code.localeCompare(b.code) || a.visita - b.visita);
}
export const brDia = d => d ? d.split('-').reverse().join('/') : '';
export function conta(l) {
  const c = new Set(l.map(a => a.code)).size, n = l.length;
  return `${c} ${c == 1 ? 'criança atendida' : 'crianças atendidas'}` + (n > c ? `, ${n} atendimentos (com retornos)` : '');
}
/* a mesma criança cadastrada duas vezes contaria em dobro */
export function repetidas(l) {
  const m = {};
  l.forEach(a => { if (a.chave) (m[a.chave] = m[a.chave] || new Set()).add(a.code); });
  return Object.values(m).filter(s => s.size > 1).map(s => [...s].sort().join(' e '));
}
export function periodo(f) {
  return f.de && f.ate ? (f.de == f.ate ? `Dia ${brDia(f.de)}` : `De ${brDia(f.de)} a ${brDia(f.ate)}`) : f.de ? `Desde ${brDia(f.de)}` : f.ate ? `Até ${brDia(f.ate)}` : 'Todas as datas';
}
const COL = [['Nome', a => a.nome], ['Nascimento', a => brDia(a.nasc) || a.faixa], ['Escola', a => a.escola], ['Série e turma', a => a.turma],
  ['Atendida em', a => brDia(a.dia) || 'sem data'], ['Visita', a => a.tipo], ['Laudo', a => a.laudo], ['Código', a => a.code]];

export function folha(l, f, quando) {
  /* com a escola escolhida ela já está no título: a coluna sobra */
  const cs = COL.filter(c => !(f.escola && c[0] == 'Escola'));
  return `<div class="lsf"><p class="lsf-h"><b>Sorriso Saudável Technology</b><span>Confidencial: contém nomes de crianças</span></p>
<h1>Crianças atendidas</h1><p>${esc([f.escola || 'Todas as escolas', f.turma, periodo(f)].filter(Boolean).join(' · '))}</p><p><b>${conta(l)}</b></p>
<table><thead><tr><th>Nº</th>${cs.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${l.map((a, i) => `<tr><td>${i + 1}</td>${cs.map(c => `<td>${esc(c[1](a))}</td>`).join('')}</tr>`).join('')}</tbody></table>
<p class="lsf-r">Lista gerada em ${esc(quando)}. Triagem por imagem: não substitui o exame clínico.</p></div><style>@page{size:A4 portrait;margin:12mm}</style>`;
}
/* ponto e vírgula e BOM: o Excel em português abre direto, com acentos. Apóstrofo impede texto de virar fórmula */
export function planilha(l) {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  return '\ufeff' + [COL.map(c => q(c[0])), ...l.map(a => COL.map(c => q(c[1](a))))].map(r => r.join(';')).join('\r\n') + '\r\n';
}
