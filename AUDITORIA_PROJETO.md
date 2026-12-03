# Midnight Guys — Auditoria Técnica e Estado Atual do Projeto

Este documento mapeia fielmente tudo o que existe hoje no código-fonte de **Midnight Guys**, separando o que está funcional, o que gera ambiguidade, o que já está preparado para futuras expansões e o que está desconectado ou sobrando.

---

## 1. O que já está funcionando no jogo

### Motor, Gráficos e Áudio
- **Arena Top-Down Voxel (`480×270`)**: Renderização pixel art 2.5D em `<canvas>` (`src/game/engine.ts` e `src/game/sprites.ts`), com chão procedural pré-renderizado, sombras ambientais e dithering Bayer 4×4 para iluminação.
- **Áudio Procedural**: Efeitos sonoros gerados em tempo real via Web Audio API (`src/game/audio.ts`), sem dependência de arquivos `.mp3`/`.wav` externos, com botão de silenciar no HUD.
- **Controles Completos**:
  - **1P Solo**: Mouse (mira livre, esquerdo atira, direito faz ação/machado) ou Mira Automática (`ALVO PRÓXIMO`, alcance máximo de `240 px`).
  - **2–4P Co-op Local**: Teclado configurável por jogador + mira automática no alvo mais próximo.
  - **Mobile / Touch**: D-Pad virtual, botões dinâmicos de `MACHADO`, `ATIRAR`, `TOCHA`, `BRASA` e `SOLTAR`.

### Fogueira, Luz, Combustível e Escuridão
- **Combustível (`0` a `100`) e 7 Estágios de Luz**: `Fogo Grande (350px)`, `Sustentável (175px)`, `Fogo Médio (168px)`, `Ligeiro (130px)`, `Pequeno (98px)`, `Brasa (40px)` e `Apagada (18px)`.
- **Queima Dinâmica**: Escala progressivamente com o horário (`1.0x` às `21:00` até `1.75x` às `06:00`) e com a quantidade de jogadores (`+0.25x` por jogador extra).
- **Fogo Apagado (Não é Game Over imediato)**:
  - Visão cai para luz mínima natural (`14 px`); após `0.7s`, jogadores com tocha no bolso a erguem automaticamente (`30 px`).
  - Portões de spawn desaparecem e zumbis emergem diretamente do chão perto dos jogadores.
  - Contagem regressiva de `90s` de derrota por escuridão se nenhum jogador vivo ficar perto da fogueira.
  - Reacendimento instantâneo com **Brasa Rara** (`+25` combustível) ou segurando ação por `5s` com **Tocha acesa** (`+15` combustível).
- **Corte de Árvores e Recursos**:
  - Pinheiros tremem a cada machadada e caem em `2.5s` (`1.5s` com Lenhador), virando toco e dropando **Tronco (`+30`)**.
  - **Galhos (`+8`)** e **Restos (`+8`)** até 3 por jogador; **Brasa Rara (`+15`)** com pulso de luz de `120 px`, dano contínuo e repulsão nos zumbis.
  - **Tocha Portátil (`45s`)**: alternável manualmente (`E`), golpe corpo a corpo incendeia zumbis.

### Modos de Jogo, Interações Co-op e Talentos
- **Tela Inicial**: Botões separados para **Jogar Solo (1P)** e **Jogar Co-op (2–4P)**, além de **Construtor de Nível**, **Cinzas & Conquistas** e **Configurações**.
- **Interações entre Jogadores**:
  - **Tontura corpo a corpo**: golpear aliado perto causa empurrão e `1.0s` de tontura (`0` dano com fogo amigo desligado).
  - **Caído & Reviver**: ao zerar HP no Co-op, o jogador cai; ficar ao lado por `5s` (`1.5s` com Escudeiro) o revive.
  - **Carregar e Sacrificar**: é possível carregar colega caído ou segurar ação por `1.5s` perto da fogueira para sacrificá-lo (`+30` combustível, chama azul por `15s` e explosão de brasa `2x`).
  - **Passar Item (`X`)**: entrega automaticamente a um colega próximo (`<= 34 px`) ou solta no chão.
- **4 Talentos Passivos Opcionais**: `Lenhador`, `Acendedor`, `Batedor` e `Escudeiro` (escolhíveis no lobby Co-op ou aleatórios).
- **7 Modificadores Combináveis (até 3 no Co-op)**: `Noite longa`, `Zumbis rápidos`, `Fogo amigo`, `Só corpo a corpo`, `Escuridão profunda`, `Spawn único` e `Sem tochas`.

### Estrutura da Noite, Construtor de Nível e Meta-progressão
- **Relógio (`21:00` às `06:00`)**: Fases silenciosas (`Anoitecer`, `Meia-noite`, `Madrugada`), marcos a cada 2h aumentando o limite simultâneo (`12 → 18 → 26 → 36 → 50`) e pausas de `8–15s` entre ondas.
- **Construtor de Nível**: Barra lateral esquerda com 14 ferramentas, mover com botão esquerdo, apagar com direito, gerar mapa procedural, limpar tudo, validação mínima (fogueira + 1 player), **Arenas Salvas (Presets)** e **Runs Recentes** no `localStorage`.
- **Pontuação, Premiações, Cinzas e Conquistas**: Placar Co-op completo, 8 prêmios (`MVP`, `Lenhador do ano`, `Ceifador`, `Anjo da guarda`, `Pavio curto`, `Traidor`, `Covarde`, `Ele de novo?`), fórmula de **Cinzas** acumulada localmente e **6 conquistas** rastreadas em tempo real.

---

## 2. O que está ambíguo ou inconsistente

1. **`GAME_BALANCE.md` não é lido em tempo de execução**
   - Os valores de `GAME_BALANCE.md` são apenas uma referência documentada sincronizada manualmente com constantes em `src/game/engine.ts` e `src/game/settings.ts`. Editar o `.md` sozinho **não** altera o jogo sem atualizar o TypeScript.

2. **Pilha de Lenha no Mapa Procedural Padrão**
   - Em turnos anteriores foi pedido remover a pilha de lenha do jogo padrão e deixá-la apenas como item colocável no Modo Build. Porém, `generateProceduralEditorMap()` em `src/game/engine.ts` ainda cria uma `editorWoodpile` por padrão ao gerar um mapa procedural (`{ x: cx + 26, y: cy + 4 }`).

3. **Duas formas de ligar Fogo Amigo (`Configurações` vs `Modificador`)**
   - Existe o botão `FOGO AMIGO` dentro de `Configurações` (sem bônus de Cinzas) **e** o modificador `Fogo amigo` no lobby Co-op (`+25% Cinzas`). Isso gera duplicidade: se o jogador ligar nas Configurações, ele ativa fogo amigo sem ganhar o bônus do modificador.

4. **Fontes Pixel Art no Executável Offline (`.exe`)**
   - O `index.html` e o `src/index.css` ainda carregam `Press Start 2P` e `Silkscreen` por links externos do Google Fonts (`fonts.googleapis.com`). Se o jogo rodar em `.exe` **sem internet**, o Electron vai cair para `Courier New`. É preciso baixar os arquivos `.woff2`/`.ttf` localmente para `public/fonts/` e apontar `@font-face` para eles.

5. **Textos de Arco / Espingarda vs Arma Única Atual**
   - O modificador **Só corpo a corpo** cita "sem arco e espingarda" e a conquista **Colecionador de flechas** cita "manter as 6 flechas iniciais". Como ainda só existe 1 arma de disparo infinito, a conquista hoje testa `0 tiros dados` (fora do modo Só corpo a corpo) e o modificador apenas bloqueia o botão de atirar.

6. **Placar no HUD Solo vs Co-op**
   - Mesmo no modo Solo, a pontuação interna é calculada (para entrar na fórmula de Cinzas no fim da partida), mas o HUD Solo não exibe pontos na tela — o placar só aparece durante a partida no Co-op.

7. **Comportamento visual do modificador `Spawn único` em mapas sem portões manuais**
   - Quando existem portões `zombie_spawn` colocados no editor, `Spawn único` trava em 1 portão e desenha o círculo pulsante só nele. Em mapas procedurais sem marcadores `zombie_spawn`, ele trava em 1 dos 4 cantos da tela, mas não desenha indicador visual na borda desse canto.

---

## 3. O que falta, mas já tem preparo no código

1. **Novos Arquétipos de Zumbis e Chefe (`Alfa`)**
   - `EnemyKind` (`src/game/types.ts`), `NIGHT_MILESTONES` (`src/game/engine.ts`) e `ZOMBIE_SCORE_VALUES` (`src/game/settings.ts`) já reservam todos os tipos:
     - `runner` (Corredor — `15 pts`, marco `23h`)
     - `spitter` (Cuspidor — `20 pts`, marco `01h`)
     - `gnawer` (Roedor de Lenha — `20 pts`, já desenhado e funcional quando colocado manualmente no Construtor, falta liberar no spawner de `01h` se desejado)
     - `brute` (Brutamontes — `60 pts`, marco `03h`)
     - `tracker` (Rastreador — `25 pts`, marco `03h`)
     - `extinguisher` (Apagador — `30 pts`, marco `05h`)
     - `moth` (Mariposa — `25 pts`, marco `05h`)
     - `alpha` (Chefe Alfa — `300 pts`)
   - Hoje `spawnZombie()` cria apenas `kind: 'normal'`.

2. **Eventos Aleatórios da Noite (`Meia-noite` e `Madrugada`)**
   - O sistema já calcula `NightPhaseId` (`dusk`, `midnight`, `dawn_hours`), pronto para disparar eventos aleatórios a partir das `23h` e chefe na `Madrugada`.

3. **Variedade de Armas e Munição Limitada**
   - Já existe reserva lógica para armas distintas (arco com 6 flechas, espingarda, etc.) no modificador `melee_only` e na conquista `arrow_collector`. Falta adicionar seleção/troca de armas e contador de munição no `Player`.

4. **Loja / Desbloqueios Horizontais com Cinzas**
   - O saldo (`totalAshes`) já é ganho, exibido e salvo em `localStorage` (`midnight_guys_meta_v1`), pronto para destravar cosméticos, biomas, modificadores extras ou armas iniciais sem alterar poder bruto.

5. **Empacotamento Desktop Windows (`.exe`)**
   - Os arquivos `electron/main.cjs` e `electron-builder.json` já existem e estão configurados (`dist/**/*` + `electron/**/*`), faltando apenas instalar `electron` / `electron-builder` localmente e rodar o build (com fontes locais em `public/`).

---

## 4. O que não faz sentido no projeto agora ou está desconectado

1. **Dependências não utilizadas no `package.json`**
   - Estão listados `@google/genai`, `express`, `tsx`, `dotenv`, `motion` e `@types/express`, mas o jogo é 100% client-side (React + Canvas + Web Audio + localStorage) e **não usa** servidor Express, animações Framer Motion nem chamadas de IA.

2. **Plugin `copy-unbundled-src-assets` em `vite.config.ts`**
   - Procura e copia `src/assets` no build, mas essa pasta não existe no projeto.

3. **Nome divergente em `metadata.json`**
   - `metadata.json` ainda usa `"name": "Fogueira 06AM"` e declara `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`, enquanto todo o resto do jogo (`App.tsx`, `index.html`, `package.json`, `electron-builder.json`) se chama **Midnight Guys** e não usa API do Gemini.

4. **Pilha de Lenha no Gerador Procedural**
   - Como citado acima, gera uma pilha de lenha padrão no centro mesmo após o sistema de pilha de lenha ter sido movido para item opcional do Modo Build.

---

## 5. Como funciona a edição local (em casa) vs IA

- **Alterar `GAME_BALANCE.md` sozinho NÃO muda o jogo automaticamente** quando você baixa o projeto para rodar em casa, porque o navegador/Vite lê os arquivos `.ts` (`src/game/engine.ts` e `src/game/settings.ts`), não o Markdown.
- **Você não depende da IA para alterar o projeto em casa**: se baixar o código, pode editar os números e regras manualmente no código (ou, se quiser no futuro, podemos transformar os valores numéricos em um único arquivo `src/game/balance.ts` ou `public/balance.json` super simples de editar sem mexer na lógica do motor).
