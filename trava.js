/* Bloqueio da tela: depois de alguns minutos parado, o app pede o PIN ou a digital.
   É uma cortina por cima do app, que continua vivo por baixo: fotos subindo, texto digitado e cópia automática não param.
   O PIN vale só neste aparelho e nunca vai para a nuvem (fica guardado embaralhado).
   Esqueceu? O administrador libera um PIN novo na aba 5. Equipe (campo novoPin da ficha da pessoa).
   ia.html não usa este arquivo, para não parar a rotina de laudos. */
const PARADO = 5 * 60e3, VALE = 60 * 60e3, VOLTAS = 310000;
const $ = s => document.querySelector(s), raiz = $('#trava');
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), de64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const sorteia = n => crypto.getRandomValues(new Uint8Array(n));

let email = '', op = {}, ficha = null, modo = '', trocar = false, espera = 0;
const chave = () => 'trava:' + email;
const ler = () => { try { return JSON.parse(localStorage.getItem(chave())); } catch (e) { return null; } };
const grava = m => { const d = { ...ler(), ...m }; localStorage.setItem(chave(), JSON.stringify(d)); return d; };

async function embaralha(pin, sal) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VOLTAS }, k, 256));
}
const fraco = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);

/* ---- tela ---- */
const TELAS = {
  pin: ['App bloqueado', 'Digite o seu PIN para continuar.', 'Desbloquear'],
  criar: ['Crie o seu PIN', 'O app vai pedir este PIN depois de 5 minutos parado. Ele vale só neste aparelho.', 'Salvar PIN'],
  digital: ['Usar a digital?', 'Fica mais rápido: a digital abre o app no lugar do PIN.', '']
};
function mostra(m, aviso = '') {
  const d = ler() || {}, abriu = !modo;
  modo = m;
  document.body.classList.add('travado');
  raiz.classList.remove('hide');
  if (abriu) $('#dlg').close(); /* a foto ampliada fica acima de tudo na tela */
  $('#trT').textContent = m === 'pin' && trocar ? 'Trocar o PIN' : TELAS[m][0];
  $('#trP').textContent = m === 'pin' && trocar ? 'Primeiro, digite o PIN atual.' : TELAS[m][1];
  $('#trOk').textContent = TELAS[m][2];
  $('#trF').classList.toggle('hide', m === 'digital');
  $('#trDig').classList.toggle('hide', !(m === 'digital' || (m === 'pin' && d.cred)));
  $('#trDig').textContent = m === 'digital' ? 'Ativar a digital' : 'Usar a digital';
  $('#trPula').classList.toggle('hide', m !== 'digital');
  $('#trRe').classList.toggle('hide', m !== 'criar');
  $('#trRodape').classList.toggle('hide', m === 'digital');
  $('#trEsqB').classList.toggle('hide', m !== 'pin');
  $('#trVolta').classList.toggle('hide', !(m === 'pin' && trocar));
  $('#trEsq').classList.add('hide');
  $('#trPin').value = $('#trPin2').value = '';
  $('#trMsg').textContent = aviso;
  conta();
  if (m !== 'digital') $('#trPin').focus();
}
function abre() {
  modo = ''; trocar = false;
  clearInterval(espera);
  raiz.classList.add('hide');
  document.body.classList.remove('travado');
  mexeu(true);
}
/* sair sem ter posto o PIN agora: só se o prazo ainda não passou */
function fecha() { modo = ''; trocar = false; if (!confereParado()) abre(); }
function certo() {
  grava({ erros: 0, ate: 0, visto: ficha ? ficha.novoPin || 0 : (ler() || {}).visto || 0 });
  if (trocar) { trocar = false; mostra('criar'); } else abre();
}
/* depois de 5 erros, espera cada vez maior */
function conta() {
  clearInterval(espera);
  const passo = () => {
    const falta = modo === 'pin' ? Math.ceil((((ler() || {}).ate || 0) - Date.now()) / 1000) : 0;
    $('#trOk').disabled = falta > 0;
    if (falta > 0) $('#trMsg').textContent = `Muitas tentativas. Espere ${falta > 60 ? Math.ceil(falta / 60) + ' minutos' : falta + ' segundos'}.`;
    else { if (/^Muitas/.test($('#trMsg').textContent)) $('#trMsg').textContent = ''; clearInterval(espera); }
  };
  espera = setInterval(passo, 1000);
  passo();
}

$('#trF').addEventListener('submit', async e => {
  e.preventDefault();
  const pin = $('#trPin').value.trim(), m = modo, dono = email, b = $('#trOk');
  if (b.disabled) return;
  if (!/^\d{4,6}$/.test(pin)) { $('#trMsg').textContent = 'O PIN tem de 4 a 6 números.'; return; }
  if (m === 'criar') {
    if (fraco(pin)) { $('#trMsg').textContent = 'Este PIN é muito fácil. Evite 1234 ou números repetidos.'; return; }
    if (pin !== $('#trPin2').value.trim()) { $('#trMsg').textContent = 'Os dois PINs não são iguais.'; return; }
  }
  b.disabled = true;
  try {
    if (m === 'criar') {
      const sal = sorteia(16), hash = await embaralha(pin, sal);
      if (email !== dono) return;
      const d = grava({ sal: b64(sal), hash, erros: 0, ate: 0, visto: (ficha && ficha.novoPin) || 0 });
      localStorage.setItem('travaUso', Date.now());
      if (!d.cred && await temDigital()) mostra('digital'); else abre();
    } else if (m === 'pin') {
      const d = ler(), bate = await embaralha(pin, de64(d.sal)) === d.hash;
      if (email !== dono || modo !== m) return;
      if (bate) certo();
      else {
        const erros = (d.erros || 0) + 1;
        grava({ erros, ate: erros >= 5 ? Date.now() + Math.min(30, 2 ** (erros - 5)) * 60e3 : 0 });
        $('#trPin').value = '';
        $('#trMsg').textContent = 'PIN errado.';
        $('#trPin').focus();
      }
    }
  } catch (err) { $('#trMsg').textContent = 'Não funcionou: ' + err.message; }
  b.disabled = false;
  if (modo) conta();
});

/* ---- digital, rosto ou senha da tela: quem confere é o próprio aparelho, sem internet ---- */
const temDigital = async () => { try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; } };
async function criaDigital() {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: sorteia(32), rp: { name: 'Sorriso Saudável' },
    user: { id: sorteia(16), name: 'Bloqueio do app', displayName: 'Bloqueio do app' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
  grava({ cred: b64(c.rawId) });
}
async function confereDigital() {
  const r = await navigator.credentials.get({ publicKey: { challenge: sorteia(32), userVerification: 'required', timeout: 60000,
    allowCredentials: [{ type: 'public-key', id: de64(ler().cred), transports: ['internal'] }] } });
  return !!(new Uint8Array(r.response.authenticatorData)[32] & 4); /* o aparelho confirmou a pessoa */
}
$('#trDig').addEventListener('click', async () => {
  const m = modo, dono = email;
  $('#trMsg').textContent = '';
  try {
    if (m === 'digital') { await criaDigital(); if (modo === m) abre(); }
    else if (await confereDigital() && modo === m && email === dono) certo();
  } catch (e) { if (modo === m) $('#trMsg').textContent = m === 'digital' ? 'Não ativou a digital. Tente de novo ou toque em "Agora não".' : 'A digital não foi confirmada. Tente de novo ou use o PIN.'; }
});
$('#trPula').addEventListener('click', () => fecha());

/* ---- PIN esquecido e troca de conta ---- */
const liberado = () => { const n = (ficha && ficha.novoPin) || 0; return n && n !== (ler() || {}).visto && Math.abs(Date.now() - n) < VALE; };
$('#trEsqB').addEventListener('click', () => {
  if (liberado()) { mostra('criar'); return; }
  $('#trEsq').classList.toggle('hide');
});
$('#trConta').addEventListener('click', () => {
  if (op.pendentes()) { $('#trMsg').textContent = 'Há fotos esperando internet neste aparelho. Espere elas subirem antes de trocar de conta.'; return; }
  op.sair();
});
$('#trVolta').addEventListener('click', () => { if (trocar) fecha(); });

/* ---- relógio ---- */
let marcou = 0;
function mexeu(ja) {
  if (!email || modo) return;
  const t = Date.now();
  if (ja !== true && t - marcou < 5000) return;
  /* voltou depois do prazo: o toque não vale como uso, primeiro pede o PIN */
  if (ja !== true && confereParado()) return;
  marcou = t;
  localStorage.setItem('travaUso', t);
}
function confereParado() {
  if (!email || modo || !(ler() || {}).hash) return false;
  const p = Date.now() - (+localStorage.getItem('travaUso') || 0);
  if (p >= 0 && p < PARADO) return false;
  if (op.ocupado() && document.visibilityState === 'visible') return false; /* câmera aberta na mão da dentista */
  mostra('pin');
  return true;
}
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove']) addEventListener(ev, mexeu, { capture: true, passive: true });
document.addEventListener('visibilitychange', confereParado);
addEventListener('pageshow', confereParado);
setInterval(confereParado, 10000);

/* ---- para o app ---- */
/* logo que se sabe quem é, antes de aparecer qualquer dado */
export function entrou(em, opcoes) { email = em; op = opcoes; ficha = null; confereParado(); }
/* pessoa conferida na equipe: quem ainda não tem PIN cria agora */
export function conhece(f) {
  ficha = f;
  if (!(ler() || {}).hash) { if (!modo) mostra('criar'); }
  else if (modo === 'pin' && liberado()) mostra('criar', 'O administrador liberou um PIN novo.');
}
export function saiu() {
  if (email) localStorage.removeItem('travaUso');
  email = ''; ficha = null; modo = ''; trocar = false;
  clearInterval(espera);
  raiz.classList.add('hide');
  document.body.classList.remove('travado');
}
export const bloqueia = () => { if (email && !modo && (ler() || {}).hash) { localStorage.removeItem('travaUso'); mostra('pin'); } };
export const trocaPin = () => { if (email && !modo) { trocar = true; mostra('pin'); } };
