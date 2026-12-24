/* Laudo impresso em uma página A4 (padrão aprovado em 22/12/2026).
   montaLaudo(d) devolve o HTML; ajustaPagina(el) reduz letra e fotos até caber.
   Se nem assim couber, libera mais páginas: nenhum texto é cortado. */
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LETRA=['','C','M','R','A','N','T','P'],ESCURO=[2,5];
const SECOES=['COMPARAÇÃO COM A VISITA ANTERIOR','RESTAURAÇÕES','MANCHAS E LESÕES SUSPEITAS','TÁRTARO E PLACA','GENGIVA','OCLUSÃO','LIMITAÇÕES'];
const TITULO={'RESTAURAÇÕES':'Restaurações','MANCHAS E LESÕES SUSPEITAS':'Manchas e lesões suspeitas','TÁRTARO E PLACA':'Tártaro e placa'};
const maiusc=t=>t.charAt(0).toUpperCase()+t.slice(1);
const ponto=t=>/[.!?:]$/.test(t)?t:t+'.';

/* separa as observações em introdução + seções em maiúsculas */
export function secoes(obs){const s={intro:''},p=String(obs||'').split(new RegExp(`(?:^|\\s+)(${SECOES.join('|')}):\\s*`));s.intro=p[0].trim();for(let i=1;i<p.length;i+=2)s[p[i]]=[s[p[i]],p[i+1].trim()].filter(Boolean).join(' ');return s}

/* quebra uma seção em itens (; ou fim de frase, fora de parênteses) e destaca os dentes do começo */
export function itens(t){const o=[];let n=0,a='';for(let i=0;i<t.length;i++){const c=t[i];if(c=='(')n++;if(c==')')n=Math.max(0,n-1);if(!n&&(c==';'||(c=='.'&&/^\s+[A-ZÀ-Ú0-9]/.test(t.slice(i+1))))){o.push(a);a=''}else a+=c}o.push(a);
const D='[1-8][1-8](?!\\d)(?:\\s*\\(ou [1-8][1-8]\\))?',re=new RegExp(`^(${D}(?:(?:\\s*,\\s*|\\s+e\\s+|\\s+a\\s+|\\s*/\\s*)${D})*)\\s*[:,]?\\s+(.+)$`,'s');
return o.map(x=>x.trim()).filter(Boolean).map(x=>{const m=x.match(re);return m?{d:m[1],t:ponto(maiusc(m[2].replace(/^com /,'')))}:{d:'',t:ponto(maiusc(x))}})}

/* direcionamento: abertura, passos 1) 2) 3)... e prazo de reavaliação */
export function passos(dir){let t=String(dir||'').trim(),rev='';const m=t.match(/(?:^|\s)Reavaliação em ([^.;]{1,30})\.?\s*$/);if(m){rev=m[1].trim();t=t.slice(0,m.index).trim()}
const p=[];let pos=-1,ini=0,abre=t;for(let n=1;;n++){const r=new RegExp(`(?:^|\\s)${n}\\)\\s*`,'g');r.lastIndex=ini;const x=r.exec(t);if(!x)break;if(n==1)abre=t.slice(0,x.index).trim();else p.push(t.slice(pos,x.index).trim());pos=ini=x.index+x[0].length}
if(pos>=0)p.push(t.slice(pos).trim());return{abre,passos:p.map(x=>ponto(maiusc(x.replace(/;$/,'')))),rev}}

/* itens do quadro final: separados por ponto e vírgula ou linha, com ou sem 1) 2) */
export const cuidados=t=>String(t||'').split(/;|\n/).map(x=>x.trim().replace(/^(\d{1,2}\)|[-•])\s*/,'')).filter(Boolean).map(x=>ponto(maiusc(x)));

export function montaLaudo(d){const E=d.est,s=secoes(d.obs),temSec=SECOES.some(x=>s[x]),dir=passos(d.dir),den=d.dentes||{};
const cor=x=>`background:${E[x].c};color:${ESCURO.includes(+x)?'#1c1c1c':'#fff'}`;
const linha=r=>`<tr>${r.map((t,i)=>{const e=+(den[t]||0);return`<td class="${i==r.length/2?'lp-m':''}"${e?` style="${cor(e)}"`:''}>${t}${e?`<b>${LETRA[e]}</b>`:''}</td>`}).join('')}</tr>`;
const li=t=>itens(t).map(x=>`<div class="lp-l">${x.d?`<b>${esc(x.d)}</b><span>${esc(x.t)}</span>`:`<span class="lp-w">${esc(x.t)}</span>`}</div>`).join('');
/* achados marcados no odontograma que o texto não cita entram em lista, para nada ficar só na cor */
const cit=['RESTAURAÇÕES','MANCHAS E LESÕES SUSPEITAS','TÁRTARO E PLACA'].map(x=>s[x]||'').join(' '),falta={};
Object.entries(den).forEach(([t,e])=>{if(+e&&!new RegExp(`(^|\\D)${t}(\\D|$)`).test(cit))(falta[e]=falta[e]||[]).push(t)});
const marc=Object.entries(falta).map(([e,t])=>`<p><b>${esc(E[e].n)}:</b> ${t.join(', ')}</p>`).join('');
const ach=marc+Object.keys(TITULO).filter(x=>s[x]).map(x=>`<h3>${TITULO[x]}</h3>${li(s[x])}`).join('');
const c=d.comp,comp=(c||s[SECOES[0]])?`<h2>Comparação com a visita anterior</h2>${c?`<p>Evolução: <b>${esc(c.evol)}</b>. Risco antes${c.data?' ('+esc(c.data)+')':''}: ${esc(c.antes)}; agora: ${esc(d.risco)}.</p>${c.difs?(c.difs.length?`<p>${c.difs.map(esc).join('; ')}.</p>`:'<p>Odontograma igual ao da visita anterior.</p>'):''}`:''}${s[SECOES[0]]?`<p>${esc(s[SECOES[0]])}</p>`:''}`:'';
const go=[['Gengiva','GENGIVA'],['Oclusão','OCLUSÃO']].filter(x=>s[x[1]]).map(x=>`<p><b>${x[0]}:</b> ${esc(s[x[1]])}</p>`).join('');
const obs=(temSec?[s.intro,s['LIMITAÇÕES']]:[s.intro]).filter(Boolean).map(t=>`<p class="lp-s">${esc(ponto(maiusc(t)))}</p>`).join('');
/* laudos antigos, sem estes campos, saem como antes */
const conc=String(d.conc||'').trim(),cui=cuidados(d.cont);
const fim=conc||cui.length?`<div class="lp-fim${conc&&cui.length?' lp-fim2':''}">${conc?`<div><h2>Conclusão</h2><p>${esc(ponto(maiusc(conc)))}</p></div>`:''}${cui.length?`<div><h2>Para continuar melhorando</h2><ul>${cui.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}</div>`:'';
const cel=(r,v,f)=>`<div><small>${r}</small>${f?`<b>${esc(v)}</b>`:esc(v)}</div>`;
return`<div class="lp"><div class="lp-h"><div><h1>Sorriso Saudável Technology</h1><p>Laudo de triagem bucal por imagem</p></div>${d.assinado?'':'<div class="lp-ra">RASCUNHO · não assinado</div>'}</div>
<div><div class="lp-g lp-id1">${cel('Paciente',d.paciente,1)}${cel('Nascimento',d.nasc)}${cel('Escola · série/turma',d.escola)}</div>
<div class="lp-g lp-id2">${cel('Código',d.code,1)}${cel('Sexo',d.sexo)}${cel('Idade',d.idade)}${cel('Data das fotos',d.fotosEm)}${cel('Visita',d.visita)}</div></div>
<div class="lp-g lp-rs lp-r-${esc(d.riscoK||'x')}">${cel('Risco',d.risco,1)}${cel('Ortodontia',d.orto,1)}${cel('Qualidade das fotos',d.img,1)}${cel('Reavaliação',dir.rev||'a definir',1)}</div>
${d.fotos.length?`<div class="lp-f">${d.fotos.map(f=>`<figure><img src="${f.src}" alt=""><figcaption>${esc(f.t)}</figcaption></figure>`).join('')}</div>`:''}
<div><h2>Odontograma · ${esc(d.arc.n)}</h2><table class="lp-o">${linha(d.arc.sup)}${linha(d.arc.inf)}</table><div class="lp-lg">${E.slice(1).map((e,i)=>`<span><i style="${cor(i+1)}">${LETRA[i+1]}</i>${esc(e.n)}</span>`).join('')}</div></div>
<div class="lp-c"><h2>Achados por dente</h2>${ach||'<p>Sem achados marcados no odontograma.</p>'}${go?`<h2>Gengiva e oclusão</h2>${go}`:''}${comp}<h2>Direcionamento</h2>${dir.abre||!dir.passos.length?`<p>${esc(dir.abre||(dir.rev?'Manter acompanhamento.':'a definir'))}</p>`:''}${dir.passos.length?`<ol>${dir.passos.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}${obs?`<h2>${temSec?'Observações e limites das fotos':'Observações'}</h2>${obs}`:''}</div>
${fim}
<div class="lp-as"><div>${d.assinatura?`<img src="${d.assinatura}" alt="Assinatura">`:''}<p><b>${esc(d.dent||'Cirurgião-dentista')}</b> · ${esc(d.cro||'CRO')}</p></div><div><p>${d.assinado?'Assinado no sistema em '+esc(d.assinado):'Data'}</p></div></div>
<p class="lp-ro">Rascunho inicial feito por IA${d.assinado?' e revisado pelo cirurgião-dentista':', a ser revisado e assinado pelo cirurgião-dentista'}. Não substitui o exame clínico. CFO 278/2025.</p></div>`}

/* devolve true se coube em uma página */
export async function ajustaPagina(area){const p=area.querySelector('.lp'),c=p.querySelector('.lp-c'),f=p.querySelector('.lp-f'),im=[...p.querySelectorAll('img')];
await Promise.all(im.map(i=>i.decode().catch(()=>{})));
const fi=f?[...f.querySelectorAll('img')]:[];if(f)f.classList.toggle('lp-dest',fi.length==5&&fi.every(i=>i.naturalWidth>i.naturalHeight));
const cabe=()=>{const a=c.getBoundingClientRect(),k=[...c.children].map(x=>x.getBoundingClientRect());return p.scrollHeight<=p.clientHeight+1&&k.every(r=>r.right<=a.right+2&&r.bottom<=a.bottom+2)};
area.classList.add('medir');let ok=false;try{for(const z of['','lp-z1','lp-z2','lp-z3','lp-z4']){p.className='lp '+z;if(ok=cabe())break}if(!ok)p.className='lp lp-livre'}finally{area.classList.remove('medir')}
const st=document.createElement('style');st.textContent=`@page{size:A4;margin:${ok?'0':'9mm 12mm'}}`;area.appendChild(st);return ok}
