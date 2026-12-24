/* Instalação no celular, abertura sem internet e aviso de versão nova */
const $ = s => document.querySelector(s);

let convite = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; $('#btnInst').classList.remove('hide'); });
addEventListener('appinstalled', () => { convite = null; $('#btnInst').classList.add('hide'); });
$('#btnInst').addEventListener('click', async () => {
  if (!convite) return;
  convite.prompt();
  await convite.userChoice;
  convite = null; /* o navegador só deixa usar cada convite uma vez */
  $('#btnInst').classList.add('hide');
});

/* pede ao celular para não apagar as fotos que ainda esperam internet */
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator) {
  let recarregar = false;
  const trocar = w => { recarregar = true; w.postMessage('atualizar'); };
  const avisar = w => { $('#novaV').classList.remove('hide'); $('#btnNova').onclick = () => trocar(w); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recarregar) { recarregar = false; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    /* versão nova baixada da última vez: troca já na abertura, antes de alguém começar a trabalhar */
    if (reg.waiting && navigator.serviceWorker.controller) return trocar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); });
    });
  }).catch(e => console.warn('Sem modo offline:', e));
}
