# Calls DBD

Site para passar calls de Dead by Daylight: o mapa dividido como o numpad, com salas por código.

```
7 8 9
4 5 6
1 2 3
```

## Colocar no ar (GitHub Pages)

1. Crie um repositório **público** no GitHub.
2. Clique em **Add file > Upload files** e arraste `index.html`, `style.css`, `app.js`, `mapas.js`, `marcos.js`, `README.md` e a pasta `mapas`.
3. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
4. Em alguns minutos o site abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Estruturas pré-marcadas

Todos os mapas já vêm com o que nunca muda de lugar (cabana, main, trator, barco). Os dados estão em `marcos.js`.
As posições são aproximadas e os mapas estão girados para a cabana ficar em número alto (7, 8 ou 9).
Conferido nas plantas de [Hens333](https://hens333.com/callouts), KaiserAleex e EagerFace, reunidas no
[DBD Map Overlay](https://github.com/LucaFontanot/dbd-map-overlay). As imagens deles não são usadas aqui.

Para corrigir, use o botão **Referências**: todos da sala recebem, e fica salvo no navegador de cada um.
Para valer para todo mundo que abrir o site, clique em **Copiar para o mapas.js** e troque o bloco
`const REFERENCIAS = {...};` desse arquivo pelo texto copiado.

## Imagens próprias (opcional)

Uma imagem na pasta `mapas`, com o nome que está em `mapas/NOMES.txt`, aparece no lugar das marcas prontas.
Recorte rente à borda do mapa, porque a grade divide a imagem inteira em 9 partes iguais.

## Como usar

- Alguém cria a partida e manda o link ou o código.
- Escolha o que marcar e clique na posição, ou aperte de 1 a 9 no numpad.
- Killer, Tô indo e Ajuda somem sozinhos. Gerador, Totem, Portão e Escotilha ficam até alguém clicar de novo.
- A tela do celular fica acesa enquanto você está na sala. Com economia de bateria, o aparelho pode recusar.
- **Falar call** liga o microfone: diga "killer no 8", "gerador no 4" ou "apaga gerador no 4". Um bipe confirma.
  Testado no Chrome para computador; no Edge não reconheceu nada nos testes. No Chrome recente a fala é reconhecida no próprio aparelho,
  depois de baixar um pacote na primeira vez. Nos outros casos o áudio vai para o serviço do navegador (Google ou Microsoft). Use fone.
- As calls dos outros são faladas em voz alta ("killer no 7"). As suas, não. Para testar o som, desligue e ligue o botão de voz. Os atalhos de teclado só funcionam com o site em foco.

## Como funciona

Não há servidor próprio. As mensagens passam por servidores MQTT públicos e gratuitos (EMQX, Mosquitto e HiveMQ),
usados ao mesmo tempo. Eles não têm garantia de funcionamento nem privacidade: use apelidos.
