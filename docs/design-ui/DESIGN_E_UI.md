# Guia de Design, Estilo Visual e Organização de UI — Midnight Guys

Este documento descreve a identidade visual, as escolhas artísticas, a tipografia, a paleta de cores e a arquitetura completa das telas e menus de **Midnight Guys**. Todas as capturas de tela referenciadas aqui estão nesta mesma pasta (`docs/design-ui/`).

---

## 1. Filosofia e Escolha do Design do Jogo

O design de **Midnight Guys** nasce diretamente da sua premissa central: **sobreviver juntos em volta de uma fogueira durante uma noite inteira na floresta, das 21:00 até as 06:00**.

Cada decisão visual e de interface foi tomada em linguagem natural buscando equilibrar **atmosfera de suspense**, **leitura instantânea em combate** e **charme retrô 16-bit**:

1. **Contraste Térmico (Frio da Floresta vs. Calor da Fogueira)**
   - A floresta usa verdes escuros e dessaturados (`#101a12` a `#263d23`) e a interface usa tons profundos de azul-ardósia noturno (`#05070a`, `#12151e`, `#181c26`).
   - Tudo o que representa vida, proteção, foco e ação principal brilha em tons quentes: laranja-brasa (`#d9531e`), dourado-fogueira (`#ffcf70`), âmbar (`#ffaa33`) e vermelho-coração (`#d9383a`).
   - Esse contraste garante que o olho do jogador identifique imediatamente o que é seguro (centro iluminado) e onde está o perigo (bordas escuras).

2. **Estética Voxel / Pixel Art 2.5D Top-Down**
   - Os elementos da arena são construídos como prismas 2.5D em pixel art (`drawVoxel`), com face superior iluminada e face frontal extrudada ao sul, além de terreno com *dithering* ordenado Bayer 4×4 e iluminação circular pixelada.
   - Na UI em HTML/Tailwind, o mesmo rigor geométrico foi mantido: **bordas retas de 2px, zero cantos arredondados e zero botões em formato de pílula**, criando unidade perfeita entre o *canvas* do jogo e os menus.

3. **Minimalismo Progressivo no HUD**
   - Em jogos de sobrevivência com escuridão dinâmica, uma interface poluída quebra a tensão. Por isso, o HUD padrão exibe **apenas o essencial**: corações de vida no canto superior esquerdo, o relógio da noite no canto superior direito e feedback flutuante rápido (ícone + quantidade) ao coletar itens ou alimentar a fogueira.
   - Jogadores que preferem telemetria detalhada (nível exato da fogueira, reserva da pilha de lenha, inventário e pontuação) podem ativar o modo **Completo**, enquanto quem busca imersão total pode usar o modo **Mínimo**.

4. **Navegação Universal (Mouse, Teclado e Controle)**
   - Todas as telas modais usam escopo de foco espacial (`.ui-focusable` com `data-nav-scope="active"`), permitindo navegar pelos menus com setas, `Enter`/`Space`, D-pad ou analógico do controle sem depender exclusivamente do mouse.
   - Os botões principais têm feedback tátil em estilo arcade (`.pixel-btn`), simulando o afundamento físico de uma tecla ao clicar.

---

## 2. Tipografia e Hierarquia de Fontes

O jogo utiliza **duas fontes pixeladas complementares** carregadas localmente via `@fontsource` (garantindo renderização imediata e fiel mesmo offline):

| Papel Tipográfico | Classe CSS | Família Principal | Fallbacks | Onde é Usada |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Impacto** | `.font-pixel-display` | `'Press Start 2P'` | `'Courier New', monospace` | Título **MIDNIGHT GUYS**, cabeçalhos de modais, botões primários (`JOGAR SOLO`, `JOGAR CO-OP`, `JOGAR AGORA`), relógio (`21:00`), badges (`P1..P4`), placar e títulos de fim de jogo. |
| **Interface / Leitura** | `.font-pixel-ui` | `'Silkscreen'` | `'Courier New', monospace` | Labels, descrições, botões secundários (`Opções`, `SAIR`, `VOLTAR`), checkboxes do editor, dicas de atalho e listas com `font-variant-numeric: tabular-nums` para alinhar números perfeitamente. |

**Por que essa dupla funciona?**
`Press Start 2P` tem peso geométrico largo e forte presença retrô para palavras curtas e números grandes, mas cansa em textos longos. `Silkscreen` foi desenhada especificamente para leitura nítida em tamanhos pequenos (`8px` a `13px`), mantendo a estética pixelada sem sacrificar a legibilidade.

---

## 3. Estilo Visual e Componentes de UI

- **Renderização Nítida (`.pixel-canvas`)**: aplica `image-rendering: pixelated; crisp-edges` em todos os canvas, miniaturas de arenas e retratos de personagens.
- **Caixas com Bisel 16-bit (`.pixel-box`)**: usam `box-shadow` em camadas (`inset -2px -2px #12151f`, `inset 2px 2px #3a4056`, sombra externa `0 4px 0 rgba(0,0,0,0.75)`), dando sensação de janela elevada com borda iluminada no topo/esquerda e sombra na base/direita.
- **Botão Primário Tátil (`.pixel-btn`)**: combina fundo `#d9531e` com bisel interno claro (`#ffaa5e`), sombra inferior (`#8f3410`) e base projetada (`#260d04`). Ao pressionar (`:active`), o botão desce `2px` e reduz a sombra.
- **Animações Suaves sem Perder o Ritmo Retrô**:
  - `animate-float`: flutuação suave no título principal (`translateY(0 -> -6px)` em `3s`).
  - `animate-slide-up`: entrada dramática de baixo para cima (`460ms`) na tela de Fim de Jogo / Amanhecer.
  - `animate-darken-backdrop`: escurecimento gradual do fundo (`rgba(0,0,0,0)` para `rgba(0,0,0,0.58)`) ao encerrar a partida.

---

## 4. Paleta de Cores Completa

### 4.1 Superfícies, Fundos e Bordas de UI
| Uso | Hex | Descrição Visual |
| :--- | :--- | :--- |
| Fundo Raiz / Viewport | `#05070a` | Preto-azulado profundo (breu noturno) |
| Painel / Modal Principal | `#181c26` | Ardósia escura padrão de todas as janelas |
| Subpainel / Cards Internos | `#12151e` | Ardósia ainda mais escura para contraste de seções |
| Inputs de Texto | `#0e1017` / `#0a0c12` | Campo escuro com foco em `#ffcf70` |
| Borda Padrão / Divisores | `#2a3040` / `#32384b` | Cinza-azulado discreto para separar blocos |
| Texto Principal | `#f5efe0` / `#fff8e7` | Branco-creme quente (mais confortável que `#ffffff` puro) |
| Texto Secundário / Apoio | `#ded6c3` / `#b8b2a2` / `#9fa6b8` | Creme suave e cinza-lavanda para rótulos e subtítulos |

### 4.2 Acentos, Ações e Estados Funcionais
| Função | Cor Principal | Borda / Realce | Onde Aparece |
| :--- | :--- | :--- | :--- |
| **Ação Primária / Fogo** | `#d9531e` | `#ffaa5e` / `#8f3410` | `JOGAR SOLO`, `JOGAR AGORA`, aba ativa, botão `ATIRAR` mobile |
| **Modo Co-op** | `#244c7a` | `#6ea8f0` | `JOGAR CO-OP`, seleção de `2P/3P/4P`, título Co-op |
| **Destaque Dourado / Foco** | `#ffcf70` / `#ffd466` | `#ffaa33` | Título do jogo, cabeçalhos, foco de teclado/controle, `PTS` |
| **Editor / Procedural / Sucesso** | `#18261e` / `#183825` | `#2b4737` / `#52b878` | Botão `Editor`, `GERAR` seed, `ARENAS SALVAS`, indicadores `LIGADO` |
| **Texto Verde Suave** | `#86d49c` / `#9ef0bc` | — | Labels do Editor, controles conectados, FPS |
| **Perigo / Sair / Alerta** | `#381914` / `#9c2a2a` | `#e05248` / `#ff6b6b` | `SAIR`, `FIM DE JOGO`, `FOGO AMIGO`, lixeira/apagar, vida |
| **Chama Azul / Relógio Vitória** | `#47c8ff` | `#7ce0ff` | Barra de Chama Azul da fogueira e destaque de horário |

### 4.3 Cores dos 4 Personagens Jogáveis (Multiplayer e Solo)
Cada personagem possui cor temática aplicada no chapéu/roupa em voxel, no indicador `P1..P4`, no placar e nos diagramas de controles:

| Jogador Padrão | Nome & Arquétipo | Cor UI (`uiHex`) | Chapéu |
| :--- | :--- | :--- | :--- |
| **P1** | **MATEUS** · Guarda | `#e0533c` (Vermelho-brasa) | Boné (`cap`) |
| **P2** | **LUCAS** · Vigia | `#4f94f0` (Azul-celeste) | Gorro (`beanie`) |
| **P3** | **CLARA** · Exploradora | `#4ec472` (Verde-pinho) | Capuz (`hood`) |
| **P4** | **BRUNO** · Lenhador | `#f0b848` (Dourado-âmbar) | Chapéu Ranger (`ranger`) |

### 4.4 Paleta Orgânica do Cenário (Terreno Procedural)
- **Cinzas da Fogueira**: `#221916` → `#2c211c`
- **Terra Batida do Acampamento**: `#2b1e17` → `#36261c` → `#402e22`
- **Transição Florestal**: `#1b2719` → `#202e1d` → `#2c291d`
- **Mata Escura e Musgo**: `#101a12` → `#142016` → `#182619` → `#213320` → `#263d23`

---

## 5. Organização de Todas as Telas e Menus (com Prints)

### 5.1 Tela Inicial (`01_tela_inicial.png`)
A tela inicial roda sobre uma arena viva em tempo real com a fogueira central acesa. A hierarquia foi pensada para levar o jogador direto à ação com o menor atrito possível:
- **Centro (Prioridade Máxima)**: Título animado **MIDNIGHT GUYS** em `Press Start 2P` dourado, seguido pelos dois botões principais ampliados: **JOGAR SOLO** (laranja fogo) e **JOGAR CO-OP** (azul cooperativo).
- **Centro Inferior (Secundários Compactos)**: logo abaixo dos modos principais, em largura ligeiramente menor, ficam **Opções** e **SAIR**.
- **Canto Inferior Esquerdo**: créditos discretos (`V1.0.0 • Márcio Rey © 2026`).
- **Canto Inferior Direito**: botão **Editor** em verde-floresta com ícone de engrenagem em pixel art, dando acesso rápido ao Construtor de Níveis sem competir visualmente com os botões de jogar.

![Tela Inicial](./01_tela_inicial.png)

---

### 5.2 Preparação de Partida — Solo e Co-op (`02_nova_partida_solo.png` e `03_nova_partida_coop.png`)
Um único modal unificado organiza toda a configuração pré-jogo de forma clara:
- **Cabeçalho**: título contextual (`NOVA PARTIDA · SOLO`, `NOVA PARTIDA · CO-OP` ou `JOGAR NÍVEL PERSONALIZADO`) junto aos botões **VOLTAR** e **JOGAR** no topo (facilitando iniciar imediatamente).
- **Linha Exclusiva Co-op** *(tela 03)*: seletor rápido de quantidade de jogadores (**2P**, **3P**, **4P**) e alternador de **FOGO AMIGO** (`LIGADO` com dano + tontura ou `DESLIGADO`).
- **4 Cards Verticais de Personagens**: mostram o retrato voxel renderizado em tempo real, nome, arquétipo e badge `P1..P4`. No Co-op, personagens escolhidos por outros jogadores ficam bloqueados em escala de cinza para evitar duplicidade.
- **Cenário e Duração**: seletor de cenário (`FLORESTA NOTURNA` com selo `EM BREVE`) e duração da noite (`3m`, `6m`, `9m`, `12m`, `15m`).
- **Seed do Mapa**: campo editável com botões **COLAR** e **GERAR** (com ícone de dado), seguido pelo botão de destaque **JOGAR AGORA** na base.

![Nova Partida Solo](./02_nova_partida_solo.png)

![Nova Partida Co-op](./03_nova_partida_coop.png)

---

### 5.3 Menu de Opções (4 Abas Modernas)

Para evitar uma lista vertical longa e confusa, as configurações foram divididas em **4 abas principais** (`GERAL`, `VÍDEO`, `ÁUDIO`, `CONTROLES`), acompanhadas de um cabeçalho fixo com **RESTAURAR PADRÃO** e rodapé fixo com **PRONTO**.

#### Aba Geral (`04_opcoes_geral.png`)
- **HUD NA TELA**: escolha entre **PADRÃO** (corações, relógio e texto rápido ao coletar/alimentar), **COMPLETO** (adiciona barra da fogueira, pilha de lenha, inventário e pontuação) e **MÍNIMO** (apenas corações e relógio).
- **MIRA**: alterna entre **MOUSE** (mira livre no cursor) e **ALVO PRÓXIMO** (mira automática no zumbi mais próximo).
- **SENSAÇÃO E RESPOSTA**: botões independentes para **TREMOR DE TELA** e **VIBRAÇÃO (CONTROLE)**.

![Opções - Geral](./04_opcoes_geral.png)

#### Aba Vídeo (`05_opcoes_video.png`)
- **TELA E EXIBIÇÃO**: alternadores para **TELA CHEIA** e **CONTADOR FPS**.
- **OPÇÕES GRÁFICAS EXPERIMENTAIS**: área reservada para recursos futuros (**CONTORNO PIXEL** e **V-SYNC**) com marcação clara `(EM BREVE)`.

![Opções - Vídeo](./05_opcoes_video.png)

#### Aba Áudio (`06_opcoes_audio.png`)
- Botão rápido de **SOM: ATIVO / MUDO** no topo do painel.
- Sliders independentes de **MÚSICA DO JOGO** e **EFEITOS SONOROS** com porcentagem numérica alinhada à direita.

![Opções - Áudio](./06_opcoes_audio.png)

#### Aba Controles — Teclado e Controle (`07_opcoes_controles_teclado.png` e `08_opcoes_controles_gamepad.png`)
Projetada para suportar **múltiplos dispositivos combinados** (Teclado + Controles ou Só Controles, compatível com Xbox, PlayStation e controles genéricos):
- **Barra de Detecção & Presets**: exibe quantos controles estão conectados e oferece 3 atalhos rápidos (`TECLADO + CONTROLES`, `SÓ CONTROLES`, `AMBOS (AUTO)`).
- **Seletor de Jogador (`P1..P4`)**: cada card mostra a cor do personagem e o modo atual (`AMBOS · C1`, `TECLADO`, `CONTR. C2`, etc.).
- **Dispositivo e Porta**: permite escolher individualmente por jogador se ele usa `AMBOS`, `TECLADO` ou `CONTROLE`, além da porta `C1..C4`.
- **Sub-aba Teclas (`07`)**: 9 ações (`Cima`, `Baixo`, `Esq`, `Dir`, `Atirar`, `Ação`, `Brasa`, `Tocha`, `Soltar`) agrupadas de forma ergonômica e com bloqueio automático de teclas repetidas entre jogadores. Abaixo, o **Diagrama Visual do Teclado (somente leitura)** sinaliza em ciano as 4 teclas de movimento, na cor do jogador selecionado as 5 teclas de ação (com setas organizadas sem cruzar teclas) e exibe mini-badges `P2/P3/P4` nos demais jogadores.
- **Sub-aba Botões do Controle (`08`)**: permite alternar o padrão de ícones (`AUTO`, `XBOX`, `PS`, `GEN`), ajustar a **Zona Morta Analógico**, remapear 6 ações (`Atirar`, `Ação`, `Brasa`, `Tocha`, `Soltar`, `Pausar`) e visualizar o **Diagrama SVG do Controle** em tempo real.

![Opções - Controles Teclado](./07_opcoes_controles_teclado.png)

![Opções - Controles Gamepad](./08_opcoes_controles_gamepad.png)

---

### 5.4 Editor de Níveis / Modo Build (`09_editor_de_niveis.png` e `10_arenas_salvas.png`)

O Construtor foi organizado no padrão de ferramentas criativas (barra lateral à esquerda + barra de ações no topo + área de edição livre):
- **Barra Lateral Esquerda**:
  - Botão **ARENAS SALVAS** no topo.
  - **Paleta de Elementos (3 Colunas)**: reúne os 13 elementos colocáveis com prévia real do sprite voxel (*Fogueira, Pilha, Jogador, Spawn Z, Roedor, Pinheiro, Rocha, Toco, Arbusto, Galho, Tronco, Brasa, Tocha*).
  - **Card Informativo**: mostra o nome da ferramenta ativa e os atalhos de clique (`Esq: coloca/arrasta · Dir/Del: apaga`).
  - **SEED DO MAPA**: campo de texto com botão único **GERAR** (ícone de dado).
  - **MODOS PADRÃO NO JOGO**: logo abaixo da seed, permite ligar/desligar **Drop de zumbis** e **Geração de itens (todos)** ou configurar individualmente **Brasas**, **Resto de zumbi**, **Galho**, **Tronco** e **Drop das árvores**.
- **Barra Superior Flutuante**: campo `Nome da arena...`, botão **SALVAR** (ou `ATUALIZAR`), botão **MOVER** posicionado exatamente ao lado de Salvar, botões de **Desfazer**, **Refazer**, **Limpar Tudo** e o botão de destaque **JOGAR NÍVEL**.
- **Cursor Dinâmico na Arena**: ao selecionar qualquer elemento colocável (como *Pinheiro* na captura `09`), o cursor do mouse dentro da arena se transforma no próprio sprite do elemento acompanhado de um retículo discreto, permitindo saber visualmente o que está sendo posicionado sem precisar olhar de volta para o menu.
- **Modal de Arenas Salvas (`10`)**: lista os mapas gravados localmente com miniatura pixel art gerada automaticamente, contagem de obstáculos/itens/spawns, seed e botões **JOGAR**, **EDITAR** e **Excluir**.

![Editor de Níveis](./09_editor_de_niveis.png)

![Arenas Salvas](./10_arenas_salvas.png)

---

### 5.5 HUD em Partida — Desktop e Mobile (`11_hud_padrao_jogo.png`, `12_hud_completo_coop.png` e `16_controles_mobile.png`)
- **HUD Padrão (`11`)**: preserva o foco total na ação — apenas corações no topo esquerdo e o relógio no topo direito (`21:00`), além de avisos rápidos flutuantes sobre os personagens/fogueira ao coletar ou depositar lenha.
- **HUD Completo Co-op (`12`)**: exibe as 4 linhas `P1..P4` com cor do personagem, corações menores, pontuação e tochas; logo abaixo, o ícone de chama com barra progressiva da fogueira (`98% · FOGO GRANDE`) e contador da pilha de lenha (`16/60`). Na arena, os 4 jogadores iniciam posicionados em cruz ao redor da fogueira (Norte, Sul, Leste e Oeste).
- **Controles Mobile (`16`)**: detecta dispositivos táteis/estreitos automaticamente e posiciona um D-pad direcional em pixel art no canto inferior esquerdo, botões táteis **SOLTAR**, **TOCHA**, **MACHADO/AÇÃO** e **ATIRAR** no canto inferior direito, além de um botão compacto de pausa (`II`) ao lado do relógio.

![HUD Padrão em Jogo](./11_hud_padrao_jogo.png)

![HUD Completo Co-op 4P](./12_hud_completo_coop.png)

![Controles Mobile](./16_controles_mobile.png)

---

### 5.6 Tela de Pausa (`13_tela_pausa.png`)
Acionada por `ESC` (ou botão de pausa no controle/mobile), escurece o fundo em `60%` e centraliza um card enxuto com **CONTINUAR** em destaque laranja seguido por **CONFIGURAÇÕES**, **REINICIAR** e **MENU INICIAL**.

![Tela de Pausa](./13_tela_pausa.png)

---

### 5.7 Telas de Fim de Jogo — Solo e Co-op (`14_fim_de_jogo_solo.png` e `15_fim_de_jogo_coop.png`)
Pensadas para dar impacto visual claro ao desfecho da noite (tanto na derrota `FIM DE JOGO` quanto na vitória `06:00 · AMANHECEU!`):
- **Cabeçalho Visual com Brilho**: ícone grande emoldurado (crânio na derrota ou chama dourada na vitória), título amplo e horário exato alcançado.
- **4 Cards de Estatísticas da Partida**: *Zumbis*, *Itens*, *Hordas* e *Horário* com ícones pixel art ampliados e tipografia tabular de alto contraste.
- **Resumo Individual (Solo — `14`)**: card com retrato do personagem, nome/arquétipo, pontuação total, lenha entregue e reacendimentos.
- **Placar e Premiações (Co-op — `15`)**: ranking ordenado (`#1`, `#2`...) com retrato de cada jogador, abates, lenha entregue, aliados revividos e quadro de **PREMIAÇÕES DA PARTIDA** (ex.: *MVP*, *Ele de novo?*).
- **Seed da Partida + Ações**: barra com a seed jogada e botão **COPIAR**, encerrando com **JOGAR NOVAMENTE** e **MENU INICIAL**.

![Fim de Jogo Solo](./14_fim_de_jogo_solo.png)

![Fim de Jogo Co-op](./15_fim_de_jogo_coop.png)
