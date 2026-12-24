# Sorriso Saudável – rotina de triagem (teste)

Site de teste: cadastro (PC), fotos ao vivo com a câmera do celular e laudo.
Dados no Firebase (projeto sorriso-saudavel-528ce). Usar só dados de teste.

## App no celular Android

O site é instalável: no Chrome do celular, abrir o endereço e tocar em "Instalar o app neste aparelho" (ou menu ⋮ > Instalar app). Depois da primeira abertura com internet, o app abre também sem sinal.

Ao mudar qualquer arquivo do app, aumente `VERSAO` em `sw.js`; sem isso, os aparelhos continuam com a versão antiga.

## Cópia de segurança

Aba 5. Equipe (só administrador) > "Baixar cópia completa". Baixa dois arquivos para o computador: DADOS (só com o código) e NOMES (confidencial). Nunca coloque esses arquivos neste repositório. "Recuperar o que falta" põe de volta só o que não está mais na nuvem.

Cópia automática: o administrador escolhe uma pasta do PC uma vez (Chrome ou Edge). Às 18h, ou na próxima abertura do app nesse PC, o app grava ali só o que mudou: um arquivo por criança e visita em DADOS, e a chave do dia em NOMES CONFIDENCIAL.

## Bloqueio da tela

`trava.js`: depois de 5 minutos parado, o app pede o PIN ou a digital daquele aparelho. É uma cortina: envio de fotos e cópia automática continuam por baixo. PIN esquecido: o administrador toca em "Liberar novo PIN" na aba 5. Equipe. `ia.html` não tem bloqueio, para não parar a rotina de laudos.

Administrador é só o e-mail dono, definido em `firestore.rules`. O e-mail real fica apenas no console do Firebase, nunca neste repositório. Mudou as regras? Publique também no console.
