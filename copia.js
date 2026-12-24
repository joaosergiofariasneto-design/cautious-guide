/* Cópia de segurança: baixa tudo o que está na nuvem para o computador e, se um dia faltar algo, põe de volta.
   São dois arquivos, porque a chave com os nomes nunca anda junto com as fichas:
   - DADOS: fichas, visitas, laudos e fotos, só com o código CP;
   - NOMES (confidencial): a chave código → nome e a equipe.
   Cada arquivo é texto com um registro por linha. A última linha traz o total: sem ela, o arquivo está incompleto. */
import { collection, doc, setDoc, getDocFromServer, getDocsFromServer, query, where, orderBy, documentId, startAfter, limit } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

const TIPO = 'copia-sorriso-saudavel';
/* fichas primeiro: ao recuperar, são elas que dizem de quem é cada código */
const DADOS = ['criancas', 'visitas', 'banco', 'fotos'], NOMES = ['chave', 'equipe'];
const COL = { equipe: 'usuarios' };
const ROT = { criancas: 'fichas', visitas: 'visitas', banco: 'fotos', fotos: 'fotos antigas', chave: 'nomes', equipe: 'pessoas da equipe' };
const PAG = 25; /* poucas fotos por vez, para não travar em internet lenta */

const linha = o => JSON.stringify(o) + '\n';
export const resumo = tot => Object.entries(tot).filter(([, n]) => n).map(([c, n]) => `${n} ${ROT[c] || c}`).join(', ') || 'nada';

async function leCol(db, col, cada) {
  let ult = null, n = 0;
  for (;;) {
    const s = await getDocsFromServer(query(collection(db, COL[col] || col), orderBy(documentId()), ...(ult ? [startAfter(ult)] : []), limit(PAG)));
    s.docs.forEach(d => cada(d.id, d.data()));
    n += s.size;
    if (s.size < PAG) return n;
    ult = s.docs[s.size - 1];
  }
}

/* devolve [{nome, blob, tot}] com os dois arquivos; qualquer falha de leitura interrompe tudo */
export async function fazCopia(db, avisa) {
  const quando = new Date(), dois = n => String(n).padStart(2, '0');
  const dia = `${quando.getFullYear()}-${dois(quando.getMonth() + 1)}-${dois(quando.getDate())} ${dois(quando.getHours())}h${dois(quando.getMinutes())}`;
  const criado = {}, saida = [];
  for (const [parte, cols, nome] of [['dados', DADOS, `Copia Sorriso Saudavel ${dia} - DADOS (sem nomes).jsonl`], ['nomes', NOMES, `Copia Sorriso Saudavel ${dia} - NOMES CONFIDENCIAL.jsonl`]]) {
    const pedacos = [linha({ tipo: TIPO, versao: 1, parte, quando: quando.toISOString() })], tot = {};
    for (const c of cols) {
      let n = 0;
      tot[c] = await leCol(db, c, (id, d) => {
        if (c === 'criancas') criado[id] = d.criado || '';
        /* o nome leva a data do cadastro para nunca voltar para outra criança com o mesmo código */
        pedacos.push(linha({ c, id, d, ...(c === 'chave' ? { criado: criado[id] || '' } : {}) }));
        avisa(`Lendo ${ROT[c]}: ${++n}…`);
      });
    }
    pedacos.push(linha({ fim: true, tot }));
    saida.push({ nome, tot, blob: new Blob(pedacos, { type: 'application/x-ndjson' }) });
  }
  return saida;
}

export function baixa({ nome, blob }) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* lê o arquivo aos poucos, linha por linha: as fotos podem somar centenas de MB */
async function porLinha(arq, cada) {
  const r = arq.stream().pipeThrough(new TextDecoderStream()).getReader();
  let resto = '';
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    const ls = (resto + value).split('\n');
    resto = ls.pop();
    for (const l of ls) if (l) await cada(JSON.parse(l));
  }
  if (resto.trim()) await cada(JSON.parse(resto));
}

/* confere o arquivo inteiro antes de gravar qualquer coisa */
export async function confere(arq) {
  let cab = null, fim = null;
  const tot = {};
  try {
    await porLinha(arq, o => {
      if (!cab) { if (o.tipo !== TIPO) throw new Error('estranho'); cab = o; }
      else if (o.fim) fim = o;
      else tot[o.c] = (tot[o.c] || 0) + 1;
    });
  } catch (e) { throw new Error(cab ? 'O arquivo está danificado ou incompleto.' : 'Este arquivo não é uma cópia de segurança do app.'); }
  if (!cab) throw new Error('Este arquivo não é uma cópia de segurança do app.');
  const aceitas = cab.parte === 'dados' ? DADOS : NOMES;
  if (!fim || Object.keys(tot).some(c => !aceitas.includes(c)) || aceitas.some(c => (fim.tot[c] || 0) !== (tot[c] || 0))) throw new Error('O arquivo está danificado ou incompleto.');
  return { parte: cab.parte, quando: new Date(cab.quando), tot };
}

/* só põe de volta o que falta: o que já está na nuvem nunca é trocado */
export async function recupera(db, arq, avisa) {
  const r = { voltou: 0, havia: 0, outra: 0 }, dono = {};
  /* o código pode ter sido dado a outra criança depois da cópia: aí nada dela pode se misturar */
  const mesma = async (code, criado) => {
    if (!(code in dono)) {
      const s = await getDocFromServer(doc(db, 'criancas', code));
      dono[code] = !s.exists() || (s.data().criado || '') === criado;
    }
    return dono[code];
  };
  const criado = {};
  let n = 0;
  await porLinha(arq, async o => {
    if (!o.c) return;
    avisa(`Conferindo ${++n}…`);
    if (o.c === 'criancas') criado[o.id] = o.d.criado || '';
    if (o.c !== 'equipe') {
      const code = o.d.code || o.id.split('_')[0];
      if (!await mesma(code, o.c === 'chave' ? o.criado : criado[code] || '')) { r.outra++; return; }
    }
    const rf = doc(db, COL[o.c] || o.c, o.id);
    if ((await getDocFromServer(rf)).exists()) { r.havia++; return; }
    await setDoc(rf, o.d);
    r.voltou++;
  });
  return r;
}

/* ---- Cópia automática do fim do dia ----
   O administrador escolhe uma pasta do computador uma vez. Às 18h, ou na próxima abertura do app no PC, só vai para
   a pasta quem mudou desde a última cópia: um arquivo por criança e visita em DADOS, e a chave do dia em NOMES CONFIDENCIAL.
   São os mesmos formatos da cópia completa, então "Recuperar o que falta" aceita todos. */
const FIM_DO_DIA = 18;
export const temPasta = () => 'showDirectoryPicker' in window;

/* pequena gaveta do navegador: guarda a pasta escolhida e o que já foi copiado */
const gaveta = (modo, f) => new Promise((ok, erro) => {
  const a = indexedDB.open('sorriso-copia', 1);
  a.onupgradeneeded = () => a.result.createObjectStore('g');
  a.onerror = () => erro(a.error);
  a.onsuccess = () => {
    const t = a.result.transaction('g', modo), r = f(t.objectStore('g'));
    t.oncomplete = () => { a.result.close(); ok(r.result); };
    t.onabort = t.onerror = () => { a.result.close(); erro(t.error); };
  };
});
const ler = k => gaveta('readonly', g => g.get(k)), guardar = (k, v) => gaveta('readwrite', g => g.put(v, k));

/* {pasta, ultima, feitos} ou null se nenhuma pasta foi escolhida */
export async function estadoAuto() {
  const pasta = await ler('pasta');
  if (!pasta) return null;
  return { nome: pasta.name, ultima: await ler('ultima') || 0, liberada: await pasta.queryPermission({ mode: 'readwrite' }) === 'granted' };
}
/* os dois abaixo precisam de um clique da pessoa: é regra do navegador */
export async function escolhePasta() {
  const pasta = await window.showDirectoryPicker({ mode: 'readwrite', id: 'copia-sorriso' });
  await guardar('pasta', pasta); await guardar('feitos', {}); await guardar('ultima', 0);
}
export async function liberaPasta() {
  return await (await ler('pasta')).requestPermission({ mode: 'readwrite' }) === 'granted';
}

export function vencida(ultima, agora = new Date()) {
  const corte = new Date(agora); corte.setHours(FIM_DO_DIA, 0, 0, 0);
  if (corte > agora) corte.setDate(corte.getDate() - 1);
  return ultima < +corte;
}

/* impressão da ficha com as chaves em ordem: a mesma ficha dá sempre o mesmo texto */
const marcaDe = x => JSON.stringify(x, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);

async function grava(dir, nome, partes) {
  const w = await (await dir.getFileHandle(nome, { create: true })).createWritable();
  try { await w.write(new Blob(partes)); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; }
}
const arquivo = (parte, regs) => {
  const tot = {};
  regs.forEach(r => tot[r.c] = (tot[r.c] || 0) + 1);
  return [linha({ tipo: TIPO, versao: 1, parte, quando: new Date().toISOString() }), ...regs.map(linha), linha({ fim: true, tot })];
};
const doCodigo = async (db, c, code) => (await getDocsFromServer(query(collection(db, c), where('code', '==', code)))).docs.map(d => ({ c, id: d.id, d: d.data() }));

/* devolve quantas crianças foram copiadas; se parar no meio, a próxima vez continua do que falta */
export async function copiaDoDia(db, criancas, chave, equipe, avisa) {
  const pasta = await ler('pasta'), feitos = await ler('feitos') || {}, inicio = Date.now();
  const dados = await pasta.getDirectoryHandle('DADOS', { create: true }), nomes = await pasta.getDirectoryHandle('NOMES CONFIDENCIAL', { create: true });
  let n = 0;
  for (const k of criancas) {
    const marca = marcaDe(k), nome = `${k.code} visita ${k.visita || 1}.jsonl`;
    if (feitos[k.code] === marca && await dados.getFileHandle(nome).then(() => true, () => false)) continue;
    avisa(`Copiando ${k.code}…`);
    const ficha = await getDocFromServer(doc(db, 'criancas', k.code));
    if (!ficha.exists()) continue;
    const regs = [{ c: 'criancas', id: k.code, d: ficha.data() }, ...await doCodigo(db, 'visitas', k.code), ...await doCodigo(db, 'banco', k.code)];
    const f = ficha.data(), v = f.visita || 1;
    /* fotos das primeiras versões do app não guardam o código dentro delas: busca pela posição */
    for (const p of ['frontal', 'latd', 'late', 'ocs', 'oci']) {
      const antiga = await getDocFromServer(doc(db, 'fotos', `${k.code}_${p}`));
      if (antiga.exists()) regs.push({ c: 'fotos', id: antiga.id, d: antiga.data() });
    }
    await grava(dados, `${k.code} visita ${v}.jsonl`, arquivo('dados', regs));
    feitos[k.code] = marcaDe(f);
    await guardar('feitos', feitos);
    n++;
  }
  /* a chave só é gravada se veio da nuvem: nunca troca um arquivo bom por um vazio */
  if (Object.keys(chave).length) {
    const criado = Object.fromEntries(criancas.map(k => [k.code, k.criado || ''])), h = new Date(), dois = x => String(x).padStart(2, '0');
    await grava(nomes, `nomes ${h.getFullYear()}-${dois(h.getMonth() + 1)}-${dois(h.getDate())}.jsonl`, arquivo('nomes', [
      ...Object.values(chave).map(d => ({ c: 'chave', id: d.code, d, criado: criado[d.code] || '' })),
      ...equipe.map(d => ({ c: 'equipe', id: d.email, d }))]));
  }
  await guardar('ultima', inicio);
  return n;
}
