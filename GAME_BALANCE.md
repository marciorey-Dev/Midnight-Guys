# Midnight Guys - Matriz de Balanceamento e Ajustes do Jogo

Edite qualquer valor numérico abaixo para rebalancear a mecânica do jogo instantaneamente.

## 1. Dimensões do Mapa e Arena
- **Largura da Arena (px)**: `480`
- **Altura da Arena (px)**: `270`
- **Margem de Borda (px)**: `16`
- **Estrutura Procedural Padrão**: Fogueira no centro, Pilha de Lenha ao lado (`+26, +4`), anel de árvores (pinheiros) nas bordas e geração procedural de pedras, tocos, arbustos e itens a cada partida.

## 2. Estatísticas do Jogador, Arma, Machado e Tocha
- **Velocidade Base do Jogador (px/s)**: `88`
- **Redução de Velocidade ao Carregar Tronco ou Jogador Caído**: `30%` (velocidade efetiva: `61.6 px/s`, impede atirar)
- **HP Máximo**: `5`
- **Dano da Arma**: `1`
- **Duração do Recarregamento (segundos)**: `1.0`
- **Duração da Invulnerabilidade após Dano (segundos)**: `1.1`
- **Velocidade do Projétil (px/s)**: `380`
- **Alcance Máximo da Bala / Mira Automática (px)**: `240`
- **Tempo para Cortar Árvore com Machado (segundos)**: `2.5` (5 machadadas de `0.5s`)
- **Tocha Portátil (Item de Bolso)**:
  - **Duração**: `45 segundos`
  - **Raio de Luz**: `30 px` (`~14 px` de visão mínima natural no breu sem tocha)
  - **Ataque com Tocha**: `1` de dano + ignição por `3.0 segundos` (`1` de dano/s)
  - **Atraso ao Apagar a Fogueira**: Tochas no bolso são erguidas automaticamente `0.7s` após a fogueira apagar
- **Controle de Ação (Machado / Tocha / Corpo a Corpo / Carregar Caído / Reacender / Sacrificar)**: Botão direito do mouse (modo mira livre) ou tecla configurável próxima ao tiro (`C` no J1)
- **Botão da Tocha Portátil**: Tecla configurável (`E` no J1) ou botão de toque no celular
- **Botão de Soltar / Passar Item**: Tecla configurável (`X` no J1) ou botão `SOLTAR` no celular

## 3. Fogueira, Combustível, Escuridão e Estágios de Luz (0 a 100)
- **Combustível Máximo da Fogueira**: `100`
- **Consumo Base de Combustível**: `1.0 unidade/segundo` no início da noite (`21:00`)
- **Aceleração de Queima pelo Tempo de Jogo**: Sobe progressivamente de `1.0x` (às `21:00`) até `1.75x` (às `06:00`)
- **Ajuste de Consumo por Jogador**: `+0.25 unidade/segundo` por jogador adicional (`1.0x` em 1P, `1.25x` em 2P, `1.5x` em 3P, `1.75x` em 4P)
- **Estágios do Fogo e Raio de Luz (pixels base da arena)**:
  - **Fogo Grande** (`81 a 100`): raio `350 px`
  - **Fogo Sustentável** (`71 a 80`): raio `175 px`
  - **Fogo Médio** (`51 a 70`): raio `168 px`
  - **Fogo Ligeiro** (`41 a 50`): raio `130 px`
  - **Fogo Pequeno** (`16 a 40`): raio `98 px`
  - **Brasa** (`1 a 15`): raio `40 px`
  - **Apagada** (`0`): raio `18 px` (escuridão real, emite apenas o suficiente para localizar a fogueira)
- **Fogo Apagado (Não é Game Over imediato)**:
  - **Portões de Spawn**: Ocultos quando apagada; zumbis passam a surgir do chão em pontos aleatórios perto dos jogadores
  - **Reacender com Brasa Rara**: Reacende instantaneamente com `25` de combustível
  - **Reacender com Tocha Acesa**: Interagir segurando ação por `5.0 segundos` junto à fogueira reacende com `15` de combustível
  - **Limite de Derrota por Escuridão Prolongada**: `90 segundos` com a fogueira apagada sem nenhum jogador vivo próximo a ela

## 4. Tipos de Combustível e Pilha de Lenha
- **Galho** (`branch`): `+8` de combustível. Rápido de coletar do chão. Carrega até `3` por vez.
- **Restos de Zumbi** (`drop`): `+8` de combustível (ocupa espaço de galho rápido, até `3`).
- **Tronco** (`trunk`): `+30` de combustível. Obtido cortando árvores com machado (`2.5s`, ou `1.5s` com Lenhador) ou em bordas expostas do mapa. Carrega `1` por vez (`2` com Lenhador, caminhando devagar), impede atirar e reduz a velocidade em `30%`.
- **Brasa Rara** (`ember`): `+15` de combustível (`25` se usada para reacender fogueira apagada) e **Explosão de Luz**:
  - Raio do pulso: `120 px`
  - Dano contínuo de fogo nos zumbis: `3.0 segundos` (`1` de dano por segundo)
  - Repulsão nos zumbis: `4.0 segundos`
  - Pode ser guardada no bolso para uso de emergência (tecla `Q`).
- **Pilha de Lenha**: Fica ao lado da fogueira (também editável no Modo Build). Capacidade de reserva de `60` unidades.

## 5. Interações entre Jogadores, Queda, Reviver, Sacrifício e Talentos
- **Derrubar / Tontura com Corpo a Corpo**: Golpear com machado ou tocha perto de um aliado (`24 px`) aplica empurrão e **tontura de `1.0 segundo`**:
  - **Fogo Amigo Desligado (padrão)**: `0` de dano, apenas empurrão e `1.0s` de tontura.
  - **Fogo Amigo Ligado (configurável)**: `1` de dano + `1.0s` de tontura.
- **Passar Item**: Pressionar `Soltar` (`X` no J1) perto de um colega (`<= 34 px`) entrega o item automaticamente ao inventário dele; se não houver ninguém elegível por perto, o item cai no chão (com `0.85s` de proteção contra recoleta do próprio jogador).
- **Estado Caído (`0 HP` no Co-op)**: O jogador cai no chão em vez de morrer imediatamente (enquanto houver pelo menos 1 aliado vivo).
- **Reviver Aliado**: Ficar ao lado do jogador caído por `5.0 segundos` (`1.5s` com Escudeiro) restaura até `3 HP`.
- **Carregar e Sacrificar na Fogueira**: Apertar ação ao lado do caído longe do fogo o carrega nas costas; **segurar interagir por `1.5 segundos` sobre um colega caído perto da fogueira** (ou carregando-o junto ao fogo) o joga na fogueira:
  - Elimina o jogador sacrificado da partida.
  - Ativa o efeito da **Brasa Rara em 2x**: raio de `240 px`, dano dobrado (`2` de dano imediato + `2` de dano por segundo durante `3.0s`) e repulsão nos zumbis.
  - Adiciona `+30` de combustível e deixa a **chama azul por 15 segundos**.
- **Talentos Passivos Leves (Opcional nas Configurações; escolha ou sorteio no Lobby)**:
  - **Lenhador**: Corta árvores `40%` mais rápido (`1.5s`) e carrega até `2` troncos (com 2 troncos, anda devagar a `45%` da velocidade sem poder correr/atirar).
  - **Acendedor**: Cada combustível dá `+15%` de fogo e a tocha dura `+30%` (`58.5s`).
  - **Batedor**: `+10%` de velocidade (`96.8 px/s`) e enxerga silhuetas/olhos de zumbis `+20 px` mais longe no escuro.
  - **Escudeiro**: Revive aliados em `1.5s` e inicia com `+1` coração de vida máxima (`6 HP`).
- **Vitória (06:00)**: Basta ao menos 1 jogador vivo (ou revivido) às `06:00` — o amanhecer queima os zumbis restantes, mesmo com fogueira apagada e aliados caídos.
- **Derrota**: Todos os jogadores caídos sem revive possível ou todos eliminados (ou limite de 90s na escuridão abandonada).

## 6. Economia e Itens
- **Intervalo de Surgimento Natural de Galhos (segundos)**: `14.0`
- **Máximo de Galhos Naturais no Chão**: `5`
- **Chance de Drop de Restos de Zumbi**: `0.30`
- **Chance de Drop de Brasa Rara**: `0.08` (ou surgimento periódico raro a cada `52s`)
- **Chance de Drop / Surgimento de Tocha**: `0.06` (ou surgimento periódico a cada `42s`)
- **Tempo de Desaparecimento de Itens (segundos)**: `30` a `55`

## 7. Estrutura da Noite, Fases, Marcos e Ondas (21:00 às 06:00)
- **Formato do Relógio**: 24 horas (`21:00` até `06:00`), avançando hora em hora (`60s` reais por hora na duração padrão de `9 min`).
- **Fases da Noite**:
  - **Anoitecer** (`21:00` às `23:00`): onda leve, aprendizado de portões, tom calmo.
  - **Meia-noite** (`23:00` às `03:00`): ondas escalam, primeiros zumbis especiais, eventos aleatórios começam.
  - **Madrugada** (`03:00` às `06:00`): caos generalizado, número máximo de zumbis, chefe possível, amanhecer como alívio.
- **Marcos a Cada Duas Horas (Tipos Reservados + Limite Simultâneo)**:
  - **21h**: Comum (`normal`). Máximo simultâneo: `12`
  - **23h**: + Corredor (`runner`, reservado). Máximo simultâneo: `18`
  - **01h**: + Cuspidor (`spitter`, reservado) e Roedor de Lenha (`gnawer`, reservado). Máximo simultâneo: `26`
  - **03h**: + Brutamontes (`brute`, reservado) e Rastreador (`tracker`, reservado). Máximo simultâneo: `36`
  - **05h**: + Apagador (`extinguisher`, reservado) e Mariposa (`moth`, reservado). Máximo simultâneo: `50` (Caos final)
- **Diretor de Ondas e Hordas**:
  - Cada onda possui `3` a `4` hordas sequenciais dimensionadas pelo marco atual.
  - Pausa entre ondas: `8` a `15 segundos` para respirar e coletar, exibindo o indicador de hordas concluídas com fade-in/fade-out.

## 8. Duração da Partida
- **Opções de Duração Padrão (Minutos)**: `3`, `6`, `9` (padrão: `60s` reais por hora), `12`, `15`

## 9. Modos de Jogo e Modificadores de Partida (Co-op)
- **Solo**: `1` jogador diretamente na tela inicial (sem modificadores nem talentos).
- **Co-op Local (modo principal)**: `2` a `4` jogadores, todo o ritmo é balanceado em torno dele, com acesso a Talentos passivos e até **3 Modificadores combináveis**.
- **Modificadores Combináveis (máximo 3 por partida, cada um soma bônus de Cinzas)**:
  - **Noite longa** (`+20%` Cinzas): `90s` reais por hora de jogo (`810s` no total).
  - **Zumbis rápidos** (`+20%` Cinzas): `+25%` de velocidade para todos os zumbis.
  - **Fogo amigo** (`+25%` Cinzas): ataques diretos (tiros e golpes corpo a corpo) causam dano em aliados.
  - **Só corpo a corpo** (`+35%` Cinzas): sem arco/espingarda/tiros; apenas combate corpo a corpo (machado e tocha).
  - **Escuridão profunda** (`+25%` Cinzas): todos os raios de luz reduzidos em `40%` (`0.6x`).
  - **Spawn único** (`+20%` Cinzas): apenas `1` ponto de spawn ativo com hordas `45%` maiores (`1.45x`).
  - **Sem tochas** (`+40%` Cinzas): tochas portáteis não existem na partida; reacender a fogueira só é possível com Brasa rara.

## 10. Pontuação Individual e Premiações (Co-op)
- **Pontos por Zumbi Morto**:
  - Comum (`normal`): `10`
  - Corredor (`runner`): `15`
  - Cuspidor (`spitter`) / Roedor (`gnawer`): `20`
  - Rastreador (`tracker`) / Mariposa (`moth`): `25`
  - Apagador (`extinguisher`): `30`
  - Brutamontes (`brute`): `60`
  - Alfa (`alpha`): `300`
- **Outras Ações de Pontuação**:
  - **Combustível entregue na fogueira**: `+2` pontos por unidade
  - **Reviver colega**: `+50` pontos
  - **Resgatar fogueira (reacender do apagamento)**: `+150` pontos
  - **Derrubado**: `-20` pontos
  - **Fogo amigo letal**: `-50` pontos
- **Premiações da Tela Final**:
  - **MVP**: maior pontuação da partida
  - **Lenhador do ano**: mais combustível entregue na fogueira
  - **Ceifador**: mais zumbis eliminados
  - **Anjo da guarda**: mais colegas revividos
  - **Pavio curto**: quem estava mais próximo quando a fogueira apagou
  - **Traidor**: quem mais sacrificou colegas ou causou fogo amigo
  - **Covarde**: mais tempo parado perto da fogueira sem coletar/trabalhar
  - **Ele de novo?**: mais vezes derrubado

## 11. Cinzas (Moeda de Meta-progressão Horizontal)
- **Fórmula por Partida**: `floor((10 * horasSobrevividas + (vitoria ? 50 : 0) + floor(pontuacao / 20)) * multiplicadorModificadores)`
- **Uso**: Acumuladas localmente para futuros desbloqueios horizontais (cosméticos, armas alternativas, biomas, modificadores e inícios alternativos), sem upgrades numéricos permanentes de poder.

## 12. Conquistas
- **Pirômano**: Sobreviver ao amanhecer sem nunca alimentar a fogueira acima do estágio pequeno (`<= 40`).
- **No escuro**: Vencer com a fogueira apagada por mais de `2` horas de jogo.
- **Sacrifício necessário**: Vencer uma partida após sacrificar um colega na fogueira.
- **Colecionador de flechas**: Terminar vitorioso mantendo os `6` disparos iniciais (`0` tiros dados, sem usar o modificador Só corpo a corpo).
- **Madeira solidária**: Entregar `100` unidades de combustível numa partida.
- **Sem machado**: Vencer sem cortar nenhuma árvore.
