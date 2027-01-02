import { firebaseConfig } from './config.js';
import { boca, onde } from './posicoes.js';
import { montaLaudo, ajustaPagina, deita, nivel, NIVEL } from './laudo.js?v=3';
import { folhaEscola, folhaCompara, MIN_TURMA } from './resultados.js';
import { filtra, conta, repetidas, folha, planilha, brDia, SEM_ESCOLA } from './lista.js';
import { fazCopia, baixa, confere, recupera, resumo, temPasta, estadoAuto, escolhePasta, liberaPasta, vencida, copiaDoDia } from './copia.js?v=2';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { waitForPendingWrites, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, updateDoc, getDoc, getDocs, onSnapshot, query, where, deleteField, writeBatch, runTransaction } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

const FOTOS=[
{k:'frontal',t:'Frontal em oclusão',g:'Capture os dentes de frente',p:'Dentes fechados, mordida leve. Celular reto, na altura da boca.',s:'frente'},
{k:'latd',t:'Lateral direita',g:'Capture o lado direito',p:'Lado direito da criança, à sua esquerda. Dentes fechados. Puxe o afastador e mostre do canino ao último molar.',s:'lado'},
{k:'late',t:'Lateral esquerda',g:'Capture o lado esquerdo',p:'Lado esquerdo da criança, à sua direita. Dentes fechados. Puxe o afastador e mostre do canino ao último molar.',s:'lado'},
{k:'ocs',t:'Oclusal superior',g:'Capture os dentes superiores',p:'Cabeça bem para trás, boca bem aberta. Celular para o céu da boca. Espere focar os dentes do fundo.',s:'arco'},
{k:'oci',t:'Oclusal inferior',g:'Capture os dentes inferiores',p:'Boca bem aberta, língua para trás. Celular para os molares. Espere focar os dentes do fundo.',s:'arcoi'}];
const GUIA={frente:'<ellipse cx="50" cy="50" rx="40" ry="17" fill="none" stroke="#fff" stroke-width=".6" stroke-dasharray="2 1.5"/><line x1="10" y1="50" x2="90" y2="50" stroke="#fff8" stroke-width=".3"/>',
lado:'<ellipse cx="50" cy="50" rx="38" ry="18" fill="none" stroke="#fff" stroke-width=".6" stroke-dasharray="2 1.5"/>',
arco:'<path d="M15 78 C15 20 85 20 85 78" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="2 1.5"/>',
arcoi:'<path d="M15 22 C15 80 85 80 85 22" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="2 1.5"/>'};
const ARC={
decidua:{n:'Dentição decídua',sup:['55','54','53','52','51','61','62','63','64','65'],inf:['85','84','83','82','81','71','72','73','74','75']},
mista:{n:'Dentição mista',sup:['17','16','55','54','53','12','11','21','22','63','64','65','26','27'],inf:['47','46','85','84','83','42','41','31','32','73','74','75','36','37']},
permanente:{n:'Dentição permanente',sup:['18','17','16','15','14','13','12','11','21','22','23','24','25','26','27','28'],inf:['48','47','46','45','44','43','42','41','31','32','33','34','35','36','37','38']}};
const arcPor=a=>a<6?'decidua':a<=12?'mista':'permanente';
const EST=[{n:'Sem achado',c:''},{n:'Cárie',c:'#c8371e'},{n:'Mancha/fissura suspeita',c:'#e0a100'},{n:'Restauração',c:'#2f6ea8'},{n:'Ausente',c:'#777'},{n:'Não erupcionado',c:'#b9b2a8'},{n:'Tártaro',c:'#7a4b1e'},{n:'Placa visível',c:'#a08a00'}];
const DIR={baixo:'Manutenção preventiva: orientação à família, escovação supervisionada e flúor na escola. Nova triagem no próximo ciclo.',moderado:'Programa de acompanhamento: orientação à família, escovação supervisionada e flúor. Agendar avaliação clínica na unidade de saúde.',alto:'Programa intensivo: encaminhar para avaliação e tratamento clínico, orientação à família, escovação supervisionada e flúor.'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const agora=()=>new Date().toLocaleString('pt-BR');
function flash(t){const b=$('#banner');b.textContent=t;b.classList.toggle('hide',!t)}

if(!firebaseConfig){flash('Falta configurar a nuvem (config.js).');throw new Error('sem config')}
const app=initializeApp(firebaseConfig),auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
let K=[],PEND=new Set(),CH={},NUV={},ready=false,unsub=[],EU=null,EQ=[];
const VIEWS=['inicio','cadastro','captura','laudo','banco','lista','resultados','equipe'],PERM={admin:VIEWS,dentista:['inicio','cadastro','captura','laudo','banco','lista']};
/* aba aberta; sem endereço, o celular começa no Início e o PC no Cadastro */
const vista=()=>{const h=(location.hash||'').slice(1);return pode(h)?h:matchMedia('(max-width:860px)').matches?'inicio':'cadastro'};
const pode=v=>!!EU&&(PERM[EU.perfil]||[]).includes(v);
const croTxt=u=>u&&u.cro?`CRO-${(u.uf||'PE').toUpperCase()} ${u.cro}`:'';
const euNome=()=>EU?EU.nome:auth.currentUser.email;

const ida=k=>k.nasc?idade(k.nasc)+' anos':(k.faixa||'idade ?');
const fx=x=>{const k=x.code&&kid(x.code),d=dBr(x.quando||x.enviado);if(k&&k.nasc&&d)return idade(k.nasc,d)+' anos';return fx0(x)};
const fx0=x=>x.faixa||(x.idade!==''&&x.idade!=null&&x.idade!=='?'?x.idade+' anos':'');
function idade(n,ref){if(!n)return'?';const h=ref||new Date(),d=new Date(n+'T12:00');let a=h.getFullYear()-d.getFullYear();if(h.getMonth()<d.getMonth()||(h.getMonth()==d.getMonth()&&h.getDate()<d.getDate()))a--;return a}
/* idade em número para escolher a dentição; sem nascimento, usa o começo da faixa (ex.: 6 a 8 anos) */
const idN=k=>k.nasc?idade(k.nasc):parseInt(String(k.faixa||'').match(/\d+/)||8,10);
const semRede=e=>!navigator.onLine||(e&&(e.code=='unavailable'||/offline/i.test(e.message||'')));
const erroTxt=e=>semRede(e)?'sem internet. Tente de novo quando o sinal voltar.':e.message;
const nFotos=k=>FOTOS.filter(f=>k.fotos&&k.fotos[f.k]).length;
/* laudo antigo da COMPASS vale como histórico, sem assinatura; qualquer outro importado ainda precisa do dentista */
const antigo=l=>!!(l&&l.importado&&/compass/i.test(l.importado)&&!l.assinado);
function sit(k){if(antigo(k.laudo))return['Importado (COMPASS)','t2'];if(k.laudo&&k.laudo.assinado)return['Laudo assinado','t2'];if(k.laudo&&k.laudo.resp)return['Em revisão: '+k.laudo.resp.nome,'t1'];if(k.laudo&&k.laudo.ia)return['Rascunho da IA','t1'];if(k.enviado)return['Aguardando laudo','t1'];if(nFotos(k))return['Fotos em andamento','t0'];return['Só cadastro','t0']}
const nome=k=>CH[k.code]?CH[k.code].nome+' '+CH[k.code].sob:'(nome na chave)';
const kid=c=>K.find(k=>k.code==c);
const put=(c,patch)=>updateDoc(doc(db,'criancas',c),patch).catch(e=>flash('Erro ao salvar: '+e.message));
const norm=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
/* tipo de visita: abaixo do prazo é retorno; a partir dele, reavaliação da prevenção */
const PRAZO_RETORNO=150;
const TIPO={primeira:'Primeira visita',retorno:'Retorno',reavaliacao:'Reavaliação da prevenção'};
const dBr=s=>{const m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?new Date(+m[3],m[2]-1,+m[1],12):null};
const ultData=k=>dBr(k.enviado)||dBr(k.laudo&&k.laudo.assinado)||dBr(k.aberta)||dBr(k.criado);
const dias=d=>d?Math.max(0,Math.round((Date.now()-d)/864e5)):null;
const tipoPor=n=>n!=null&&n<PRAZO_RETORNO?'retorno':'reavaliacao';
const tempo=n=>n==null?'data desconhecida':n<1?'hoje':n<60?n+' dia(s) atrás':Math.round(n/30.4)+' meses atrás';
const visTxt=k=>`Visita ${k.visita||1} · ${TIPO[k.tipoVisita||'primeira']||k.tipoVisita}`;
const EVOL={melhora:'Melhora',estavel:'Estável',piora:'Piora'},RNM={baixo:'Baixo',moderado:'Moderado',alto:'Alto'};
const PREV={};
async function carregaPrev(code,n){const key=code+'_V'+n;if(PREV[key]!==undefined)return;PREV[key]=0;try{const s=await getDoc(doc(db,'visitas',key));PREV[key]=s.exists()?s.data():null}catch(e){PREV[key]=null;setTimeout(()=>delete PREV[key],5000)}if(lcC==code&&L)abreLaudo(code,true,true)}
function difs(a,b){const o=[];new Set([...Object.keys(a||{}),...Object.keys(b||{})]).forEach(t=>{const x=+((a||{})[t]||0),y=+((b||{})[t]||0);if(x==y)return;o.push(y==0?`${t}: ${EST[x].n} na visita anterior, agora sem achado`:x==0?`${t}: achado novo (${EST[y].n})`:`${t}: ${EST[x].n} → ${EST[y].n}`)});return o.sort()}
const prevDe=k=>(k.visita||1)>1?PREV[k.code+'_V'+((k.visita||1)-1)]:undefined;
const nomeK=k=>CH[k.code]?norm(CH[k.code].nome+' '+CH[k.code].sob).replace(/\s+/g,' ').trim():'';

/* login */
$('#login').addEventListener('submit',async e=>{e.preventDefault();$('#lgMsg').textContent='';const pr=new GoogleAuthProvider();pr.setCustomParameters({prompt:'select_account'});
try{await signInWithPopup(auth,pr)}catch(err){const c=err.code||'';$('#lgMsg').textContent=/popup-closed|cancelled-popup/.test(c)?'A janela do Google foi fechada antes de terminar. Toque em Entrar de novo.':/popup-blocked/.test(c)?'O navegador bloqueou a janela do Google. Permita pop-ups para este site e toque em Entrar de novo.':semRede(err)||/network/.test(c)?'Sem internet. Tente de novo quando o sinal voltar.':'Não entrou: '+(c||err.message)}});
$('#btnSair').addEventListener('click',()=>signOut(auth));
onAuthStateChanged(auth,u=>{unsub.forEach(f=>f());unsub=[];K=[];CH={};PEND=new Set();NUV={};VANT={};lsFalta=0;lsAt=[];$('#tAt').innerHTML='';avisaPend();ready=false;
const on=!!u;$('#login').classList.toggle('hide',on);$('#nav').classList.toggle('hide',!on);$('#mMenu').classList.toggle('hide',!on);if(!on)$('#mIni').classList.add('hide');$('#btnSair').classList.toggle('hide',!on);$('#quem').textContent=on?'Conectado: '+u.email:'';
if(!on){EU=null;fechaEd();lembraCopia();VIEWS.forEach(x=>$('#v-'+x).classList.add('hide'));return}
iniciaSessao(u)});
/* sem cadastro ativo: fecha as telas e tira os nomes da memória */
function semAcesso(em){unsub.forEach(f=>f());unsub=[];EU=null;K=[];CH={};L=null;lcC='';fechaEd();$('#nav').classList.add('hide');VIEWS.forEach(x=>$('#v-'+x).classList.add('hide'));['#tLista','#capLista','#capQuem','#iCont','#tAt','#lBox','#rsVer','#printArea'].forEach(x=>{if($(x))$(x).innerHTML=''});flash('Este e-mail não está liberado na equipe. Peça ao administrador para cadastrar '+em+' na aba Equipe.')}
async function iniciaSessao(u){const em=u.email.toLowerCase();
try{const d=await getDoc(doc(db,'usuarios',em));if(d.exists())EU=d.data();else{EU={email:em,nome:u.displayName||em,perfil:'admin',ativo:true,cro:'',uf:'PE',criado:agora()};await setDoc(doc(db,'usuarios',em),EU)}}
catch(e){EU=null;if(semRede(e)){$('#nav').classList.add('hide');flash('Sem internet para conferir o seu acesso. Quando o sinal voltar, recarregue a página.');return}}
if(!EU||EU.ativo===false){semAcesso(em);return}
$('#quem').textContent='Conectado: '+EU.nome+' ('+({admin:'administrador',dentista:'dentista'}[EU.perfil]||EU.perfil)+')';
document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('hide',!pode(a.getAttribute('href').slice(1))));
unsub.push(onSnapshot(collection(db,'usuarios'),s=>{EQ=s.docs.map(d=>d.data());const me=EQ.find(x=>x.email==em);
/* perfil trocado ou acesso desativado com o app aberto: recomeça com as permissões novas */
if(me&&!s.metadata.fromCache&&(me.perfil!=EU.perfil||me.ativo===false)){location.reload();return}
if(me)EU=me;if((location.hash||'').slice(1)=='equipe')rEquipe()},e=>{if(e.code=='permission-denied')semAcesso(em)}));
let a=0;const ok=()=>{if(++a>=2){ready=true;flash('');setTimeout(()=>rodaAuto(false),5000)}refresh()};let ga=0,gb=0;
unsub.push(onSnapshot(collection(db,'criancas'),{includeMetadataChanges:true},s=>{NUV.criancas=!s.metadata.fromCache;PEND=new Set(s.docs.filter(d=>d.metadata.hasPendingWrites).map(d=>d.id));avisaPend();K=s.docs.map(d=>d.data()).filter(k=>k.code).sort((x,y)=>x.code<y.code?-1:1);if(!ga++)ok();else refresh()},e=>flash(e.code=='permission-denied'?'Este e-mail ainda não tem permissão. Peça ao João para liberar.':'Erro ao ler a nuvem: '+e.message)));
unsub.push(onSnapshot(collection(db,'chave'),{includeMetadataChanges:true},s=>{NUV.chave=!s.metadata.fromCache;CH={};s.docs.forEach(d=>{const v=d.data();CH[v.code]=v});if(!gb++)ok();else refresh()},e=>{if(!gb++)ok()}));
rota()}

/* o que foi salvo neste aparelho e ainda não chegou à nuvem */
function avisaPend(){const n=PEND.size;$('#pend').classList.toggle('hide',!n);$('#pend').textContent=n?`${n} cadastro(s) com fotos ou dados guardados só neste aparelho, esperando internet. O envio é automático: deixe esta página aberta e não limpe os dados do navegador.`:''}

/* rotas */
function rota(){if(!auth.currentUser||!EU)return;const v=vista();menuCel(false);$('#mIni').classList.toggle('hide',v=='inicio');
VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hide',x!==v));
document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')=='#'+v));
if(v=='inicio')rIni();if(v=='cadastro')rCad();if(v=='captura'){rCapLista();abreCap()}if(v=='laudo')rLaudo();if(v=='banco')rBanco();if(v=='lista')rLista();if(v=='resultados')rRes();if(v=='equipe')rEquipe()}
function refresh(){if(!EU)return;lembraCopia();const v=vista();if(v=='inicio')rIni();else if(v=='equipe')rEquipe();else if(v=='banco')rBanco(true);else if(v=='lista')rLista();else if(v=='resultados')rRes();else if(v=='laudo')rLaudo(true);else if(v=='captura')rCapLista();else rCad()}
window.addEventListener('hashchange',rota);
/* no celular as abas ficam atrás do botão Menu (style.css esconde a barra em telas estreitas) */
function menuCel(a){$('#nav').classList.toggle('aberto',a);$('#mMenu').setAttribute('aria-expanded',a)}
$('#mMenu').addEventListener('click',()=>menuCel(!$('#nav').classList.contains('aberto')));
$('#nav').addEventListener('click',e=>{if(e.target.closest('a'))menuCel(false)});
$('#mIni').addEventListener('click',()=>{location.hash='inicio'});

/* início: o que fazer agora, pensado para o celular */
function irFotos(c){curC=c;if(location.hash=='#captura')rota();else location.hash='captura'}
function rIni(){$('#iOla').textContent='Olá, '+(String(euNome()).trim().split(/\s+/)[0]||'').replace(/^./,c=>c.toUpperCase());
const and=K.filter(k=>!k.enviado&&!assinada(k)&&nFotos(k)),falta=K.filter(k=>!k.enviado&&!k.laudo&&!nFotos(k)).length;
$('#iRes').textContent=ready?(falta?`${falta} ${falta>1?'crianças esperam':'criança espera'} as fotos.`:'Nenhuma criança esperando fotos.'):'Carregando da nuvem…';
$('#iCont').innerHTML=and.length?`<h3>Continuar de onde parou</h3><div class="clist">${and.slice(-3).reverse().map(k=>`<button type="button" data-c="${esc(k.code)}"><b>${esc(nome(k))}</b><span class="msg">${esc(k.serie)} ${esc(k.turma)} · ${nFotos(k)}/5 fotos${PEND.has(k.code)?' · esperando internet':''}</span></button>`).join('')}</div>`:'';
document.querySelectorAll('#iCont button').forEach(x=>x.addEventListener('click',()=>irFotos(x.dataset.c)))}
$('#iFoto').addEventListener('click',()=>{$('#capBusca').value='';irFotos('')});

/* cadastro */
function rCad(){const b=norm($('#busca').value.trim());
$('#tLista').innerHTML=K.filter(k=>!b||norm(k.code+' '+nome(k)+' '+k.escola).includes(b)).slice().reverse().map(k=>{const[s,c]=sit(k);return`<tr class="pick" data-c="${esc(k.code)}" tabindex="0" title="Registrar retorno"><td><span class="code">${esc(k.code)}</span>${(k.visita||1)>1?`<br><span class="msg">${esc(visTxt(k))}</span>`:''}</td><td>${esc(nome(k))}</td><td>${esc(ida(k))}</td><td>${esc(k.serie)} ${esc(k.turma)}<br><span class="msg">${esc(k.escola)}</span></td><td><span class="tag ${c}">${s}</span></td></tr>`}).join('')||`<tr><td colspan="5" class="msg">${ready?'Nenhuma criança encontrada.':'Carregando da nuvem…'}</td></tr>`;
$('#escolas').innerHTML=[...new Set(K.map(k=>k.escola))].map(e=>`<option value="${esc(e)}">`).join('');
document.querySelectorAll('#tLista tr.pick').forEach(r=>{const go=()=>{retC=r.dataset.c;retExato=false;mostraRet();$('#cRet').scrollIntoView({behavior:'smooth',block:'center'})};r.addEventListener('click',go);r.addEventListener('keydown',e=>{if(e.key=='Enter')go()})});
if(retC)mostraRet()}
/* retorno: paciente já cadastrado volta */
let retC='',retExato=false,forcaNovo=false;
function bloqueio(k){const n=k.visita||1;if(!k.enviado&&!nFotos(k))return'aberta';
if(!k.enviado)return`A visita ${n} tem fotos em andamento. Termine as fotos e toque em "Concluir e enviar para laudo" antes de abrir outra visita.`;
if(!(k.laudo&&(k.laudo.assinado||antigo(k.laudo))))return`O laudo da visita ${n} ainda não foi assinado. Assine na aba 3 (Laudo) antes de abrir a nova visita.`;return''}
function mostraRet(){const b=$('#cRet'),k=kid(retC),esc0=$('#rTipo')&&b.dataset.c==retC?$('#rTipo').value:'';b.dataset.c=retC;if(!k){retC='';b.classList.add('hide');b.innerHTML='';return}
const n=k.visita||1,d=ultData(k),dd=dias(d),t=tipoPor(dd),err=bloqueio(k),m=Math.round(PRAZO_RETORNO/30),sel=esc0||t;b.classList.remove('hide');
b.innerHTML=`<b>${retExato?'Este paciente já está cadastrado':'Paciente selecionado'}: <span class="code">${esc(k.code)}</span></b> · ${esc(nome(k))}, ${esc(ida(k))}<br><span class="msg">${esc(visTxt(k))} · última em ${d?d.toLocaleDateString('pt-BR'):'?'} (${tempo(dd)})</span>
${err=='aberta'?`<p class="msg">A visita ${n} ainda não tem fotos. Ele já aparece no celular, não precisa cadastrar de novo.</p>`:err?`<p class="warn">${esc(err)}</p>`:`<label for="rTipo">Nova visita ${n+1}</label><select id="rTipo"><option value="retorno" ${sel=='retorno'?'selected':''}>Retorno</option><option value="reavaliacao" ${sel=='reavaliacao'?'selected':''}>Reavaliação da prevenção</option></select>
<p class="msg">Pela data: ${dd==null?'sem data da última visita':dd<PRAZO_RETORNO?`menos de ${m} meses desde a última visita, então é retorno`:`${m} meses ou mais desde a última visita, então é reavaliação da prevenção`}. Pode trocar se precisar.</p>
<button type="button" id="rOk">Registrar visita ${n+1} para ${esc(k.code)}</button> `}${ehAdmin()&&!retExato?'<button type="button" class="s" id="rEd">Corrigir cadastro</button> ':''}<button type="button" class="s" id="rX">${retExato?'É outra pessoa: cadastrar novo':'Fechar'}</button><p class="msg" id="rMsg"></p>`;
const ed=$('#rEd');ed&&ed.addEventListener('click',()=>abreEd(k.code));
$('#rX').addEventListener('click',()=>{if(retExato){forcaNovo=true;$('#cOk').textContent='Ok, pode cadastrar como paciente novo.'}retC='';mostraRet()});
const ok=$('#rOk');ok&&ok.addEventListener('click',async()=>{ok.disabled=true;const tipo=$('#rTipo').value,ex={};
if(retExato&&$('#cEsc').value.trim()){Object.assign(ex,{escola:$('#cEsc').value.trim(),serie:$('#cSerie').value,turma:$('#cTurma').value.trim()});if($('#cTcle').checked)ex.tcle=true}
try{const v=await novaVisita(k,tipo,ex);$('#cOk').textContent=`${k.code}: visita ${v} registrada como ${TIPO[tipo]}. Já aparece no celular para as fotos.`;retC='';mostraRet();['#cNome','#cSob','#cNasc','#cTurma'].forEach(s=>$(s).value='');$('#cTcle').checked=false;$('#cAviso').textContent=''}
catch(e){ok.disabled=false;$('#rMsg').textContent='Não salvou: '+erroTxt(e)}})}
/* corrigir o cadastro: só o administrador (firestore.rules também recusa os outros) */
const ehAdmin=()=>!!EU&&EU.perfil=='admin';
let edC='';
function fechaEd(){edC='';$('#fEd').classList.add('hide');$('#fEd').reset();$('#dMsg').textContent=''}
function abreEd(c){const k=kid(c),n=CH[c]||{};if(!k||!ehAdmin())return;edC=c;$('#dCod').textContent=c;$('#dNome').value=n.nome||'';$('#dSob').value=n.sob||'';$('#dNasc').value=k.nasc||'';$('#dSexo').value=k.sexo||'';
$('#dSerie').innerHTML='<option value="">Não informada</option>'+$('#cSerie').innerHTML;$('#dSerie').value=k.serie||'';if(k.serie&&$('#dSerie').value!=k.serie){$('#dSerie').add(new Option(k.serie));$('#dSerie').value=k.serie}
$('#dTurma').value=k.turma||'';$('#dEsc').value=k.escola||'';$('#dMsg').textContent=assinada(k)?'O laudo desta visita já está assinado. O texto dele não muda, mas a próxima impressão sai com os dados corrigidos.':'';$('#fEd').classList.remove('hide');$('#fEd').scrollIntoView({behavior:'smooth',block:'center'});$('#dNome').focus({preventScroll:true})}
$('#dX').addEventListener('click',fechaEd);
$('#fEd').addEventListener('submit',async e=>{e.preventDefault();const c=edC,k=kid(c),b=$('#dOk'),v=s=>$(s).value.trim(),ms=t=>$('#dMsg').textContent=t;if(!k||!ehAdmin())return;
const pes={nome:v('#dNome'),sob:v('#dSob')},dad={nasc:$('#dNasc').value,sexo:$('#dSexo').value,serie:$('#dSerie').value,turma:v('#dTurma'),escola:v('#dEsc')},a=dad.nasc?idade(dad.nasc):0;
if((CH[c]||pes.nome||pes.sob)&&!(pes.nome&&pes.sob)){ms('Preencha nome e sobrenome.');return}
if(k.nasc&&!dad.nasc){ms('Preencha a data de nascimento.');return}if(a<0||a>110){ms('Confira a data de nascimento.');return}if(k.escola&&!dad.escola){ms('Preencha a escola.');return}
b.disabled=true;ms('Salvando…');
try{if(!navigator.onLine)throw new Error('offline');
const campos=await runTransaction(db,async t=>{const rk=doc(db,'criancas',c),rc=doc(db,'chave',c),at=(await t.get(rk)).data(),ch=await t.get(rc);if(!at)throw new Error('este cadastro não existe mais');
const rv=refVisita(at),vs=await t.get(rv),nm=ch.exists()?ch.data():{},m=Object.keys(dad).filter(x=>(at[x]||'')!=dad[x]),mn=Object.keys(pes).filter(x=>(nm[x]||'')!=pes[x]);if(!m.length&&!mn.length)return[];
if(mn.length)t.set(rc,{...nm,code:c,...pes});
/* a ficha guarda quem corrigiu, quando e quais campos; nunca o nome, que só existe na chave */
t.update(rk,{...Object.fromEntries(m.map(x=>[x,dad[x]])),corrigido:(at.corrigido||[]).concat({quando:agora(),por:auth.currentUser.email.toLowerCase(),campos:mn.concat(m)})});
/* visita atual já guardada no histórico acompanha a correção; as anteriores ficam com a escola da época */
if(vs.exists()){const p={...at,...dad},y=dadosVisita(p,{});t.update(rv,{idade:y.idade,faixa:y.faixa,sexo:y.sexo,escola:y.escola,serie:y.serie,turma:y.turma})}
return mn.concat(m)});
if(edC!=c)return;fechaEd();const igual=pes.nome&&K.find(x=>x.code!=c&&nomeK(x)==norm(pes.nome+' '+pes.sob).replace(/\s+/g,' ')&&x.nasc==dad.nasc);
$('#cOk').textContent=(campos.length?`${c}: cadastro corrigido.`:`${c}: nada mudou.`)+(igual?` Atenção: ${igual.code} tem o mesmo nome e nascimento.`:'')+(campos.includes('nasc')&&k.laudo&&k.laudo.arc&&arcPor(idade(dad.nasc))!=k.laudo.arc?` A idade mudou: confira a dentição no laudo (seria ${ARC[arcPor(idade(dad.nasc))].n.toLowerCase()}).`:'')}
catch(x){if(edC==c)ms('Não salvou: '+(x.code=='permission-denied'?'só o administrador pode corrigir um cadastro.':erroTxt(x)))}finally{b.disabled=false}});
async function novaVisita(k,tipo,ex={}){if(!navigator.onLine)throw new Error('sem internet. Tente de novo quando o sinal voltar.');const n=k.visita||1,d=ultData(k),dd=dias(d);
await guardaVisita(k,k.laudo||{});
await updateDoc(doc(db,'criancas',k.code),{visita:n+1,fotos:{},q:{},enviado:deleteField(),laudo:deleteField(),tipoVisita:tipo,anterior:d?d.toLocaleDateString('pt-BR'):'',diasDesde:dd,aberta:agora(),...ex});return n+1}
function confereRet(){const nm=norm($('#cNome').value+' '+$('#cSob').value).replace(/\s+/g,' ').trim(),nasc=$('#cNasc').value;
if(!$('#cNome').value.trim()||!$('#cSob').value.trim()){if(retExato){retC='';mostraRet()}$('#cAviso').textContent='';return}
const mesmo=K.filter(k=>nomeK(k)==nm),ex=nasc&&mesmo.find(k=>k.nasc==nasc);
if(ex&&!forcaNovo){retC=ex.code;retExato=true;mostraRet()}else if(retExato){retC='';retExato=false;mostraRet()}
const outros=mesmo.filter(k=>k!==ex);$('#cAviso').textContent=!ex&&outros.length?`Atenção: já existe ${outros.map(k=>k.code+' (nascimento '+(k.nasc||'?').split('-').reverse().join('/')+')').join(', ')} com este nome. Se for a mesma pessoa, toque na linha dele na lista ao lado.`:''}
['#cNome','#cSob','#cNasc'].forEach(s=>$(s).addEventListener('input',()=>{forcaNovo=false;confereRet()}));
$('#cNasc').addEventListener('change',()=>{const v=$('#cNasc').value;if(!v)return;const a=idade(v);$('#cAviso').textContent=(a<0||a>110)?'Confira a data de nascimento.':''});
$('#fCad').addEventListener('submit',async e=>{e.preventDefault();if(!ready){$('#cOk').textContent='Aguarde carregar a nuvem.';return}
if(retExato&&retC&&!forcaNovo){$('#cOk').textContent=`Este paciente já está cadastrado como ${retC}. Use "Registrar visita" no quadro acima.`;return}
const btn=e.target.querySelector('button');btn.disabled=true;
let n=Math.max(160,...K.map(k=>+k.code.slice(3)||0))+1,code='';
const pes={nome:$('#cNome').value.trim(),sob:$('#cSob').value.trim()},dad={nasc:$('#cNasc').value,sexo:$('#cSexo').value,serie:$('#cSerie').value,turma:$('#cTurma').value.trim(),escola:$('#cEsc').value.trim(),tcle:$('#cTcle').checked,fotos:{},q:{},criado:agora(),por:auth.currentUser.email};
try{if(!navigator.onLine)throw new Error('offline');
/* reserva o código e grava nome e ficha de uma vez: dois PCs nunca ficam com o mesmo código */
await runTransaction(db,async t=>{let c=n;for(;;c++){code='CP-'+String(c).padStart(3,'0');if(!(await t.get(doc(db,'criancas',code))).exists()&&!(await t.get(doc(db,'chave',code))).exists())break}
t.set(doc(db,'chave',code),{code,...pes});t.set(doc(db,'criancas',code),{code,...dad})});
forcaNovo=false;$('#cOk').textContent=`Cadastrado: ${code}. Já aparece no celular.`;['#cNome','#cSob','#cNasc','#cTurma'].forEach(s=>$(s).value='');$('#cTcle').checked=false;$('#cAviso').textContent=''}
catch(err){$('#cOk').textContent='Não salvou: '+erroTxt(err)}btn.disabled=false});
$('#busca').addEventListener('input',rCad);

/* captura */
let curC='',thumbs={};
function rCapLista(){const b=norm($('#capBusca').value.trim()),sel=!!kid(curC);
['#capBusca','#capLista','[for=capBusca]'].forEach(s=>$(s).classList.toggle('hide',sel));$('#capTroca').classList.toggle('hide',!sel);
if(!sel){$('#capLista').innerHTML=K.filter(k=>!b||norm(nome(k)+' '+k.escola+' '+k.code+' '+k.serie).includes(b)).slice().reverse().map(k=>`<button type="button" data-c="${esc(k.code)}"><b>${esc(nome(k))}</b><span class="msg">${esc(k.serie)} ${esc(k.turma)} · ${esc(k.escola)} · ${esc(ida(k))} · ${esc(k.code)}${(k.visita||1)>1?' · '+esc(visTxt(k)):''}${PEND.has(k.code)?' · esperando internet':''}${k.enviado?' · já enviado':nFotos(k)?' · '+nFotos(k)+'/5 fotos':''}</span></button>`).join('')||`<p class="msg">${ready?'Nenhuma criança encontrada. Confira o cadastro no PC.':'Carregando da nuvem…'}</p>`;
document.querySelectorAll('#capLista button').forEach(x=>x.addEventListener('click',()=>{curC=x.dataset.c;abreCap()}))}
else desenhaShots()}
function abreCap(){const cur=kid(curC);rCapLista();$('#capBox').classList.toggle('hide',!cur);if(!cur)return;
$('#capQuem').innerHTML=`<span class="code">${esc(cur.code)}</span> · ${esc(nome(cur))}, ${esc(ida(cur))}, ${esc(cur.serie)}${(cur.visita||1)>1?` · <b>${esc(visTxt(cur))}</b>`:''} <span class="msg">(confirme com a criança)</span>`;desenhaShots()}
/* a chave leva a visita e a hora da foto: foto refeita ou de outra visita nunca aparece no lugar da atual */
const thKey=(c,k)=>{const cr=kid(c)||{};return[c,'V'+(cr.visita||1),k,((cr.fotos||{})[k]||{}).quando||''].join('_')};
async function thumb(c,k){const key=thKey(c,k);if(thumbs[key])return thumbs[key];const vn=(kid(c)||{}).visita||1;let s=await getDoc(doc(db,'banco',`${c}_V${vn}_${k}`));if(!s.exists()&&vn==1)s=await getDoc(doc(db,'fotos',c+'_'+k));if(!s.exists())return'';return thumbs[key]=s.data().img}
/* põe a foto no quadro onde foi pedida; se a tela mudou de criança no meio do caminho, descarta */
function poeFoto(p,c,f,zoomOn){if(!p)return;thumb(c,f.k).then(u=>{if(!p.isConnected)return;if(!u){p.textContent='foto não encontrada';return}const im=new Image();im.src=u;im.alt=f.t;if(zoomOn){im.dataset.z='';zoom(im);p.replaceWith(im)}else p.replaceChildren(im)}).catch(()=>{if(p.isConnected)p.innerHTML='<span class="warn">Não carregou. Confira a internet.</span>'})}
const temFoto=(k,f)=>!!(k&&k.fotos&&k.fotos[f.k]);
const assinada=k=>!!(k.laudo&&k.laudo.assinado);
function desenhaShots(){const cur=kid(curC);if(!cur)return;const fim=assinada(cur);$('#tcle').checked=!!cur.tcle;
const falta=FOTOS.findIndex(f=>!temFoto(cur,f));
$('#shots').innerHTML=FOTOS.map((f,i)=>{const o=cur.fotos&&cur.fotos[f.k],q=cur.q&&cur.q[f.k];return`<div class="shot${i==falta&&!fim?' agora':''}"><b>${i+1}. ${f.t}</b><div class="ph" id="ph-${f.k}">${o?'<span class="msg">carregando…</span>':boca(f)}</div>${q?`<span class="q" style="color:${q.ok?'var(--ok)':'var(--ac)'}">${esc(q.txt)}</span>`:''}${o?`<span class="msg">${esc(o.quando||'')}</span>`:''}${fim?'':o?`<button type="button" class="s" data-i="${i}">Refazer</button>`:`<span class="msg">${i==falta?'Esta é a próxima':'Falta'}</span>`}</div>`}).join('');
document.querySelectorAll('#shots button').forEach(b=>b.addEventListener('click',()=>abreCam(+b.dataset.i)));
FOTOS.forEach(f=>{if(cur.fotos&&cur.fotos[f.k])poeFoto($('#ph-'+f.k),cur.code,f)});$('#btnCam').classList.toggle('hide',fim||falta<0);$('#btnCam').textContent=nFotos(cur)?`Continuar: foto ${falta+1} de 5`:'Abrir câmera e fotografar';
const n=nFotos(cur),ruins=FOTOS.filter(f=>cur.q&&cur.q[f.k]&&!cur.q[f.k].ok).length;
$('#capStatus').textContent=`${n} de 5 fotos `+(PEND.has(cur.code)?'guardadas neste aparelho, esperando internet para subir.':'na nuvem.')+(ruins?` ${ruins} com aviso de qualidade: o ideal é refazer.`:'')+(cur.tcle?'':' Falta marcar o termo de consentimento.')+(n==5&&cur.tcle&&!cur.enviado?' Confira e toque em "Concluir e enviar para laudo".':'')+(cur.enviado?` Enviado para laudo em ${cur.enviado}.`:'')+(fim?' Laudo já assinado: para novas fotos, registre uma nova visita.':'');
$('#btnEnviar').disabled=!(n==5&&cur.tcle)||!!cur.enviado;$('#btnEnviar').classList.toggle('hide',!!cur.enviado);$('#capProxP').classList.toggle('hide',!cur.enviado)}
$('#capBusca').addEventListener('input',rCapLista);
$('#btnTroca').addEventListener('click',()=>{curC='';$('#capBusca').value='';abreCap();$('#capBusca').focus()});
$('#capProx').addEventListener('click',()=>{$('#capBusca').value='';irFotos('');scrollTo(0,0)});
$('#tcle').addEventListener('change',()=>put(curC,{tcle:$('#tcle').checked}));
$('#btnEnviar').addEventListener('click',()=>{$('#btnEnviar').disabled=true;put(curC,{enviado:agora()})});
$('#btnCam').addEventListener('click',()=>{const cur=kid(curC);if(!cur)return;abreCam(Math.max(0,FOTOS.findIndex(f=>!(cur.fotos&&cur.fotos[f.k]))))});

/* câmera ao vivo: a ordem é sempre a mesma e o app passa sozinho para a próxima foto que falta */
let stream=null,gi=0,shot=null,luz=false,autoT=0,introT=0,salvando=false;
const camAberta=()=>!$('#cam').classList.contains('hide');
/* próxima foto que falta depois da posição i; no fim, volta para as que ficaram para trás. -1 = nenhuma */
function proxima(i,tem){for(let n=1;n<=FOTOS.length;n++){const j=(i+n)%FOTOS.length;if(!tem(FOTOS[j]))return j}return-1}
const erroCam=e=>({NotAllowedError:'A câmera está bloqueada para este app. Libere em Configurações do celular, Aplicativos, Chrome, Permissões, Câmera, e abra de novo.',NotReadableError:'A câmera está em uso por outro aplicativo. Feche o outro aplicativo e tente de novo.',NotFoundError:'Este aparelho não tem câmera disponível.'}[e&&e.name]||'Não consegui abrir a câmera. Feche e tente de novo.');
function avisoCam(t,cor){$('#camQ').style.color=cor||'#fff';$('#camQ').textContent=t}
/* um pedido por vez: toques repetidos enquanto a câmera abre não podem deixar uma segunda câmera ligada */
let ligando=null;
function ligaCam(){return ligando||(ligando=pedeCam().finally(()=>{ligando=null}))}
async function pedeCam(){if(stream&&stream.getVideoTracks().some(t=>t.readyState=='live'))return true;
if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;luz=false;
let s;try{s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})}
catch(e){fimIntro();avisoCam(erroCam(e),'#ffb3a3');return false}
if(!camAberta()){s.getTracks().forEach(t=>t.stop());return false}
stream=s;$('#vid').srcObject=s;const tr=s.getVideoTracks()[0],cap=tr.getCapabilities?tr.getCapabilities():{};$('#camLuz').classList.toggle('hide',!cap.torch);if(!shot)avisoCam('');return true}
async function abreCam(i){const cur=kid(curC);if(!cur||assinada(cur))return;if(!cur.tcle){$('#capStatus').textContent='Marque primeiro o termo de consentimento.';return}gi=i;$('#cam').classList.remove('hide');document.body.style.overflow='hidden';
/* o botão Voltar do celular fecha a câmera em vez de sair do app */
if(!(history.state&&history.state.cam))history.pushState({cam:1},'');
camStep();await ligaCam()}
addEventListener('popstate',()=>{if(camAberta()&&!(history.state&&history.state.cam))fechaCam()});
/* celular bloqueou a tela ou trocou de app: a câmera pode morrer e precisa ser ligada de novo */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&camAberta())ligaCam().then(ok=>{if(ok)$('#vid').play().catch(()=>{})})});
function camStep(){const cur=kid(curC),f=FOTOS[gi];if(!cur)return fechaCam();clearTimeout(autoT);shot=null;$('#prev').classList.add('hide');$('#barLive').classList.remove('hide');$('#barPrev').classList.add('hide');
$('#camN').textContent=`${cur.code} · Foto ${gi+1} de 5`;$('#camT').textContent=f.t;$('#camP').textContent=f.p;$('#guia').innerHTML=GUIA[f.s];avisoCam('');
$('#camPts').innerHTML=FOTOS.map((g,j)=>`<li class="${j==gi?'agora':temFoto(cur,g)?'feita':''}"></li>`).join('');$('#camMini').innerHTML=boca(f);
$('#vid').play().catch(()=>{});camIntro(true)}
/* cartão com o desenho da posição: some sozinho e volta ao tocar no desenho pequeno */
function camIntro(auto){const f=FOTOS[gi];clearTimeout(introT);$('#ciN').textContent=`Foto ${gi+1} de 5`;$('#ciT').textContent=f.t;$('#ciP').textContent=f.p;$('#ciOnde').innerHTML=onde(f);$('#ciBoca').innerHTML=boca(f);$('#camIntro').classList.remove('hide');if(auto)introT=setTimeout(fimIntro,4000)}
function fimIntro(){clearTimeout(introT);$('#camIntro').classList.add('hide')}
$('#camIntro').addEventListener('click',fimIntro);
$('#camMini').addEventListener('click',()=>{if(!shot)camIntro(false)});
function fechaCam(){clearTimeout(autoT);fimIntro();shot=null;$('#cam').classList.add('hide');document.body.style.overflow='';if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;luz=false}if(history.state&&history.state.cam)history.back();desenhaShots()}
$('#camFecha').addEventListener('click',fechaCam);
$('#camLuz').addEventListener('click',async()=>{try{luz=!luz;await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch:luz}]})}catch(e){}});
$('#camShot').addEventListener('click',()=>{const v=$('#vid'),cur=kid(curC);if(!cur)return;
/* com o desenho na frente, o primeiro toque só mostra a câmera: ninguém fotografa sem ver */
if(!$('#camIntro').classList.contains('hide')){fimIntro();return}
if(!stream||!v.videoWidth){avisoCam('Abrindo a câmera…');ligaCam();return}
const W=1600,sc=Math.min(1,W/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*sc);c.height=Math.round(v.videoHeight*sc);const x=c.getContext('2d');x.drawImage(v,0,0,c.width,c.height);
const q=qualidade(c),quando=agora();
const fs=Math.round(c.width/45);x.font=`600 ${fs}px sans-serif`;const txt=`${cur.code} · ${quando}`;const tw=x.measureText(txt).width;x.fillStyle='#0009';x.fillRect(c.width-tw-fs*1.2,c.height-fs*1.9,tw+fs*1.2,fs*1.9);x.fillStyle='#fff';x.fillText(txt,c.width-tw-fs*.6,c.height-fs*.6);
let url='';for(const nq of[.8,.6,.45,.3]){url=c.toDataURL('image/jpeg',nq);if(url.length<=900000)break}
shot={url,q,quando};$('#prev').src=url;$('#prev').classList.remove('hide');$('#barLive').classList.add('hide');$('#barPrev').classList.remove('hide');
const p=proxima(gi,g=>g.k==FOTOS[gi].k||temFoto(cur,g)),seg=p<0?'Terminando':'Próxima: '+FOTOS[p].t;$('#camUsa').textContent=p<0?'Usar e terminar':'Usar e ir para a próxima';
/* boa: segue logo. Talvez tremida: dá tempo de refazer e segue com o aviso gravado. Escura ou estourada: espera a escolha */
avisoCam(q.ok?`${q.txt} ${seg}…`:q.segue?`${q.txt} Se ficou boa, espere. ${seg}…`:q.txt,q.ok?'#7fd18b':'#ffb3a3');
const espera=q.ok?1300:q.segue?5000:0,sh=shot;clearTimeout(autoT);if(espera)autoT=setTimeout(()=>{if(shot===sh)usaFoto()},espera)});
$('#camRefaz').addEventListener('click',()=>{camStep();fimIntro()});
$('#camUsa').addEventListener('click',usaFoto);
async function usaFoto(){if(!shot||salvando)return;clearTimeout(autoT);const c=curC,f=FOTOS[gi],cur=kid(c),sh=shot;if(!cur)return fechaCam();salvando=true;$('#camUsa').disabled=$('#camRefaz').disabled=true;avisoCam('Salvando a foto…');
try{const vn=cur.visita||1,b=writeBatch(db);
/* foto e marcação vão juntas. Sem sinal, ficam guardadas no aparelho e sobem sozinhas depois */
b.set(doc(db,'banco',`${c}_V${vn}_${f.k}`),{code:c,visita:vn,k:f.k,img:sh.url,quando:sh.quando,idade:idade(cur.nasc),sexo:cur.sexo||'',por:auth.currentUser.email,aparelho:navigator.userAgent.slice(0,160)});
b.update(doc(db,'criancas',c),{['fotos.'+f.k]:{quando:sh.quando},['q.'+f.k]:{ok:sh.q.ok,txt:sh.q.txt}});
let falha=null;const env=b.commit().catch(e=>{falha=e;flash(`A foto "${f.t}" de ${c} não foi aceita pela nuvem: ${e.message}. Tire de novo.`)});
await Promise.race([env,new Promise(r=>setTimeout(r,1200))]);if(falha)throw falha;
if(!camAberta()||curC!=c)return;
const prox=proxima(gi,g=>g.k==f.k||temFoto(cur,g)||temFoto(kid(c),g));if(prox>=0){gi=prox;camStep()}else{fechaCam();/* depois que o navegador volta à posição antiga da página */setTimeout(()=>$('#btnEnviar').scrollIntoView({block:'center'}),350)}}
catch(e){avisoCam('Não salvou: '+erroTxt(e)+' Toque em "Usar" para tentar de novo.','#ffb3a3')}
finally{salvando=false;$('#camUsa').disabled=$('#camRefaz').disabled=false}}
function qualidade(src){const w=320,h=Math.max(1,Math.round(src.height*w/src.width)),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(src,0,0,w,h);const d=x.getImageData(0,0,w,h).data;
const g=new Float32Array(w*h);let m=0;for(let i=0;i<w*h;i++){g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];m+=g[i]}m/=w*h;
let s=0,s2=0,n=0;for(let y=1;y<h-1;y++)for(let X=1;X<w-1;X++){const i=y*w+X,l=4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w];s+=l;s2+=l*l;n++}const v=s2/n-(s/n)**2;
if(m<55)return{ok:false,txt:'Foto escura: ligue a luz e repita.'};if(m>235)return{ok:false,txt:'Foto estourada de luz: repita.'};if(v<40)return{ok:false,segue:true,txt:'A foto pode estar tremida.'};return{ok:true,txt:'Qualidade boa.'}}

/* laudo */
let lcC='',L=null,tmr=null,lastLocal=0;
function rLaudo(fromSnap){const Ls=K.filter(k=>k.enviado);$('#tLaudo').innerHTML=Ls.map(k=>{const[s,c]=sit(k);return`<tr class="pick" data-c="${esc(k.code)}" tabindex="0"><td class="code">${esc(k.code)}</td><td>${esc(ida(k))}</td><td>${nFotos(k)}/5</td><td><span class="tag ${c}">${s}</span></td></tr>`}).join('')||'<tr><td colspan="4" class="msg">Nenhuma criança com fotos enviadas ainda.</td></tr>';
document.querySelectorAll('#tLaudo tr.pick').forEach(r=>{const go=()=>abreLaudo(r.dataset.c);r.addEventListener('click',go);r.addEventListener('keydown',e=>{if(e.key=='Enter')go()})});
const ae=document.activeElement;const sv=(kid(lcC)||{}).laudo||{},em=x=>(x&&x.resp&&x.resp.email)||'';
/* outro dentista assumiu, assinaram ou chegou o rascunho: a tela aberta tem de acompanhar */
const mudou=!!L&&(em(sv)!=em(L)||!!sv.assinado!=!!L.assinado||!!sv.ia!=!!L.ia)&&!tmr;if(mudou){L=null;abreLaudo(lcC);return}
if(lcC&&!(fromSnap&&(Date.now()-lastLocal<4000||($('#lAss')&&$('#lAss').dataset.ok)||($('#lBox').contains(ae)&&/INPUT|TEXTAREA/.test(ae.tagName))))){const m=$('#lMsg')&&$('#lMsg').textContent;abreLaudo(lcC,true);if(m&&$('#lMsg'))$('#lMsg').textContent=m}}
let pendL=null;
function gravaL(){clearTimeout(tmr);tmr=null;const g=pendL;pendL=null;if(g)put(g.c,{laudo:g.v})}
function salvaL(now){lastLocal=Date.now();if(pendL&&pendL.c!=lcC)gravaL();clearTimeout(tmr);pendL={c:lcC,v:JSON.parse(JSON.stringify(L))};tmr=setTimeout(gravaL,now?0:700);$('#ficha').textContent=ficha()}
const dhBr=s=>{const m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),? (\d{1,2}):(\d{2})/);return m?+new Date(+m[3],m[2]-1,+m[1],+m[4],+m[5]):0};
const refeitas=(k,l)=>{const t=dhBr(l.ia&&l.ia.quando);return t?FOTOS.filter(f=>dhBr(((k.fotos||{})[f.k]||{}).quando)>t).map(f=>f.t):[]};
/* por que os campos do laudo estão travados e como liberar */
function trava(l,me){if(l.assinado)return['Laudo assinado.',l.assinadoPor&&l.assinadoPor!=me&&EU.perfil!='admin'?'Os campos estão travados. Só quem assinou, ou o administrador, pode reabrir para corrigir.':'Os campos estão travados. Para mudar algo, toque em "Reabrir para corrigir", no fim desta tela. Depois é preciso assinar de novo.'];
if(!l.ia)return['Falta o rascunho da IA.','Os campos abrem para edição depois que o rascunho chegar e um dentista pegar o caso.'];
if(!l.resp)return['Para editar, pegue este caso.','Observações, direcionamento, conclusão, cuidados em casa, odontograma e risco abrem para o dentista conferir e corrigir antes de assinar.',1];
if(l.resp.email!=me)return[`Este caso está com ${l.resp.nome}.`,'Só essa pessoa edita agora. Se for você quem vai laudar, toque em "Assumir o caso", no fim desta tela.'];return null}
function abreLaudo(code,keep,local){if(pendL&&pendL.c!=code)gravaL();const k=kid(code);if(!k)return;if(!(local&&L&&lcC===code))L=JSON.parse(JSON.stringify(k.laudo||(keep&&lcC===code&&L)||{dentes:{},risco:'',orto:'',img:'boa',obs:'',dir:'',dent:'',cro:''}));lcC=code;L.dentes=L.dentes||{};const me=auth.currentUser.email.toLowerCase(),meu=L.resp&&L.resp.email==me,ro=!!L.assinado||!meu||!L.ia,ehDent=!!EU.cro,tv=trava(L,me);L.arc=L.arc||arcPor(idN(k));const A=ARC[L.arc];
const tooth=t=>{const e=EST[L.dentes[t]||0];return`<button type="button" data-t="${t}" ${ro?'disabled':''} style="${e.c?`background:${e.c};color:#fff;border-color:${e.c}`:''}" title="${t}: ${e.n}">${t}</button>`};
const avisoT=()=>tv?`<p class="pn trava"><b>${esc(tv[0])}</b> ${esc(tv[1])}${tv[2]?'<br><button type="button" class="lPegaJa">Pegar este caso</button>':''}</p>`:'';
const seg=(id,ops,val)=>`<div class="seg" id="${id}">${ops.map(o=>`<button type="button" data-v="${o[0]}" aria-pressed="${val==o[0]}" ${ro?'disabled':''}>${o[1]}</button>`).join('')}</div>`;
$('#lBox').innerHTML=`<h2><span class="code">${esc(k.code)}</span> · ${esc(k.sexo)}, ${esc(ida(k))}</h2><p class="msg">${esc(visTxt(k))}${k.anterior?' · visita anterior em '+esc(k.anterior):''}</p>
<div class="big">${FOTOS.map(f=>k.fotos&&k.fotos[f.k]?`<figure style="margin:0"><div id="lf-${f.k}" class="msg">carregando…</div><figcaption class="msg">${f.t}${k.q&&k.q[f.k]&&!k.q[f.k].ok?' · <span class="warn">aviso</span>':''}<br>${esc(k.fotos[f.k].quando||'')}</figcaption></figure>`:'').join('')}</div>
<div class="ia"><b>Rascunho da IA (Claude)</b>
${L.ia?`<p class="msg">Rascunho gerado em ${esc(L.ia.quando)}.${L.ia.nota?' Nota da IA: '+esc(L.ia.nota):''} Confira tudo antes de assinar.</p>${refeitas(k,L).length?`<p class="warn">Foto refeita depois deste rascunho: ${refeitas(k,L).map(esc).join(', ')}. O rascunho não viu a foto nova; confira com atenção.</p>`:''}`:'<p class="msg">Ainda sem rascunho. Peça ao Claude "gerar laudos pendentes". A IA recebe só as fotos, a idade e o sexo.</p>'}</div>
${avisoT()}<h3>Odontograma</h3>${ro?'':'<p class="msg">Toque no dente para mudar o achado.</p>'}
${seg('sArc',Object.entries(ARC).map(([k,v])=>[k,v.n]),L.arc)}<div class="odo" id="odo" style="grid-template-columns:repeat(${A.sup.length},minmax(0,1fr))"><span class="sep">Superior</span>${A.sup.map(tooth).join('')}<span class="sep">Inferior</span>${A.inf.map(tooth).join('')}</div>
${(()=>{const f=Object.keys(L.dentes).filter(t=>!A.sup.includes(t)&&!A.inf.includes(t)).sort();return f.length?`<p class="msg">Marcados fora desta dentição (toque para mudar ou apagar): <span class="odo" id="odoX" style="display:inline-flex;gap:4px;flex-wrap:wrap">${f.map(tooth).join('')}</span></p>`:''})()}<div class="leg">${EST.slice(1).map(e=>`<span><i style="background:${e.c}"></i>${e.n}</span>`).join('')}</div>
<h3>Qualidade das imagens</h3>${seg('sImg',[['boa','Boa'],['regular','Regular'],['refazer','Refazer fotos']],L.img)}
<h3>Risco</h3>${seg('sRisco',[['baixo','Baixo'],['moderado','Moderado'],['alto','Alto']],L.risco)}<p class="msg">No topo do laudo sai: <b>${NIVEL[nivel(L.risco,L.orto,L.img)]||(L.img=='refazer'?'refazer as fotos':'a definir')}</b>. Prevenção: nada aparente. Atenção: algo para examinar. Alerta: precisa de dentista com prioridade.</p>
<h3>Ortodontia</h3>${seg('sOrto',[['sem','Sem necessidade'],['moderada','Necessidade moderada'],['alta','Necessidade alta']],L.orto)}
${(k.visita||1)>1?(()=>{const n=k.visita-1,p=prevDe(k);if(!p){carregaPrev(k.code,n);return`<h3>Comparação com a visita ${n}</h3><p class="msg">${p===null?'A visita anterior não foi encontrada no banco.':'Carregando a visita anterior…'}</p><h3>Evolução do quadro</h3>${seg('sEvol',Object.entries(EVOL),L.evol)}`}
const pl=p.laudo||{},d=difs(pl.dentes,L.dentes);return`<h3>Comparação com a visita ${n}</h3><div class="pn"><p class="msg">Visita ${n}${p.enviado?' em '+esc(String(p.enviado).split(',')[0]):''}: risco <b>${RNM[pl.risco]||'sem laudo'}</b>, agora <b>${RNM[L.risco]||'a definir'}</b>.</p>${d.length?`<ul class="msg">${d.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="msg">Odontograma igual ao da visita anterior.</p>'}<p class="msg">Para ver as fotos lado a lado, abra o ${esc(k.code)} na aba 4. Banco.</p></div><h3>Evolução do quadro</h3>${seg('sEvol',Object.entries(EVOL),L.evol)}`})():''}
${avisoT()}<label for="lObs">Observações</label><textarea id="lObs" rows="4" ${ro?'disabled':''}>${esc(L.obs)}</textarea>
<label for="lDir">Direcionamento</label><textarea id="lDir" rows="3" ${ro?'disabled':''}>${esc(L.dir)}</textarea>
<label for="lConc">Conclusão</label><p class="msg">Sai no topo do laudo, em palavras que o gestor e a família entendam.${(k.visita||1)>1?' Diga se melhorou, piorou ou ficou igual desde a visita anterior.':''}</p><textarea id="lConc" rows="3" ${ro?'disabled':''}>${esc(L.conc)}</textarea>
<label for="lCont">Cuidados em casa</label><p class="msg">O que o paciente deve continuar fazendo. Separe os itens com ponto e vírgula.</p><textarea id="lCont" rows="3" ${ro?'disabled':''}>${esc(L.cont)}</textarea>
<div class="row"><div><label for="lDent">Cirurgião-dentista</label><input id="lDent" value="${esc(L.dent)}" disabled></div><div><label for="lCro">CRO</label><input id="lCro" value="${esc(L.cro)}" disabled></div></div>
${!L.assinado&&!L.resp&&!L.ia?'<p class="msg">O caso abre para revisão quando o rascunho da IA estiver pronto.</p>':''}
${!L.assinado&&!L.resp&&L.ia?`<p class="pn" style="margin:12px 0"><b>Ninguém está com este caso.</b> Pegue o caso para revisar e assinar. Assim outro dentista não lauda o mesmo paciente.<br><button type="button" id="lPega">Pegar este caso</button></p>`:''}
${!L.assinado&&L.resp&&!meu?`<p class="pn warn" style="margin:12px 0">Em revisão por <b>${esc(L.resp.nome)}</b> desde ${esc(L.resp.quando)}. <button type="button" class="s" id="lPega">Assumir o caso</button></p>`:''}
<p id="lMsg" class="warn"></p>
${L.assinado?`<p><span class="tag t2">Assinado em ${esc(L.assinado)}</span></p><button type="button" class="s" id="lReabrir">Reabrir para corrigir</button> <button type="button" class="s" id="lNova">Nova visita (próximo ciclo)</button>`:meu?(ehDent?`<button type="button" id="lAss">Assinar como ${esc(EU.nome)} · ${esc(croTxt(EU))}</button> <button type="button" class="s" id="lSolta">Devolver para a fila</button>`:`<p class="warn">Seu cadastro não tem CRO, então você não pode assinar. Peça ao administrador para completar na aba Equipe.</p><button type="button" class="s" id="lSolta">Devolver para a fila</button>`):''}
${(L.hist||[]).length?`<h3>Histórico</h3><ul class="msg">${L.hist.map(x=>`<li>${esc(x.quando)}: ${esc(x.a)} por ${esc(x.por)}</li>`).join('')}</ul>`:''}
<h3>Ficha (só com o código)</h3><div class="ficha" id="ficha"></div><p><button type="button" id="lPrint">Imprimir / salvar PDF</button> <button type="button" class="s" id="lCopy">Copiar ficha</button> <span class="msg" id="cpMsg"></span></p><p class="msg"><label style="display:flex;align-items:center;gap:8px;font-weight:400"><input type="checkbox" id="lVira" checked style="width:20px;height:20px;margin:0;flex:none"> Virar na impressão as fotos tiradas com o celular em pé</label></p>`;
$('#ficha').textContent=ficha();
FOTOS.forEach(f=>{if(k.fotos&&k.fotos[f.k])poeFoto($('#lf-'+f.k),k.code,f,true)});
const redraw=()=>abreLaudo(lcC,true,true);
document.querySelectorAll('#odo button,#odoX button').forEach(b=>b.addEventListener('click',()=>{const t=b.dataset.t;L.dentes[t]=((L.dentes[t]||0)+1)%EST.length;if(!L.dentes[t])delete L.dentes[t];salvaL(1);redraw()}));
[['#sImg','img'],['#sRisco','risco'],['#sOrto','orto'],['#sArc','arc'],['#sEvol','evol']].forEach(([s,f])=>document.querySelectorAll(s+' button').forEach(b=>b.addEventListener('click',()=>{L[f]=b.dataset.v;if(f=='risco'&&(!L.dir||Object.values(DIR).includes(L.dir)))L.dir=DIR[L.risco];salvaL(1);redraw()})));
[['#lObs','obs'],['#lDir','dir'],['#lConc','conc'],['#lCont','cont']].forEach(([s,f])=>{const el=$(s);el&&el.addEventListener('input',()=>{L[f]=el.value;salvaL()})});
const hist=t=>{L.hist=(L.hist||[]).concat({a:t,por:euNome(),email:me,quando:agora()})};
document.querySelectorAll('.lPegaJa').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.lPegaJa').forEach(x=>x.disabled=true);$('#lPega').click()}));
const pg=$('#lPega');pg&&pg.addEventListener('click',async()=>{pg.disabled=true;const antes=(L.resp&&L.resp.email)||'';
/* confere na nuvem antes de pegar: dois dentistas nunca ficam com o mesmo caso */
try{if(!navigator.onLine)throw new Error('offline');const novo=await runTransaction(db,async t=>{const rf=doc(db,'criancas',code),l=(await t.get(rf)).data().laudo||{};if(l.assinado)throw new Error('o laudo já foi assinado');if(((l.resp&&l.resp.email)||'')!=antes)throw new Error(l.resp?l.resp.nome+' acabou de pegar este caso':'o caso voltou para a fila, abra de novo');
l.resp={email:me,nome:euNome(),quando:agora()};if(ehDent){l.dent=EU.nome;l.cro=croTxt(EU)}l.hist=(l.hist||[]).concat({a:antes?'assumiu o caso':'pegou o caso',por:euNome(),email:me,quando:agora()});t.update(rf,{laudo:l});return l});
if(lcC==code){L=novo;abreLaudo(code,true,true)}}
catch(e){if(lcC==code&&$('#lMsg')){$('#lMsg').textContent='Não foi possível pegar: '+erroTxt(e);pg.disabled=false;document.querySelectorAll('.lPegaJa').forEach(x=>x.disabled=false);$('#lMsg').scrollIntoView({block:'center'})}}});
const so=$('#lSolta');so&&so.addEventListener('click',()=>{delete L.resp;L.dent=L.cro='';hist('devolveu para a fila');salvaL(1);redraw()});
const a=$('#lAss');a&&a.addEventListener('click',async()=>{L.dent=EU.nome;L.cro=croTxt(EU);const f=[];if(!L.ia){$('#lMsg').textContent='Aguarde o rascunho da IA antes de assinar. Todo laudo passa pela IA e depois pela dentista.';return}if(!L.risco)f.push('risco');if(!L.orto)f.push('ortodontia');if((k.visita||1)>1&&!L.evol)f.push('evolução do quadro (melhora, estável ou piora)');if(!(L.dir||'').trim())f.push('direcionamento');if(!(L.conc||'').trim())f.push('conclusão');if(!(L.cont||'').trim())f.push('cuidados em casa');if(!(L.dent||'').trim())f.push('nome do dentista');if(!/\d{3,}/.test(L.cro||''))f.push('número do CRO');
if(f.length){$('#lMsg').textContent='Falta preencher: '+f.join(', ')+'.';return}
/* dois toques: o primeiro mostra em nome de quem e em qual conta o laudo vai ser assinado */
if(!a.dataset.ok){a.dataset.ok=Date.now();a.textContent='Confirmar assinatura';$('#lMsg').textContent=`Você está na conta ${me}. Ao confirmar, ${EU.nome} (${croTxt(EU)}) declara que conferiu as fotos e o texto deste laudo.`;return}
if(Date.now()-a.dataset.ok<800)return;
const box=$('#lBox'),dent=L.dent,cro=L.cro;box.inert=true;$('#lMsg').textContent='Assinando…';
try{if(!navigator.onLine)throw new Error('offline');if(tmr)gravaL();
/* o que foi digitado chega à nuvem antes, para nunca passar por cima da assinatura */
await Promise.race([waitForPendingWrites(db),new Promise((_,x)=>setTimeout(()=>x(new Error('a internet está lenta. Tente de novo.')),15e3))]);
const S=JSON.parse(JSON.stringify(L));S.assinado=agora();S.assinadoPor=me;S.hist=(S.hist||[]).concat({a:'assinou',por:dent,email:me,quando:S.assinado});
/* confere na nuvem: o caso ainda é meu e o meu cadastro ainda é o que aparece no botão. Laudo e visita são gravados juntos */
await runTransaction(db,async t=>{const rf=doc(db,'criancas',code),l=((await t.get(rf)).data()||{}).laudo||{},u=(await t.get(doc(db,'usuarios',me))).data()||{};
if(l.assinado)throw new Error('o laudo já foi assinado');if(!l.resp||l.resp.email!=me)throw new Error(l.resp?l.resp.nome+' assumiu este caso':'o caso voltou para a fila');
if(u.ativo===false||u.nome!=dent||croTxt(u)!=cro)throw new Error('o seu cadastro mudou. Recarregue a página e confira o nome e o CRO');
t.update(rf,{laudo:S});t.set(refVisita(k),dadosVisita(k,S))});
if(lcC==code){L=S;abreLaudo(code,true,true)}}
catch(e){if(lcC==code&&$('#lMsg'))$('#lMsg').textContent='Não assinou: '+erroTxt(e)}finally{box.inert=false}});
const nv=$('#lNova');nv&&nv.addEventListener('click',async()=>{if(nv.dataset.ok!=='1'){nv.dataset.ok='1';nv.textContent='Confirmar nova visita';$('#lMsg').textContent=`Isto guarda a visita ${k.visita||1} no banco de imagens e libera o ${k.code} para novas fotos no celular. Clique de novo para confirmar.`;return}
nv.disabled=true;try{const tp=tipoPor(dias(ultData(k)));k.laudo=L;await novaVisita(k,tp);lcC='';L=null;$('#lBox').innerHTML=`<p class="msg">Visita guardada. O ${esc(k.code)} já aparece no celular para as fotos da visita ${(k.visita||1)+1} (${TIPO[tp]}). Para trocar o tipo, use a aba Cadastro.</p>`}catch(e){nv.disabled=false;$('#lMsg').textContent='Não salvou: '+erroTxt(e)}});
const rb=$('#lReabrir');rb&&rb.addEventListener('click',()=>{if(L.assinadoPor&&L.assinadoPor!=me&&EU.perfil!='admin'){$('#lMsg').textContent='Só quem assinou, ou o administrador, pode reabrir este laudo.';return}delete L.assinado;L.resp={email:me,nome:euNome(),quando:agora()};delete L.assinadoPor;L.dent=ehDent?EU.nome:'';L.cro=ehDent?croTxt(EU):'';hist('reabriu para corrigir');salvaL(1);redraw()});
$('#lPrint').addEventListener('click',imprime);
$('#lCopy').addEventListener('click',()=>{navigator.clipboard.writeText(ficha()).then(()=>$('#cpMsg').textContent='Copiada.',()=>$('#cpMsg').textContent='Não foi possível copiar.')})}
async function imprime(){if(!L)return;const cod=lcC,k=kid(cod)||{},ms=t=>{if(lcC==cod&&$('#cpMsg'))$('#cpMsg').textContent=t};
if(!L.ia&&!L.assinado){ms('Aguardando o rascunho da IA. Sem ele a folha sairia vazia.');return}ms('Preparando a folha…');
let fotos;const virar=!$('#lVira')||$('#lVira').checked;try{fotos=(await Promise.all(FOTOS.filter(f=>k.fotos&&k.fotos[f.k]).map(async f=>{const u=await thumb(cod,f.k);return{src:u&&virar?await deita(u):u,t:f.t}}))).filter(f=>f.src);
if((k.visita||1)>1&&!prevDe(k)){const v=await getDoc(doc(db,'visitas',`${cod}_V${k.visita-1}`));PREV[`${cod}_V${k.visita-1}`]=v.exists()?v.data():null}}
catch(e){ms('Não imprimi: as fotos não carregaram. Confira a internet e tente de novo.');return}
if(lcC!=cod||!L)return;const p=prevDe(k),pl=(p&&p.laudo)||{},u=L.assinado&&EQ.find(x=>x.email==L.assinadoPor&&croTxt(x)==L.cro);/* a imagem só sai se ainda for do mesmo dentista */
let pa=$('#printArea');if(!pa){pa=document.createElement('div');pa.id='printArea';document.body.appendChild(pa)}
pa.innerHTML=montaLaudo({est:EST,arc:ARC[L.arc||arcPor(idN(k))],dentes:L.dentes,obs:L.obs,dir:L.dir,conc:L.conc,cont:L.cont,
code:k.code,sexo:k.sexo,idade:k.nasc?idade(k.nasc,dBr(k.enviado)||undefined)+' anos':k.faixa||'Não informada',visita:visTxt(k),fotosEm:String(Object.values(k.fotos||{})[0]?.quando||'').split(',')[0],
paciente:CH[k.code]?nome(k):'',nasc:k.nasc?k.nasc.split('-').reverse().join('/'):(k.faixa||''),escola:[k.escola,[k.serie,k.turma].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
riscoK:L.risco,risco:RNM[L.risco]||'a definir',orto:{sem:'Sem necessidade',moderada:'Necessidade moderada',alta:'Necessidade alta'}[L.orto]||'a definir',img:{boa:'Boa',regular:'Regular',refazer:'Refazer fotos'}[L.img]||'',ortoK:L.orto,imgK:L.img,
fotos,
comp:(k.visita||1)>1?{evol:EVOL[L.evol]||'a definir',data:k.anterior,antes:RNM[pl.risco]||'sem laudo',difs:p?difs(pl.dentes,L.dentes):null}:null,
assinado:L.assinado,assinatura:u&&u.assinatura,dent:L.dent,cro:L.cro});
const uma=await ajustaPagina(pa);ms(uma?'':'Este laudo tem texto demais para uma página e vai sair em mais de uma. Para caber, encurte as observações.');
const t0=document.title;document.title=('Laudo '+k.code+(CH[k.code]?' - '+nome(k):'')+(L.assinado?'':' - RASCUNHO')).replace(/[\\/:*?"<>|]/g,'');addEventListener('afterprint',()=>document.title=t0,{once:true});setTimeout(()=>window.print(),300)}
const refVisita=k=>doc(db,'visitas',`${k.code}_V${k.visita||1}`);
const dadosVisita=(k,lv)=>{const n=k.visita||1;return{code:k.code,visita:n,idade:idade(k.nasc),faixa:k.nasc?'':k.faixa||'',sexo:k.sexo||'',escola:k.escola||'',serie:k.serie||'',turma:k.turma||'',enviado:k.enviado||'',tipo:k.tipoVisita||'primeira',anterior:k.anterior||'',diasDesde:k.diasDesde??null,laudo:JSON.parse(JSON.stringify(lv||{}))}};
function guardaVisita(k,lv){return setDoc(refVisita(k),dadosVisita(k,lv)).catch(e=>{flash('Erro ao guardar a visita: '+e.message);throw e})}
/* banco de imagens */
let bcC='',bcPos='';
function rBanco(fromSnap){const Ls=K.filter(k=>k.enviado||(k.visita||1)>1);$('#tBanco').innerHTML=Ls.map(k=>{const n=(k.visita||1)-(k.enviado?0:1);return`<tr class="pick" data-c="${esc(k.code)}" tabindex="0"><td class="code">${esc(k.code)}</td><td>${esc(ida(k))}</td><td>${n}</td></tr>`}).join('')||'<tr><td colspan="3" class="msg">Ainda não há fotos no banco.</td></tr>';
document.querySelectorAll('#tBanco tr.pick').forEach(r=>{const go=()=>abreBanco(r.dataset.c);r.addEventListener('click',go);r.addEventListener('keydown',e=>{if(e.key=='Enter')go()})});
$('#bPos').innerHTML='<option value="">Escolha a posição da foto</option>'+FOTOS.map(f=>`<option value="${f.k}" ${bcPos==f.k?'selected':''}>${f.t}</option>`).join('')}
const zoom=im=>im.addEventListener('click',()=>{$('#dlgImg').src=im.src;$('#dlg').showModal()});
async function abreBanco(code){bcC=code;const k=kid(code);$('#bBox').innerHTML='<p class="msg">Carregando o histórico…</p>';
const [fs,vs]=await Promise.all([getDocs(query(collection(db,'banco'),where('code','==',code))),getDocs(query(collection(db,'visitas'),where('code','==',code)))]);
if(bcC!=code)return;const V={};fs.forEach(d=>{const x=d.data();(V[x.visita]=V[x.visita]||{f:{}}).f[x.k]=x});vs.forEach(d=>{const x=d.data();(V[x.visita]=V[x.visita]||{f:{}}).v=x});
if(k&&k.laudo&&V[k.visita||1])V[k.visita||1].atual=k.laudo;
const ns=Object.keys(V).map(Number).sort((a,b)=>a-b);if(!ns.length){$('#bBox').innerHTML='<p class="msg">Sem fotos guardadas para este código.</p>';return}
const nm={baixo:'Baixo',moderado:'Moderado',alto:'Alto'};
const cab=n=>{const x=V[n],l=x.atual||(x.v&&x.v.laudo)||{},q=Object.values(x.f)[0];const tp=n==(k&&k.visita||1)&&k?k.tipoVisita:x.v&&x.v.tipo;return`<th>Visita ${n}${tp&&tp!='primeira'?`<br><span class="msg">${esc(TIPO[tp]||tp)}</span>`:''}<br><span class="msg">${esc(q?q.quando.split(',')[0]:'')}${x.v&&fx(x.v)?' · '+esc(fx(x.v)):''}</span><br><span class="msg">Risco: ${nm[l.risco]||'sem laudo'}${l.assinado?'':antigo(l)?' (COMPASS)':' (não assinado)'}</span></th>`};
$('#bBox').innerHTML=`<h2><span class="code">${esc(code)}</span> · ${ns.length} visita(s)</h2><p class="msg">Cada coluna é uma visita. Clique na foto para ampliar.</p><div class="scroll"><table class="bcmp"><thead><tr><th></th>${ns.map(cab).join('')}</tr></thead><tbody>${FOTOS.map(f=>`<tr><th>${f.t}</th>${ns.map(n=>{const p=V[n].f[f.k];return`<td>${p?`<img src="${p.img}" alt="${f.t}, visita ${n}">`:'<span class="msg">sem foto</span>'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>`;
document.querySelectorAll('#bBox img').forEach(zoom)}
let IMP=null;
$('#impArq').addEventListener('change',async()=>{IMP=null;$('#impIr').disabled=true;try{const j=JSON.parse(await $('#impArq').files[0].text());if(!(j.casos||j.atualizar)||!j.origem)throw new Error('arquivo não reconhecido');j.casos=j.casos||[];j.atualizar=j.atualizar||[];IMP=j;
$('#impInfo').textContent=j.atualizar.length?`${j.origem}: ${j.atualizar.length} laudo(s) revisado(s) para atualizar.`:`${j.origem}: ${j.casos.length} laudos, ${j.casos.reduce((a,c)=>a+Object.keys(c.fotos).length,0)} fotos.`;$('#impIr').disabled=false}catch(e){$('#impInfo').textContent='Arquivo inválido: '+e.message}});
$('#impIr').addEventListener('click',async()=>{if(!IMP)return;$('#impIr').disabled=true;$('#impArq').disabled=true;let ok=0,pul=0,err=0;const N=IMP.casos.length,O=IMP.origem;
for(const [i,c] of IMP.casos.entries()){$('#impSt').textContent=`Importando ${i+1} de ${N}…`;try{
 if(kid(c.code)||(await getDoc(doc(db,'criancas',c.code))).exists()){pul++;continue}
 const L={arc:c.arc,dentes:c.dentes||{},img:['boa','regular','refazer'].includes(c.img)?c.img:'regular',risco:c.risco||'',orto:c.orto||'',obs:[...(c.extras||[]),c.obs].filter(Boolean).join('. '),dir:c.dir||'',conc:c.conc||'',cont:c.cont||'',dent:'',cro:'',importado:O,ia:{quando:c.data||'sem data',nota:`Importado do ${O}.`+(c.aviso?' '+c.aviso:'')}};
 const fotos={};
 for(const [k,img] of Object.entries(c.fotos)){await setDoc(doc(db,'banco',`${c.code}_V1_${k}`),{code:c.code,visita:1,k,img,quando:c.data||'',idade:'',faixa:c.faixa||'',sexo:c.sexo||'',origem:O});fotos[k]={quando:c.data||''}}
 await setDoc(doc(db,'visitas',`${c.code}_V1`),{code:c.code,visita:1,idade:'',faixa:c.faixa||'',sexo:c.sexo||'',enviado:c.data||'',laudo:L,origem:O});
 await setDoc(doc(db,'criancas',c.code),{code:c.code,nasc:'',faixa:c.faixa||'',sexo:c.sexo||'',serie:'',turma:'',escola:'',tcle:false,origem:O,visita:1,fotos,q:{},enviado:c.data||'importado',laudo:L,criado:agora(),por:auth.currentUser.email});ok++}catch(e){err++}}
let at=0,ass=0;for(const u of IMP.atualizar){try{
/* só troca o texto: quem está com o caso e o histórico continuam */
 const r=await runTransaction(db,async t=>{const rf=doc(db,'criancas',u.code),k=(await t.get(rf)).data();if(!k)throw new Error('sem cadastro');const ant=k.laudo||{};if(ant.assinado)return'ass';
 t.update(rf,{laudo:{...u.laudo,dent:ant.dent||'',cro:ant.cro||'',...(ant.resp?{resp:ant.resp}:{}),...(ant.hist?{hist:ant.hist}:{}),...(ant.importado?{importado:ant.importado}:{}),ia:{quando:agora(),nota:u.nota||('Rascunho revisado: '+IMP.origem)}}});return'at'});r=='ass'?ass++:at++}catch(e){err++}}
if(IMP.atualizar.length){$('#impSt').textContent=`Pronto: ${at} laudo(s) atualizado(s)`+(ass?`, ${ass} já assinado(s) (não mexi)`:'')+(err?`, ${err} com erro`:'')+'.';$('#impArq').disabled=false;return}
$('#impSt').textContent=`Pronto: ${ok} importados, ${pul} já existiam, ${err} com erro.`;$('#impArq').disabled=false});
$('#bPos').addEventListener('change',async()=>{bcPos=$('#bPos').value;if(!bcPos){$('#bGal').innerHTML='';return}$('#bGal').innerHTML='<p class="msg">Carregando…</p>';
const pos=bcPos,s=await getDocs(query(collection(db,'banco'),where('k','==',pos)));if(bcPos!=pos)return;const a=s.docs.map(d=>d.data()).sort((x,y)=>x.code<y.code?-1:x.code>y.code?1:x.visita-y.visita);
$('#bGal').innerHTML=a.length?`<div class="big">${a.map(x=>`<figure style="margin:0"><img src="${x.img}" alt="${esc(x.code)} visita ${x.visita}"><figcaption class="msg">${esc(x.code)} · visita ${x.visita} · ${esc(fx(x))}</figcaption></figure>`).join('')}</div>`:'<p class="msg">Nenhuma foto nesta posição.</p>';
document.querySelectorAll('#bGal img').forEach(zoom)});
function ficha(){if(!L)return'';const k=kid(lcC)||{},ach={};Object.entries(L.dentes||{}).forEach(([t,s])=>{(ach[EST[s].n]=ach[EST[s].n]||[]).push(t)});
const nm={baixo:'Baixo',moderado:'Moderado',alto:'Alto'},on={sem:'sem necessidade',moderada:'necessidade moderada',alta:'necessidade alta'};
return[`${lcC} · Risco ${nm[L.risco]||'a definir'}`,visTxt(k)+(k.anterior?' · anterior em '+k.anterior:''),`${k.sexo||''} · ${esc(ida(k))} · Imagens: ${L.img}`,'',...(Object.keys(ach).length?Object.entries(ach).map(([n,t])=>`${n}: ${t.join(', ')}`):['Sem achados marcados no odontograma.']),`Ortodontia: ${on[L.orto]||'a definir'}`,(k.visita||1)>1?`Evolução do quadro: ${EVOL[L.evol]||'a definir'}`:'',L.obs?`Observações: ${L.obs}`:'',`Direcionamento: ${L.dir||'a definir'}`,L.conc?`Conclusão: ${L.conc}`:'',L.cont?`Cuidados em casa: ${L.cont}`:'','',L.assinado?`Assinado por ${L.dent}, ${L.cro}, em ${L.assinado}`:'Ainda não assinado.',L.ia?'Rascunho inicial feito por IA e revisado pelo cirurgião-dentista.':'','Triagem a partir de imagens, não substitui o exame clínico.'].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n')}
$('#dlgX').addEventListener('click',()=>$('#dlg').close());

/* lista de crianças atendidas: visita atual vem da ficha; as anteriores, do histórico de visitas */
let VANT={},lsFalta=0,lsBusca=false,lsAt=[];
const diaIso=s=>{const d=dBr(s);return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`:''};
const laudoTxt=l=>l&&l.assinado?'Assinado':antigo(l)?'Importado':'Aguardando';
async function buscaAnt(){if(lsBusca)return;const f=[];K.forEach(k=>{for(let n=1;n<(k.visita||1);n++)if(VANT[k.code+'_V'+n]===undefined)f.push(k.code+'_V'+n)});if(!f.length){lsFalta=0;return}
lsBusca=true;let e=0;await Promise.all(f.map(id=>getDoc(doc(db,'visitas',id)).then(s=>{VANT[id]=s.exists()?s.data():null},()=>e++)));lsBusca=false;lsFalta=e;if(EU&&vista()=='lista')pintaLista();if(EU&&vista()=='resultados')pintaRes()}
function atendimentos(){const o=[];K.forEach(k=>{const add=(n,v,tipo)=>o.push({code:k.code,visita:n,nome:nome(k),chave:nomeK(k),nasc:k.nasc||'',faixa:k.faixa||'',escola:v.escola||k.escola||SEM_ESCOLA,turma:[v.serie||k.serie,v.serie?v.turma:k.turma].filter(Boolean).join(' '),dia:diaIso(v.enviado),tipo:TIPO[tipo||'primeira']||tipo,laudo:laudoTxt(v.laudo),l:v.laudo});
for(let n=1;n<(k.visita||1);n++){const v=VANT[k.code+'_V'+n];if(v&&v.enviado)add(n,v,v.tipo)}
if(k.enviado)add(k.visita||1,k,k.tipoVisita)});return o}
const lsF=()=>({escola:$('#lsEsc').value,turma:$('#lsTur').value,de:$('#lsDe').value,ate:$('#lsAte').value});
function opcoes(s,todos,vs){const e=$(s),v=e.value,l=[...new Set(vs)].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));e.innerHTML=`<option value="">${todos}</option>`+l.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');e.value=l.includes(v)?v:''}
function rLista(){if(ready)buscaAnt();pintaLista()}
function pintaLista(){const t=atendimentos();opcoes('#lsEsc','Todas as escolas',t.map(a=>a.escola));opcoes('#lsTur','Todas as turmas',t.filter(a=>!$('#lsEsc').value||a.escola==$('#lsEsc').value).map(a=>a.turma));
const f=lsF(),l=lsAt=ready?filtra(t,f):[],r=repetidas(l),av=[];
if(f.de&&f.ate&&f.de>f.ate)av.push('A data "De" está depois da data "Até".');
if(r.length)av.push(`Mesmo nome em mais de um cadastro: ${r.join('; ')}. Se for a mesma criança, ela está contada mais de uma vez.`);
if(lsBusca)av.push('Buscando as visitas anteriores…');
if(lsFalta)av.push(`Faltam ${lsFalta} visita(s) anterior(es) que não carregaram. Confira a internet e abra a lista de novo.`);
if(ready&&!(NUV.criancas&&NUV.chave))av.push('Mostrando o que está guardado neste aparelho. Com internet, a lista se completa.');
$('#lsTot').textContent=ready?conta(l):'Carregando da nuvem…';$('#lsAv').textContent=av.join(' ');$('#lsImp').disabled=$('#lsCsv').disabled=!l.length||lsBusca;
$('#tAt').innerHTML=l.map(a=>`<tr><td><b>${esc(a.nome)}</b><br><span class="msg">${esc(a.code)} · ${esc(a.nasc?'nascimento '+brDia(a.nasc):a.faixa)}</span></td><td>${esc(a.escola)}<br><span class="msg">${esc(a.turma)}</span></td><td>${esc(brDia(a.dia)||'sem data')}<br><span class="msg">${esc(a.tipo)}</span></td><td><span class="tag ${a.laudo=='Aguardando'?'t1':'t2'}">${a.laudo}</span></td></tr>`).join('')||`<tr><td colspan="4" class="msg">${ready?'Nenhuma criança atendida com estes filtros.':'Carregando da nuvem…'}</td></tr>`}
['#lsEsc','#lsTur','#lsDe','#lsAte'].forEach(s=>$(s).addEventListener('change',pintaLista));
$('#lsTudo').addEventListener('click',()=>{['#lsEsc','#lsTur','#lsDe','#lsAte'].forEach(s=>$(s).value='');pintaLista()});
const lsNome=()=>['Crianças atendidas',lsF().escola,new Date().toLocaleDateString('pt-BR').replace(/\//g,'-')].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g,'');
$('#lsImp').addEventListener('click',()=>{let pa=$('#printArea');if(!pa){pa=document.createElement('div');pa.id='printArea';document.body.appendChild(pa)}pa.innerHTML=folha(lsAt,lsF(),agora());
const t0=document.title;document.title=lsNome();addEventListener('afterprint',()=>{document.title=t0;pa.innerHTML=''},{once:true});setTimeout(()=>window.print(),100)});
$('#lsCsv').addEventListener('click',()=>baixa({nome:lsNome()+'.csv',blob:new Blob([planilha(lsAt)],{type:'text/csv;charset=utf-8'})}));

/* resultados por escola: uma folha de totais, só o administrador. Cada criança conta uma vez, pela visita mais recente do período.
   A folha oficial só usa laudo assinado; a prévia usa todos e sai marcada "não enviar" */
const CIDADE='Abreu e Lima, PE';
let rsD=null;
const rsFolha=()=>rsD.escolas?folhaCompara(rsD):folhaEscola(rsD);
const rsF=()=>({escola:$('#rsEsc').value,turma:'',de:$('#rsDe').value,ate:$('#rsAte').value});
function rRes(){if(!pode('resultados'))return;if(ready)buscaAnt();pintaRes()}
function pintaRes(){const t=atendimentos();opcoes('#rsEsc','Todas as escolas (comparar)',t.map(a=>a.escola).filter(e=>e!=SEM_ESCOLA));
const f=rsF(),av=[],previa=$('#rsPre').checked,ult={},l=ready?filtra(t,f).filter(a=>a.escola!=SEM_ESCOLA):[];rsD=null;
l.forEach(a=>{if(!ult[a.code]||a.visita>ult[a.code].visita)ult[a.code]=a});
const todos=Object.values(ult),com=todos.filter(a=>a.l&&a.l.risco),as=com.filter(a=>a.l.assinado),usa=previa?com:as,r=repetidas(l);
if(f.de&&f.ate&&f.de>f.ate)av.push('A data "De" está depois da data "Até".');
if(r.length)av.push(`Mesmo nome em mais de um cadastro: ${r.join('; ')}. Se for a mesma criança, ela está contada mais de uma vez.`);
if(lsBusca)av.push('Buscando as visitas anteriores…');
if(lsFalta)av.push(`Faltam ${lsFalta} visita(s) anterior(es) que não carregaram. Confira a internet e abra esta tela de novo.`);
if(ready&&!(NUV.criancas&&NUV.chave))av.push('Mostrando o que está guardado neste aparelho. Com internet, os números se completam.');
if(f.escola&&usa.length&&usa.length<MIN_TURMA)av.push(`São só ${usa.length} criança(s): com tão poucas, dá para descobrir de quem é o resultado. Melhor esperar mais laudos.`);
$('#rsAv').textContent=av.join(' ');
$('#rsTot').textContent=!ready?'Carregando da nuvem…':!todos.length?'Nenhuma criança atendida com estes filtros.':`${as.length} de ${todos.length} ${todos.length==1?'laudo assinado':'laudos assinados'} pelo dentista`+(as.length||previa?'':'. Sem laudo assinado, só dá para ver a prévia.');
if(usa.length){const por={},it=a=>({risco:a.l.risco,orto:a.l.orto,img:a.l.img,dentes:a.l.dentes,turma:a.turma,assinado:!!a.l.assinado}),ds=usa.map(a=>a.dia).filter(Boolean).sort(),d1=brDia(ds[0]),d2=brDia(ds[ds.length-1]);

/* comparação: evolução da mesma criança, da primeira à última visita que conta */
if(!f.escola){const vs={},e=n=>por[n]=por[n]||{escola:n,fora:0,l:[],pares:[]};usa.forEach(a=>e(a.escola).l.push(it(a)));todos.forEach(a=>{if(!usa.includes(a))e(a.escola).fora++});
l.forEach(a=>{if(a.l&&a.l.risco&&(previa||a.l.assinado))(vs[a.code]=vs[a.code]||[]).push(a)});
Object.values(vs).forEach(v=>{if(v.length<2)return;v.sort((a,b)=>a.visita-b.visita);const u=v[v.length-1];e(u.escola).pares.push({antes:it(v[0]),agora:it(u)})})}
rsD={escolas:f.escola?null:Object.values(por),escola:f.escola,cidade:CIDADE,datas:!d1?'':d1==d2?'em '+d1:`de ${d1} a ${d2}`,previa,fora:todos.length-usa.length,quando:new Date().toLocaleDateString('pt-BR'),l:usa.map(it)}}
/* na tela vai sem a regra de página, para não mudar a impressão do laudo */
$('#rsVer').innerHTML=rsD?rsFolha():'';$('#rsImp').disabled=!rsD||lsBusca}
['#rsEsc','#rsDe','#rsAte','#rsPre'].forEach(s=>$(s).addEventListener('change',pintaRes));
$('#rsImp').addEventListener('click',()=>{if(!rsD)return;let pa=$('#printArea');if(!pa){pa=document.createElement('div');pa.id='printArea';document.body.appendChild(pa)}pa.innerHTML=rsFolha()+'<style>@page{size:A4 portrait;margin:12mm}</style>';
const t0=document.title;document.title=[rsD.previa?'PRÉVIA (não enviar)':'',rsD.escolas?'Comparação entre as escolas':'Resultado da triagem',rsD.escola,rsD.quando.replace(/\//g,'-')].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g,'');addEventListener('afterprint',()=>{document.title=t0;pa.innerHTML=''},{once:true});setTimeout(()=>window.print(),100)});

/* equipe */
let eAssUrl='';
function rEquipe(){if(!pode('equipe'))return;const nm={admin:'Administrador',dentista:'Dentista'};
$('#tEq').innerHTML=EQ.slice().sort((a,b)=>(a.nome||'').localeCompare(b.nome||'')).map(u=>`<tr><td>${esc(u.nome)}<br><span class="msg">${esc(u.email)}</span></td><td>${nm[u.perfil]||esc(u.perfil)}</td><td>${esc(croTxt(u)||'-')}</td><td><span class="tag ${u.ativo===false?'t0':'t2'}">${u.ativo===false?'Inativo':'Ativo'}</span></td><td><button type="button" class="s" data-ed="${esc(u.email)}">Editar</button> ${u.email==auth.currentUser.email.toLowerCase()?'':`<button type="button" class="s" data-at="${esc(u.email)}">${u.ativo===false?'Ativar':'Desativar'}</button>`}</td></tr>`).join('')||'<tr><td colspan="5" class="msg">Ninguém cadastrado.</td></tr>';
document.querySelectorAll('#tEq [data-ed]').forEach(b=>b.addEventListener('click',()=>{const u=EQ.find(x=>x.email==b.dataset.ed);if(!u)return;$('#eNome').value=u.nome||'';$('#eEmail').value=u.email;$('#eEmail').disabled=true;$('#ePerfil').value=u.perfil;$('#eCro').value=u.cro||'';$('#eUf').value=u.uf||'PE';eAssUrl=u.assinatura||'';$('#eAssV').innerHTML=eAssUrl?`<img src="${eAssUrl}" alt="Assinatura" style="max-height:60px;background:#fff">`:'';$('#eMsg').textContent='';$('#eNome').focus()}));
document.querySelectorAll('#tEq [data-at]').forEach(b=>b.addEventListener('click',()=>{const u=EQ.find(x=>x.email==b.dataset.at);if(u)updateDoc(doc(db,'usuarios',u.email),{ativo:u.ativo===false}).catch(e=>flash('Erro: '+e.message))}))}
function limpaEq(){$('#fEq').reset();$('#eEmail').disabled=false;eAssUrl='';$('#eAssV').innerHTML='';$('#eMsg').textContent=''}
$('#eLimpa').addEventListener('click',limpaEq);
$('#eAss').addEventListener('change',()=>{const f=$('#eAss').files[0];if(!f)return;const im=new Image();im.onload=()=>{const W=500,sc=Math.min(1,W/im.width),c=document.createElement('canvas');c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);eAssUrl=c.toDataURL('image/jpeg',.85);$('#eAssV').innerHTML=`<img src="${eAssUrl}" alt="Assinatura" style="max-height:60px;background:#fff">`;URL.revokeObjectURL(im.src)};im.src=URL.createObjectURL(f)});
$('#fEq').addEventListener('submit',async e=>{e.preventDefault();const em=$('#eEmail').value.trim().toLowerCase(),p=$('#ePerfil').value,cro=$('#eCro').value.replace(/\D/g,'');
if(p=='dentista'&&cro.length<3){$('#eMsg').textContent='Dentista precisa do número do CRO.';return}
let old,ha;try{const d=await getDoc(doc(db,'usuarios',em));ha=d.exists();old=ha?d.data():{}}catch(err){$('#eMsg').textContent='Não salvou: '+erroTxt(err);return}
/* um cadastro por e-mail: sem passar por "Editar", nunca troca o cadastro de outra pessoa */
if(ha&&!$('#eEmail').disabled){const q=old.nome||em;$('#eMsg').textContent=`Este e-mail já é de ${q}. Cada pessoa precisa do próprio e-mail Google. Para mudar o cadastro de ${q}, toque em "Editar" na lista.`;return}
if(em==auth.currentUser.email.toLowerCase()&&p!='admin'){$('#eMsg').textContent='Este é o seu cadastro. Se virar Dentista, você perde esta aba. Peça a outro administrador, se for isso mesmo.';return}
const uf=($('#eUf').value||'PE').toUpperCase(),dono=cro&&EQ.find(x=>x.email!=em&&x.ativo!==false&&x.cro==cro&&(x.uf||'PE').toUpperCase()==uf);
if(dono){$('#eMsg').textContent=`O CRO-${uf} ${cro} já está no cadastro de ${dono.nome} (${dono.email}). Só o próprio dentista assina com o CRO dele.`;return}
const u={...old,email:em,nome:$('#eNome').value.trim(),perfil:p,cro,uf:($('#eUf').value||'PE').toUpperCase(),ativo:old.ativo!==false,assinatura:eAssUrl||'',atualizado:agora()};if(!old.criado)u.criado=agora();
try{await setDoc(doc(db,'usuarios',em),u);limpaEq();$('#eMsg').textContent='';flash('Salvo: '+u.nome)}catch(err){$('#eMsg').textContent='Não salvou: '+err.message}});

/* cópia de segurança (só administrador, só no computador): sozinha no fim do dia, na pasta escolhida uma vez.
   Sem pasta, ou em navegador que não deixa escolher, fica o lembrete semanal da cópia completa */
const CP_DIAS=7,cpUlt=()=>{const n=+localStorage.getItem('copiaEm');return n?new Date(n):null};
let cpAuto=null,cpErro='',cpRoda=false,cpEsp=0;
const cpPC=()=>ready&&pode('equipe')&&K.length>0&&!matchMedia('(max-width:860px)').matches;
function lembraCopia(){const u=cpUlt(),d=dias(u),a=cpAuto,q=a&&a.ultima?new Date(a.ultima).toLocaleString('pt-BR'):'';
$('#cpUlt').textContent=u?`Última cópia completa neste computador: ${u.toLocaleString('pt-BR')}.`:'Nenhuma cópia completa feita neste computador ainda.';
$('#cpAuto').classList.toggle('hide',!temPasta());$('#cpPasta').textContent=a?'Trocar a pasta':'Escolher a pasta';$('#cpJa').classList.toggle('hide',!a);
$('#cpAutoU').textContent=a?`Ligada na pasta "${a.nome}". `+(q?`Última: ${q}.`:'Ainda não copiou.'):'Desligada: escolha a pasta para ligar.';
let t='',b='';if(cpPC()&&!cpRoda){if(a&&!a.liberada){t='A cópia automática está parada: o navegador pede a sua permissão para usar a pasta. Se aparecer a opção, escolha permitir em todas as visitas.';b='Permitir'}
else if(cpErro){t=`A cópia automática não terminou: ${cpErro}`;b='Tentar de novo'}
else if(!a&&(d==null||d>=CP_DIAS)){t=u?`A última cópia de segurança foi há ${d} dias.`:'Ainda não há cópia de segurança neste computador.';b=temPasta()?'Ligar cópia automática':'Fazer cópia agora'}}
$('#cpLemb').classList.toggle('hide',!t);$('#cpLembT').textContent=t;$('#cpLembB').textContent=b}
async function rodaAuto(ja){if(cpRoda||!cpPC()||!temPasta())return;try{cpAuto=await estadoAuto()}catch(e){cpAuto=null}
/* a lista ainda pode ser a guardada no aparelho, sem as crianças que chegaram do celular: espera a da nuvem */
if(!(NUV.criancas&&NUV.chave)){if(ja)cpErro='a lista ainda não chegou da nuvem. Confira a internet.';lembraCopia();if(!ja&&auth.currentUser){clearTimeout(cpEsp);cpEsp=setTimeout(()=>rodaAuto(false),15e3)}return}
if(!cpAuto||!cpAuto.liberada||!navigator.onLine||!(ja||vencida(cpAuto.ultima))){lembraCopia();return}
cpRoda=true;const st=t=>$('#cpAutoS').textContent=t;
/* duas abas abertas: só uma copia */
await navigator.locks.request('copia',{ifAvailable:true},async l=>{if(!l)return;try{st('Copiando…');const n=await copiaDoDia(db,K,CH,EQ,st);cpErro='';st(n?`Pronto: ${n} criança(s) copiada(s).`:'Pronto: nada mudou desde a última cópia.')}
catch(e){cpErro=e.name=='NotFoundError'?'não achei a pasta. Se ela fica num pen drive, conecte e tente de novo.':erroTxt(e);st('')}});
cpRoda=false;try{cpAuto=await estadoAuto()}catch(e){}lembraCopia()}
setInterval(()=>rodaAuto(false),3e5);
const ligaPasta=async()=>{try{await escolhePasta();cpErro='';await rodaAuto(true)}catch(e){if(e.name!='AbortError')$('#cpAutoS').textContent='Não consegui usar esta pasta: '+e.message}};
$('#cpPasta').addEventListener('click',ligaPasta);
$('#cpJa').addEventListener('click',async()=>{try{if(await liberaPasta())await rodaAuto(true);else lembraCopia()}catch(e){cpErro=e.message;lembraCopia()}});
$('#cpLembB').addEventListener('click',()=>{if(cpAuto){$('#cpJa').click();return}location.hash='equipe';$('#copia').scrollIntoView();if(temPasta())ligaPasta();else $('#cpFaz').click()});
$('#cpFaz').addEventListener('click',async()=>{const b=$('#cpFaz'),st=t=>$('#cpSt').textContent=t;if(b.disabled||!pode('equipe'))return;b.disabled=true;
try{if(!navigator.onLine)throw new Error('offline');const ps=await fazCopia(db,st);for(const p of ps){baixa(p);await new Promise(r=>setTimeout(r,800))}
localStorage.setItem('copiaEm',Date.now());st(`Pronto: ${ps.map(p=>resumo(p.tot)).join(', ')}. Confira os dois arquivos na pasta Downloads. Se só veio um, permita vários downloads para este site e repita.`+(PEND.size?' Há dados deste aparelho que ainda não subiram: repita a cópia quando subirem.':''));lembraCopia()}
catch(e){st('Não fiz a cópia: '+erroTxt(e))}b.disabled=false});
/* aceita vários arquivos de uma vez; os de DADOS vão sempre antes dos de NOMES */
let cpArqs=[];
$('#cpArq').addEventListener('change',async()=>{const b=$('#cpVolta'),fs=[...$('#cpArq').files],st=t=>$('#cpInfo').textContent=t;cpArqs=[];b.disabled=true;delete b.dataset.ok;b.textContent='Recuperar o que falta';if(!fs.length){st('');return}
const igual=()=>{const g=$('#cpArq').files;return g.length==fs.length&&fs.every((f,i)=>g[i]===f)},ok=[],tot={};
for(const [i,f] of fs.entries()){st(`Conferindo ${i+1} de ${fs.length}…`);try{const c=await confere(f);if(!igual())return;ok.push({f,...c});Object.entries(c.tot).forEach(([x,n])=>tot[x]=(tot[x]||0)+n)}catch(e){if(igual())st(`${f.name}: ${e.message}`);return}}
ok.sort((x,y)=>x.parte<y.parte?-1:x.parte>y.parte?1:y.quando-x.quando);cpArqs=ok.map(x=>x.f);st(`${ok.length} arquivo(s) em ordem, o mais novo de ${new Date(Math.max(...ok.map(x=>+x.quando))).toLocaleString('pt-BR')}: ${resumo(tot)}.`);b.disabled=false});
$('#cpVolta').addEventListener('click',async()=>{const b=$('#cpVolta'),st=t=>$('#cpInfo').textContent=t;if(!cpArqs.length||!pode('equipe'))return;
if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Confirmar: recuperar o que falta';return}
b.disabled=$('#cpArq').disabled=true;const r={voltou:0,havia:0,outra:0};try{if(!navigator.onLine)throw new Error('offline');for(const f of cpArqs){const p=await recupera(db,f,st);for(const x in r)r[x]+=p[x]}
st(`Pronto: ${r.voltou} registro(s) recuperado(s), ${r.havia} já estavam na nuvem.`+(r.outra?` ${r.outra} não voltaram, porque o código hoje é de outra criança.`:''))}
catch(e){st('Parou no meio: '+erroTxt(e)+' Pode repetir: ele continua do que falta.')}
delete b.dataset.ok;b.textContent='Recuperar o que falta';b.disabled=$('#cpArq').disabled=false});
