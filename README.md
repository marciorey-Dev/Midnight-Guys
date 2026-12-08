# Midnight Guys

**Midnight Guys** é um jogo de ação e sobrevivência *top-down voxel / pixel art* ambientado durante a madrugada, onde de **1 a 4 jogadores** lutam contra hordas de zumbis para manter a fogueira acesa até o amanhecer (`06:00`) — ou se enfrentam em arenas amplas no **Modo Batalha** via Multiplayer LAN.

Disponível para **Navegador Web**, **Windows (.exe / instalador NSIS e MSI)** e **Android (.apk)** via React + TypeScript + HTML5 Canvas + Tauri v2.

---

## Ideia Central

Às **21:00**, a noite cai sobre a arena e apenas a luz da sua fonte central separa os sobreviventes do breu completo. Enquanto o fogo queima, o combustível diminui continuamente e zumbis cada vez mais agressivos avançam conforme as horas passam (`21:00 → 06:00`).

Sobreviver em **Midnight Guys** exige equilibrar três escolhas constantes:
1. **Explorar e coletar combustível** (galhos, troncos, restos, carvão ou peças) antes que a luz enfraqueça.
2. **Combater hordas de zumbis** com armas de fogo, arremessáveis ou combate corpo a corpo, gerenciando recarga, recuo e barulho.
3. **Coordenar luz e equipe** — usar tochas portáteis, brasas raras, reviver colegas caídos ou disputar espaço e fogueiras no Modo Batalha.

Se a fogueira apagar, o jogo **não acaba imediatamente**: o cenário mergulha na escuridão, os sobreviventes acendem suas tochas de bolso, portões de spawn dão lugar a zumbis surgindo do chão e inicia-se uma contagem regressiva crítica caso ninguém reacenda o fogo ou permaneça junto a ele.

---

## Como o Jogo Funciona & Gameloop

O ciclo principal da partida segue um loop contínuo de risco, luz e sobrevivência:

```text
  [21:00 Início da Noite]
           │
           ▼
  ┌─► 1. Manter a Luz & Coletar Recursos
  │      Cortar árvores (troncos), catar galhos/restos/carvão,
  │      reabastecer a fogueira ou acender estátuas/postes.
  │
  ├─► 2. Enfrentar Hordas Progressivas
  │      A cada 2 horas (23h, 01h, 03h, 05h), novos tipos de
  │      zumbis entram em cena com ondas intercaladas por pausas.
  │
  ├─► 3. Gerenciar Crises & Emergências
  │      • Fogueira apagou → breu, tocha automática e contagem limite.
  │      • Aliado caído (Co-op) → reviver em equipe, carregar ou sacrificar.
  │      • Eventos climáticos e ameaças especiais (Tempestade de Neve, Impala).
  │
  └─► 4. Amanhecer (06:00) ou Condição de Fim
         • Vitória: ao atingir 06:00 com ao menos 1 sobrevivente vivo,
           o sol queima os zumbis restantes por 2s e exibe o placar final.
         • Derrota: todos eliminados ou escuridão prolongada -> menu após 3s.
```

---

## Cenários da Campanha

1. **Fogueira (Pinheirais Sombrios)** — Cenário clássico na floresta. Corte pinheiros com o machado para conseguir troncos (`+30` combustível), recolha galhos e proteja a fogueira central em 6 estágios de dificuldade crescente.
2. **Cemitério** — Arena iluminada por poste central, lápides que geram mortos-vivos, mecânica de coleta de carvão, contagem contínua em estágios de resistência (estrelas e Linha Vermelha) e pressão constante.
3. **Cidade Nevada** — Cenário urbano coberto de neve com estátuas acesas por combustível/peças de moto, tempestades de neve que aceleram a perda de calor e o perigoso carro **Impala** que atravessa as ruas.

---

## Modos de Jogo

- **Solo (1P):** Campanha pelos cenários e estágios de `3` a `15` minutos com seleção de personagem, armas e seed compartilhável.
- **Co-op Local (2–4P):** Partida no mesmo dispositivo com teclado compartilhado e/ou controles (gamepad), sistema de jogador caído/reviver, repasse de itens, talentos passivos e até 3 modificadores combináveis.
- **Multiplayer LAN (Wi-Fi / Hotspot):**
  - **Modo Co-op LAN:** Sobrevivência cooperativa em rede local com descoberta automática de salas ou conexão por IP.
  - **Modo Batalha (PvP + PvE):**
    - Arena **4× maior** dividida em 4 quadrantes abertos, com câmera individual dedicada a cada jogador e campo de visão focado.
    - Escolha entre **Pontaria Manual** ou **Alvo Mais Próximo**.
    - Regras de **Tempo** (mais abates vence, com respawn de `2s` exibindo ranking momentâneo) ou **Hardcore** (último de pé vence).
    - Cada jogador cuida da própria fogueira: se ela apagar, o jogador entra no escuro e sofre dano gradual.
    - **Barris destrutíveis** (2 HP) espalhados pelo mapa concedem armas aleatórias para evoluir além da arma inicial.
    - Zumbis surgem pela metade para manter o foco no confronto entre jogadores, e a tocha possui campo de luz ampliado.
- **Editor de Níveis (Construtor):** Crie arenas personalizadas em qualquer cenário (Floresta, Cemitério ou Cidade), posicione obstáculos, barris, armas, spawns, estátuas e luz central, rotacione objetos (`Horizontal` / `Vertical`), salve presets locais e jogue Solo, Co-op ou LAN.

---

## Arsenal e Inimigos

### Armas e Ferramentas
- **Corpo a Corpo & Utilidades:** Machado, Tocha Portátil, Lança, Frigideira (capaz de rebater ácido), Foice e Motosserra.
- **Longo Alcance & Especiais:** Revólver, Arco, Besta, Espingarda, Estilingue (ricochete), Pistola de Pregos, Pistola Sinalizadora (incendeia o chão) e Dinamite.

### Zumbis
- **Comum (21h)** — Persegue o sobrevivente mais próximo em grupo.
- **Corredor (23h)** — Alta velocidade e dano elevado.
- **Roedor de Lenha (23h)** — Pequeno e rápido, rouba madeira/combustível da pilha e do chão.
- **Cuspidor (01h)** — Ataca à distância com ácido corrosivo que também enfraquece o fogo.
- **Rastreador (03h)** — Fareja o jogador mais distante da fogueira.
- **Brutamontes (03h)** — Grande resistência e impacto pesado.
- **Apagador (05h)** & **Mariposa** — Ameaças avançadas que sabotam fontes de luz.

---

## Controles

- **PC (Teclado + Mouse / Gamepad):**
  - Movimento: `WASD` (J1) ou teclas configuráveis por jogador em **Opções → Controles**.
  - Atirar / Usar arma: Clique esquerdo ou tecla de tiro configurada.
  - Ação (Machado / Coletar / Reviver / Reacender): Clique direito ou tecla de ação (`C` padrão J1).
  - Tocha (`E`), Usar Brasa (`Q`), Soltar/Passar Item (`X`), Trocar Slot (`1–4` / Roda do Mouse), Pausar (`Esc`), Sair no Desktop (`Alt + F4`).
  - Modo de teste mobile no desktop: `Shift + F12`.
- **Celular (Android / Touch):**
  - Analógico virtual ou D-Pad direcional configurável, botões de Ação, Atirar (segure para trocar de arma), Brasa, Soltar e Pausa, com editor visual de posição/escala na aba de controles.

---

## Estrutura Principal do Projeto

```text
├── public/assets/aistudio/   # Áudios OST/SFX comprimidos, GIFs e cursor pixel art
├── src/
│   ├── App.tsx               # Interface, menus, lobby LAN, editor, HUD e controles touch
│   ├── index.css             # Estilos Tailwind e tema pixel art
│   └── game/
│       ├── engine.ts         # Motor 2D, loop de simulação, IA, física, iluminação e rede
│       ├── sprites.ts        # Renderização voxel/pixel art em Canvas e iluminação dithered
│       ├── weapons.ts        # Catálogo e atributos das armas
│       ├── zombies.ts        # Catálogo de zumbis e constantes da arena
│       ├── audio.ts          # Motor Web Audio API + trilhas OST e controle de ciclo de vida
│       ├── lan.ts            # Cliente/Host LAN WebSocket + descoberta UDP
│       ├── gamepad.ts        # Leitura e mapeamento de controles Xbox/PS/genéricos
│       ├── settings.ts       # Preferências, personagens, talentos e modificadores
│       └── storage.ts        # Persistência local (progresso, arenas salvas, conquistas)
└── src-tauri/                # Wrapper nativo Windows e Android (Rust + LAN UDP/WS + ícones)
```

---

## Desenvolvimento e Compilação

### Requisitos
- Node.js 20+
- (Opcional para builds nativos) Rust + Tauri CLI v2 e Android SDK/NDK 27

### Scripts Web
```bash
npm install
npm run dev      # Servidor de desenvolvimento na porta 3000
npm run lint     # Verificação de tipos TypeScript (tsc --noEmit)
npm run build    # Gera a versão de produção em dist/
```

### Builds Nativos (Tauri)
Os workflows em `.github/workflows/build.yml` automatizam a geração do instalador Windows (`.exe` / `.msi`), versão portátil e pacotes Android (`.apk` universal e split ARM64/ARMv7).
