/* Laudo impresso em uma página A4 deitada: em cima, linguagem simples para gestor e família; embaixo, a análise odontológica.
   montaLaudo(d) devolve o HTML; ajustaPagina(el) reduz letra e fotos até caber.
   Se nem assim couber, libera mais páginas: nenhum texto é cortado. */
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SECOES=['COMPARAÇÃO COM A VISITA ANTERIOR','RESTAURAÇÕES','MANCHAS E LESÕES SUSPEITAS','TÁRTARO E PLACA','GENGIVA','OCLUSÃO','LIMITAÇÕES'];
const TITULO={'RESTAURAÇÕES':'Restaurações','MANCHAS E LESÕES SUSPEITAS':'Manchas e lesões','TÁRTARO E PLACA':'Tártaro e placa','GENGIVA':'Gengiva','OCLUSÃO':'Mordida','LIMITAÇÕES':'Limites das fotos'};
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

/* nível do laudo: 2 alerta, 1 atenção, 0 prevenção, -1 sem nível.
   Foto ruim nunca vira "prevenção": sem ver os dentes não dá para dizer que está tudo bem. */
export const NIVEL=['Prevenção','Atenção','Alerta'];
export function nivel(risco,orto,img){if(risco=='alto')return 2;if(risco=='moderado')return 1;if(img=='refazer'||risco!='baixo')return -1;return orto=='moderada'||orto=='alta'?1:0}
const frase=(n,d)=>n==2?'Precisa de dentista com prioridade':n==1?(d.riscoK=='baixo'?'Precisa de avaliação do ortodontista':'Precisa de consulta com dentista'):n==0?'Manter a prevenção':d.imgK=='refazer'?'Refazer as fotos':'Resultado a definir';

/* achados do odontograma em palavras comuns */
export function resumo(den,orto,n){const q={};Object.values(den||{}).forEach(e=>{q[+e]=(q[+e]||0)+1});const em=x=>`${q[x]} ${q[x]>1?'dentes':'dente'}`,o=[];
if(q[1])o.push(`Cárie aparente em ${em(1)}.`);if(q[2])o.push(`Mancha suspeita em ${em(2)}.`);if(q[4])o.push(`${q[4]>1?'Faltam':'Falta'} ${em(4)}.`);if(q[3])o.push(`Restauração aparente em ${em(3)}.`);if(q[6])o.push(`Possível tártaro em ${em(6)}.`);if(q[7])o.push(`Placa visível em ${em(7)}.`);
if(!o.length)o.push(n==0?'Nenhum problema marcado nas fotos.':'Nada marcado no desenho dos dentes. Veja a análise.');
if(orto=='moderada'||orto=='alta')o.push('Posição dos dentes: avaliar com ortodontista.');return o}

export function montaLaudo(d){const E=d.est,s=secoes(d.obs),dir=passos(d.dir),den=d.dentes||{},n=nivel(d.riscoK,d.ortoK,d.imgK);
const cel=(t,i,m,cima)=>{const e=+(den[t]||0),q=`<i class="lp-q${t>'50'?' lp-dl':''}${e?' lp-e'+e:''}"></i>`,b=`<span>${e?`<b>${t}</b>`:t}</span>`;return`<div class="${i==m?'lp-m':''}">${cima?q+b:b+q}</div>`};
const linha=(r,cima)=>`<div class="lp-od" style="grid-template-columns:repeat(${r.length},1fr)">${r.map((t,i)=>cel(t,i,r.length/2,cima)).join('')}</div>`;
const arc=d.arc.sup.concat(d.arc.inf),tem=f=>arc.some(f),us=[...new Set(Object.values(den).map(Number))].filter(e=>e>0).sort();
/* achado marcado que não aparece no desenho (dente de outra dentição) ou que o texto não cita entra escrito, para nada se perder */
const cit=['RESTAURAÇÕES','MANCHAS E LESÕES SUSPEITAS','TÁRTARO E PLACA'].map(x=>s[x]||'').join(' ')+' '+s.intro,falta={};
Object.entries(den).forEach(([t,e])=>{if(+e&&!new RegExp(`(^|\\D)${t}(\\D|$)`).test(cit))(falta[e]=falta[e]||[]).push(t)});
const par=(r,t)=>`<p>${r?`<b>${esc(r)}:</b> `:''}${esc(ponto(maiusc(t)))}</p>`;
const c=d.comp,comp=c?par('Comparação com a visita anterior',`evolução: ${c.evol}. Risco antes${c.data?' ('+c.data+')':''}: ${c.antes}; agora: ${d.risco}.${c.difs?(c.difs.length?' '+c.difs.join('; ')+'.':' Odontograma igual ao da visita anterior.'):''} ${s[SECOES[0]]||''}`.trim()):s[SECOES[0]]?par('Comparação com a visita anterior',s[SECOES[0]]):'';
const an=comp+Object.entries(falta).map(([e,t])=>par(E[e].n,t.join(', '))).join('')+(s.intro?par('',s.intro):'')+Object.keys(TITULO).filter(x=>s[x]).map(x=>par(TITULO[x],s[x])).join('');
const faz=dir.passos.concat(dir.rev?[`Nova triagem em ${dir.rev}.`]:[]),abre=dir.abre.replace(/^Avaliação clínica odontológica:?$/,''),cui=cuidados(d.cont),conc=String(d.conc||'').trim();
const id=(r,v)=>v?`<span>${r?r+': ':''}${esc(v)}</span>`:'';
return`<div class="lp"><div class="lp-h"><p><b>Sorriso Saudável Technology</b> Laudo de triagem bucal por imagem</p>${d.assinado?'':'<p class="lp-ra">RASCUNHO · não assinado</p>'}</div>
<div><div class="lp-t"><h1>${esc(d.code)}</h1><strong>${frase(n,d)}</strong><div class="lp-nv">${NIVEL.map((t,i)=>`<span class="${i==n?'on n'+i:''}">${t}</span>`).join('')}</div></div>
${conc?`<p class="lp-co"><b>Conclusão:</b> ${esc(ponto(maiusc(conc)))}</p>`:''}
<div class="lp-id"><span>Paciente: ${d.paciente?`<b>${esc(d.paciente)}</b>`:'<u></u>'}</span>${id('Nascimento',d.nasc)}${d.escola?id('Escola/turma',d.escola):'<span>Escola/turma: <u></u></span>'}</div>
<div class="lp-id">${id('',d.sexo)}${id('Idade',d.idade)}${id('Fotos de',d.fotosEm).replace(': ',' ')}${id('',d.visita)}${id('Risco',d.risco)}${id('Ortodontia',d.orto)}${id('Imagens',d.img)}</div></div>
<div class="lp-top"><div class="lp-f">${d.fotos.map(f=>`<figure><img src="${f.src}" alt=""><figcaption>${esc(f.t)}</figcaption></figure>`).join('')}<div class="lp-bx"><h2>O que encontramos</h2><ul>${resumo(den,d.ortoK,n).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div></div>
<div class="lp-bx lp-fz"><div><h2>O que precisa ser feito</h2>${abre||!faz.length?`<p>${esc(abre||'A definir')}</p>`:''}${faz.length?`<ol>${faz.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}</div>${cui.length?`<div><h2>Cuidados em casa</h2><ul>${cui.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}</div></div>
<div class="lp-bt"><div><p class="lp-lr"><span>Em cima, lado direito</span><span>Em cima, lado esquerdo</span></p>${linha(d.arc.sup,1)}${linha(d.arc.inf,0)}<p class="lp-lr"><span>Embaixo, lado direito</span><span>Embaixo, lado esquerdo</span></p>
<div class="lp-lg">${tem(t=>t<'50')?'<span><i class="lp-q"></i>Permanente</span>':''}${tem(t=>t>'50')?'<span><i class="lp-q lp-dl"></i>De leite</span>':''}${us.map(e=>`<span><i class="lp-q lp-e${e}"></i>${esc(E[e].n)}</span>`).join('')}</div></div>
<div class="lp-an"><h2>Análise odontológica</h2>${an||'<p>Sem achados descritos.</p>'}</div></div>
<div class="lp-as"><div>${d.assinatura?`<img src="${d.assinatura}" alt="Assinatura">`:''}<p><b>${esc(d.dent||'Cirurgião-dentista')}</b> · ${esc(d.cro||'CRO')}</p></div><div><p>${d.assinado?'Assinado no sistema em '+esc(d.assinado):'Data'}</p></div></div>
<p class="lp-ro">${d.assinado?'Laudo preparado com apoio de IA, revisado e assinado pelo cirurgião-dentista.':'Laudo preparado por IA. Só vale depois de revisado e assinado pelo cirurgião-dentista.'} Triagem por imagem: não substitui o exame clínico. CFO 278/2025.</p></div>`}

/* fotos do celular chegam em pé, com a boca de lado: vira para a esquerda e corta a sobra do afastador */
export async function deita(src){const i=new Image();i.src=src;await i.decode();const w=i.naturalWidth,h=i.naturalHeight;if(h<=w)return src;
const x0=h*.06,cw=h*.8,y0=w*.13,ch=w*.87,c=document.createElement('canvas');c.width=Math.round(cw);c.height=Math.round(ch);const x=c.getContext('2d');x.translate(-x0,w-y0);x.rotate(-Math.PI/2);x.drawImage(i,0,0);return c.toDataURL('image/jpeg',.88)}

/* devolve true se coube em uma página */
export async function ajustaPagina(area){const p=area.querySelector('.lp');
await Promise.all([...p.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
area.classList.add('medir');let ok=false;try{for(const z of['','lp-z1','lp-z2','lp-z3','lp-z4']){p.className='lp '+z;if(ok=p.scrollHeight<=p.clientHeight+1)break}if(!ok)p.className='lp lp-livre';
/* sobrou espaço: as fotos crescem até ocupar a folha */
else{const v=parseFloat(getComputedStyle(p).getPropertyValue('--fa')),mx=/z[234]/.test(p.className)?32:36;for(let h=v+1;h<=mx;h++){p.style.setProperty('--fa',h+'mm');if(p.scrollHeight>p.clientHeight+1){p.style.setProperty('--fa',h-1+'mm');break}}}}finally{area.classList.remove('medir')}
const st=document.createElement('style');st.textContent=`@page{size:A4 landscape;margin:${ok?'0':'9mm 11mm'}}`;area.appendChild(st);return ok}
