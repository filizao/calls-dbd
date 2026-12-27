# Calls DBD

Site para passar calls de Dead by Daylight: o mapa dividido como o numpad, com salas por código.

```
7 8 9
4 5 6
1 2 3
```

## Colocar no ar (GitHub Pages)

1. Crie um repositório **público** no GitHub.
2. Clique em **Add file > Upload files** e arraste `index.html`, `style.css`, `app.js`, `mapas.js`, `README.md` e a pasta `mapas`.
3. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
4. Em alguns minutos o site abre em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Imagens dos mapas

Coloque imagens vistas de cima na pasta `mapas`. Os nomes exatos estão em `mapas/NOMES.txt`.
Sem imagem, o mapa mostra só a grade numerada. Recorte a imagem rente à borda do mapa,
porque a grade divide a imagem inteira em 9 partes iguais.

Para adicionar um mapa novo do jogo, edite `mapas.js`.

## Referências fixas

Cada posição pode mostrar o que nunca muda de lugar ali (cabana, main, trator). No botão **Referências**,
qualquer pessoa da sala anota e todos recebem. As anotações ficam salvas no navegador de cada um.
Para valer para todo mundo que abrir o site, clique em **Copiar para o mapas.js** e troque o bloco
`const REFERENCIAS = {...};` desse arquivo pelo texto copiado.

## Como usar

- Alguém cria a partida e manda o link ou o código.
- Escolha o que marcar e clique na posição, ou aperte de 1 a 9 no numpad.
- Killer, Tô indo e Ajuda somem sozinhos. Gerador, Totem, Portão e Escotilha ficam até alguém clicar de novo.
- A tela do celular fica acesa enquanto você está na sala. Com economia de bateria, o aparelho pode recusar.
- As calls dos outros são faladas em voz alta. Os atalhos de teclado só funcionam com o site em foco.

## Como funciona

Não há servidor próprio. As mensagens passam por servidores MQTT públicos e gratuitos (EMQX, Mosquitto e HiveMQ),
usados ao mesmo tempo. Eles não têm garantia de funcionamento nem privacidade: use apelidos.
