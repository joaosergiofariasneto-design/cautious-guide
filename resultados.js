/* Resultado por escola: contas e folha A4 com gráficos, para enviar junto com os laudos.
   Só totais: aqui não entram nome, nascimento nem código de criança. Quem busca os dados é o app.js. */
import { nivel } from './laudo.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x, n) => n ? Math.round(100 * x / n) : 0;
/* as três porcentagens somam sempre 100: a sobra vai para a maior fração */
const pct3 = (nv, n) => {
  if (!n) return [0, 0, 0];
  const e = nv.map(x => 100 * x / n), o = e.map(Math.floor), meta = Math.round(e[0] + e[1] + e[2]);
  const f = [2, 1, 0].sort((a, b) => (e[b] - o[b]) - (e[a] - o[a]));
  for (let i = 0; o[0] + o[1] + o[2] < meta; i++) o[f[i]]++;
  return o;
};
const pl = (n, um, mais) => `${n} ${n == 1 ? um : mais}`;
/* turma com poucas crianças deixaria adivinhar de quem é o resultado */
export const MIN_TURMA = 5;
const MOLAR = ['16', '26', '36', '46'];
const ACHADOS = [
  ['Mancha ou sulco suspeito de cárie', c => c.tem(2)],
  ['Cárie aparente', c => c.tem(1)],
  ['Dentes fora de posição (ortodontista)', c => c.orto == 'moderada' || c.orto == 'alta'],
  ['Placa visível', c => c.tem(7)],
  ['Possível tártaro', c => c.tem(6)],
  ['Restauração aparente', c => c.tem(3)]
];

/* l: um item por criança { risco, orto, img, dentes, turma, assinado } */
export function resumoEscola(l) {
  const r = { n: l.length, assinados: l.filter(x => x.assinado).length, nv: [0, 0, 0], sem: 0, turmas: {} };
  const cs = l.map(x => { const d = x.dentes || {}, v = Object.values(d).map(Number); return { ...x, d, tem: e => v.includes(e), nv: nivel(x.risco, x.orto, x.img) }; });
  cs.forEach(c => {
    const t = r.turmas[c.turma || 'Sem turma'] ||= { n: 0, nv: [0, 0, 0], sem: 0 }; t.n++;
    if (c.nv < 0) { r.sem++; t.sem++; } else { r.nv[c.nv]++; t.nv[c.nv]++; }
  });
  r.achados = ACHADOS.map(([t, f]) => ({ t, x: cs.filter(f).length })).sort((a, b) => b.x - a.x);
  r.molar = cs.filter(c => MOLAR.some(t => +c.d[t] == 1 || +c.d[t] == 2)).length;
  return r;
}

const N = [['Alerta', 2, 'precisam de dentista com prioridade'], ['Atenção', 1, 'precisam de consulta de avaliação'], ['Prevenção', 0, 'sem problema aparente nas fotos']];
/* o número só entra na faixa se couber; a legenda e os quadros trazem o resto */
const faixa = (nv, n) => `<div class="rs-b">${N.filter(x => nv[x[1]]).map(x => `<i class="rs-c${x[1]}" style="flex:${nv[x[1]]}">${nv[x[1]] / n >= .06 ? nv[x[1]] : ''}</i>`).join('')}</div>`;

/* d: { escola, cidade, datas, previa, l, fora (laudos ainda sem assinatura, deixados de fora), quando } */
export function folhaEscola(d) {
  const r = resumoEscola(d.l), n = r.n;
  const ts = Object.entries(r.turmas).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { numeric: true }));
  const mostra = ts.length > 1 && ts.every(([, t]) => t.n >= MIN_TURMA);
  const a = r.nv[2], m = r.nv[1], pc = pct3(r.nv, n);
  return `<div class="rs"><p class="rs-h"><b>Sorriso Saudável Technology</b><span>${d.previa ? '<b class="rs-pv">PRÉVIA · não enviar</b>' : 'Laudos assinados pelo dentista'}</span></p>
<h1>Resultado da triagem bucal</h1>
<p class="rs-e"><b>${esc(d.escola)}</b>${d.cidade ? ' · ' + esc(d.cidade) : ''}</p>
<p>${pl(n, 'criança avaliada', 'crianças avaliadas')} por fotos${d.datas ? ', ' + esc(d.datas) : ''}. ${d.previa ? `<b>${pl(r.assinados, 'laudo assinado', 'laudos assinados')} pelo dentista; ${n - r.assinados} ainda em revisão.</b>` : d.fora ? `${d.fora == 1 ? 'Mais 1 criança foi fotografada; o laudo dela ainda está em revisão e não entra' : `Mais ${d.fora} crianças foram fotografadas; os laudos delas ainda estão em revisão e não entram`} nestes números.` : ''}</p>
<div class="rs-k">${N.map(([t, i, s]) => `<div class="rs-k${i}"><span>${t}</span><strong>${r.nv[i]}</strong><em>${pc[i]}% das crianças</em><p>${s}</p></div>`).join('')}</div>
${r.sem ? `<p>${pl(r.sem, 'criança ficou', 'crianças ficaram')} sem resultado: as fotos precisam ser refeitas.</p>` : ''}
<h2>O que apareceu nas fotos</h2><p class="rs-s">Número de crianças com cada achado. A mesma criança pode estar em mais de uma linha.</p>
<div class="rs-g">${r.achados.map(x => `<span>${x.t}</span><div><i style="width:${100 * x.x / (n || 1)}%"></i><b>${x.x}</b> <em>(${pct(x.x, n)}%)</em></div>`).join('')}</div>
${mostra ? `<h2>Resultado por turma</h2><p class="rs-l">${N.map(x => `<span><i class="rs-c${x[1]}"></i>${x[0]}</span>`).join('')}</p>
<div class="rs-t">${ts.map(([t, v]) => `<span>${esc(t)} <em>(${v.n})</em></span>${faixa(v.nv, v.n)}`).join('')}</div>` : ''}
<h2>O que recomendamos</h2><ul>${[
    a && `Encaminhar primeiro ${a == 1 ? 'a criança' : `as ${a} crianças`} em Alerta. ${a == 1 ? 'Ela está identificada' : 'Elas estão identificadas'} nos laudos individuais.`,
    m && `Marcar consulta de avaliação para ${m == 1 ? 'a criança' : `as ${m} crianças`} em Atenção.`,
    r.molar && `Cuidar dos primeiros molares permanentes: ${r.molar} de ${n} crianças têm cárie aparente ou suspeita neles. O dentista avalia se cabe selante ou flúor.`,
    'Reforçar na escola a escovação com creme dental com flúor, todos os dias.'
  ].filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>
<p class="rs-r">Triagem por imagem, com apoio de IA${d.previa ? '' : ' e revisão do cirurgião-dentista'}: não substitui o exame clínico. "Suspeito" quer dizer que o dentista precisa confirmar no exame. Os números valem só para as crianças avaliadas, não para a escola inteira. Folha sem nomes nem códigos de crianças. Gerada em ${esc(d.quando)}.</p>
</div>`;
}

/* Comparação entre escolas. escolas: [{ escola, fora, l, pares: [{ antes, agora }] }], com os mesmos itens de resumoEscola.
   Tudo em porcentagem, porque as escolas têm tamanhos diferentes. Escola com poucas crianças fica fora da ordem. */
const niv = x => nivel(x.risco, x.orto, x.img);
export function comparaEscolas(escolas) {
  const r = escolas.map(e => {
    const s = resumoEscola(e.l), n = s.nv[0] + s.nv[1] + s.nv[2], ev = { n: 0, melhor: 0, igual: 0, pior: 0, antes: 0, agora: 0 };
    (e.pares || []).forEach(p => {
      const a = niv(p.antes), b = niv(p.agora); if (a < 0 || b < 0) return;
      ev.n++; ev[b < a ? 'melhor' : b > a ? 'pior' : 'igual']++; if (a == 2) ev.antes++; if (b == 2) ev.agora++;
    });
    return { escola: e.escola, fora: e.fora || 0, n, nv: s.nv, pc: pct3(s.nv, n), ev };
  }).filter(x => x.n || x.fora);
  const q = (x, i) => x.nv[i] / x.n;
  return {
    ordem: r.filter(x => x.n >= MIN_TURMA).sort((a, b) => q(b, 2) - q(a, 2) || q(b, 1) - q(a, 1) || a.escola.localeCompare(b.escola, 'pt-BR')),
    poucas: r.filter(x => x.n < MIN_TURMA).sort((a, b) => a.escola.localeCompare(b.escola, 'pt-BR')),
    evol: r.filter(x => x.ev.n >= MIN_TURMA).sort((a, b) => a.escola.localeCompare(b.escola, 'pt-BR')),
    evPoucas: r.filter(x => x.ev.n && x.ev.n < MIN_TURMA).length
  };
}
const barra = ps => `<div class="rs-b">${ps.filter(p => p[1]).map(([c, v]) => `<i class="${c}" style="flex:${v}">${v >= 7 ? v + '%' : ''}</i>`).join('')}</div>`;

/* d: { escolas, cidade, datas, previa, quando } */
export function folhaCompara(d) {
  const r = comparaEscolas(d.escolas), tot = r.ordem.concat(r.poucas), n = tot.reduce((s, x) => s + x.n, 0), fora = tot.reduce((s, x) => s + x.fora, 0), p1 = r.ordem[0];
  const falta = x => x.fora ? (d.previa ? `, mais ${x.fora} sem laudo` : `, ${x.fora == 1 ? 'falta 1 laudo' : `faltam ${x.fora} laudos`}`) : '';
  return `<div class="rs"><p class="rs-h"><b>Sorriso Saudável Technology</b><span>${d.previa ? '<b class="rs-pv">PRÉVIA · não enviar</b>' : 'Laudos assinados pelo dentista'}</span></p>
<h1>Comparação entre as escolas</h1>
<p class="rs-e">${d.cidade ? esc(d.cidade) : ''}</p>
<p>${pl(n, 'criança avaliada', 'crianças avaliadas')} por fotos em ${pl(tot.filter(x => x.n).length, 'escola', 'escolas')}${d.datas ? ', ' + esc(d.datas) : ''}. ${d.previa ? '<b>Inclui laudos que o dentista ainda não assinou.</b>' : fora ? 'A ordem pode mudar quando os laudos que faltam forem assinados.' : ''}</p>
<h2>Quais escolas precisam de prioridade</h2><p class="rs-s">Da maior para a menor porcentagem de crianças em Alerta.</p>
${r.ordem.length ? `<p class="rs-l">${N.map(x => `<span><i class="rs-c${x[1]}"></i>${x[0]}</span>`).join('')}</p>
<div class="rs-q">${r.ordem.map((x, i) => `<div><p><b>${i + 1}. ${esc(x.escola)}</b> <em>${x.nv[2]} de ${x.n} crianças em Alerta${falta(x)}</em></p>${barra([2, 1, 0].map(k => ['rs-c' + k, x.pc[k]]))}</div>`).join('')}</div>` : `<p>Ainda não há escola com pelo menos ${MIN_TURMA} laudos ${d.previa ? 'prontos' : 'assinados'} para comparar.</p>`}
${r.poucas.length ? `<p class="rs-s rs-n">Ainda com poucos laudos para entrar na ordem (menos de ${MIN_TURMA}): ${r.poucas.map(x => esc(x.escola)).join('; ')}.</p>` : ''}
<h2>As crianças melhoraram nas visitas seguintes?</h2><p class="rs-s">Compara a primeira e a última visita das mesmas crianças.</p>
${r.evol.length ? `<p class="rs-l"><span><i class="rs-c0"></i>Melhoraram</span><span><i class="rs-ci"></i>Ficaram iguais</span><span><i class="rs-c2"></i>Pioraram</span></p>
<div class="rs-q">${r.evol.map(x => { const [i, m, p] = pct3([x.ev.igual, x.ev.melhor, x.ev.pior], x.ev.n); return `<div><p><b>${esc(x.escola)}</b> <em>${x.ev.n} crianças com duas visitas ou mais. Em Alerta: antes ${x.ev.antes}, agora ${x.ev.agora}</em></p>${barra([['rs-c0', m], ['rs-ci', i], ['rs-c2', p]])}</div>`; }).join('')}</div>${r.evPoucas ? `<p class="rs-s rs-n">${pl(r.evPoucas, 'escola ainda tem', 'escolas ainda têm')} poucas crianças com segunda visita.</p>` : ''}` : `<p>Ainda não dá para saber: é preciso ter pelo menos ${MIN_TURMA} crianças da mesma escola com duas visitas${d.previa ? '' : ' assinadas'}. Este quadro se preenche sozinho quando as novas visitas entrarem.</p>`}
${p1 && r.ordem.length > 1 && p1.nv[2] ? `<h2>O que recomendamos</h2><ul><li>Começar o atendimento por ${esc(p1.escola)}, que tem a maior proporção de crianças em Alerta (${p1.pc[2]}%).</li><li>Nas outras escolas, atender primeiro as crianças em Alerta: são ${r.ordem.slice(1).reduce((s, x) => s + x.nv[2], 0)}, identificadas nos laudos individuais.</li></ul>` : ''}
<p class="rs-r">Triagem por imagem, com apoio de IA${d.previa ? '' : ' e revisão do cirurgião-dentista'}: não substitui o exame clínico. Os números valem só para as crianças avaliadas, não para a escola inteira; diferença pequena entre escolas pode ser acaso. Melhorar ou piorar quer dizer mudar de nível (Alerta, Atenção ou Prevenção). Folha sem nomes nem códigos de crianças. Gerada em ${esc(d.quando)}.</p>
</div>`;
}
