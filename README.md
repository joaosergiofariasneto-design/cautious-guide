# Sorriso Saudável – rotina de triagem (teste)

Site de teste: cadastro (PC), fotos ao vivo com a câmera do celular e laudo.
Dados no Firebase (projeto sorriso-saudavel-528ce). Usar só dados de teste.

## App no celular Android

O site é instalável: no Chrome do celular, abrir o endereço e tocar em "Instalar o app neste aparelho" (ou menu ⋮ > Instalar app). Depois da primeira abertura com internet, o app abre também sem sinal.

Ao mudar qualquer arquivo do app, aumente `VERSAO` em `sw.js`; sem isso, os aparelhos continuam com a versão antiga.

## Lista de crianças atendidas

Aba Lista: junta sozinha as visitas com fotos enviadas para laudo, com filtro por escola, turma e data. Imprime (ou salva em PDF) e baixa planilha. Leva nomes: nunca coloque esses arquivos neste repositório.

## Cópia de segurança

Aba 5. Equipe (só administrador) > "Baixar cópia completa". Baixa dois arquivos para o computador: DADOS (só com o código) e NOMES (confidencial). Nunca coloque esses arquivos neste repositório. "Recuperar o que falta" põe de volta só o que não está mais na nuvem.

Cópia automática: o administrador escolhe uma pasta do PC uma vez (Chrome ou Edge). Às 18h, ou na próxima abertura do app nesse PC, o app grava ali só o que mudou: um arquivo por criança e visita em DADOS, e a chave do dia em NOMES CONFIDENCIAL.
