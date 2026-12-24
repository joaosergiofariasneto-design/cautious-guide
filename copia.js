/* Cópia de segurança: baixa tudo o que está na nuvem para o computador e, se um dia faltar algo, põe de volta.
   São dois arquivos, porque a chave com os nomes nunca anda junto com as fichas:
   - DADOS: fichas, visitas, laudos e fotos, só com o código CP;
   - NOMES (confidencial): a chave código → nome e a equipe.
   Cada arquivo é texto com um registro por linha. A última linha traz o total: sem ela, o arquivo está incompleto. */
import { collection, doc, setDoc, getDocFromServer, getDocsFromServer, query, orderBy, documentId, startAfter, limit } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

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
