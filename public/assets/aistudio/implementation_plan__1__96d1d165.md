**implementation\_plan (1)**

**\[ Categoria: Geral \]**  • Exportado pelo Citra em 07/12/2026 09:32

# **Plano de Reformulação e Simplificação da Interface — Midnight Guys**

Proposta completa de reestruturação visual, unificação de fluxos e **otimização dedicada para celulares (APK Android e Web mobile)**, removendo descrições textuais, botões inativos, controles duplicados e **opções que só fazem sentido no desktop**, para entregar uma experiência direta e guiada pelas formas visuais do jogo.

## **Decisões Críticas e Alinhamentos Confirmados**

**IMPORTANT:** 

*As diretrizes abaixo incorporam suas escolhas e a sua revisão específica para celulares. Revise esta versão atualizada antes de aprovar a execução.*

* **Alcance Total de Interface**: Reestruturação de **Tela Inicial, Pré-Partida, Configurações, Construtor de Níveis (Editor \+ Sandbox), Arenas Salvas, Pausa e Fim de Jogo**.

* **Pré-Partida em Painel Único**: Fusão da antiga janela de configuração com o Mapa Mundi em **um único painel compacto**, adaptado tanto para desktop quanto para telas horizontais curtas de celular.

* **Configurações Enxutas (e Ultracompactas no Celular)**: Remoção das opções *"Em breve"* e textos longos; **2 abas no desktop** (JOGO & ÁUDIO e CONTROLES) e **painel único sem abas no celular** quando não houver controles externos conectados.

* **Remoção de Opções Exclusivas de Desktop no Celular**: No mobile, recursos de computador (remapeamento e diagrama de teclado, mira por mouse, WASD/SETAS, alternador de tela cheia, Co-op local sem gamepads e botão SAIR de janela desktop) deixam de ocupar a interface.

* **Gameplay Preservado**: Nenhuma mecânica ou elemento do loop dentro da partida será alterado (mantendo o HUD minimalista e o analógico virtual já implementado).

## **1\. Visão Geral e Conceito Central**

### **O Problema Atual (Desktop e Mobile)**

**1\. Excesso de Texto Explicativo**: Subtítulos e frases tutoriais ocupam espaço nos menus (*"Aponta para o cursor"*, *"Mira automática no zumbi"*, *"Esq: coloca/arrasta · Dir/Del: apaga"*, *"Escolha um estágio ou pressione ESC para voltar"*).

**2\. Etapas Redundantes**: Fluxo fragmentado em várias janelas consecutivas antes da partida começar (Configuração → Mapa Mundi → Estágios).

**3\. Poluição ainda Maior no Celular**: Em celulares (que rodam o jogo em modo **paisagem**, com pouca altura vertical \~360–412px), o jogador recebe opções pensadas só para PC — como teclado QWERTY completo, configuração de mouse, janela/tela cheia e 4 jogadores locais no teclado — além de modais altos que forçam rolagem apertada e uma barra lateral do Editor que espreme a arena.

### **Estratégia em 3 Pilares**

* **Remover**: Textos descritivos, botões *"Em breve"*, controles duplicados e **opções de desktop quando o jogo roda no celular**.

* **Unificar**: Pré-Partida \+ Mapa Mundi em um painel; Geral \+ Vídeo \+ Áudio em um único painel/aba; Regras do Editor em um único modal visual.

* **Adaptar para o Toque em Paisagem**: Alvos de toque confortáveis (*≥ 44px*), tipografia legível sem microtexto e modais desenhados para caber na largura horizontal do celular sem exigir rolagem longa.

## **2\. Experiência do Usuário e Design Visual**

### **Identidade Visual, Cores (60-30-10) e Ergonomia**

* **Paleta Estrutural**:

* **60% Fundo Atmosférico**: Arena viva ao fundo ou véu noturno escuro (\#05070a / \#06080d).

* **30% Superfícies de Painel**: Painéis em ardósia (\#181c26) e slots (\#12151e) com **1 nível de elevação** e separação limpa por espaçamento.

* **10% Destaque Focal**: Laranja brasa (\#d9531e) e âmbar (\#ffcf70) exclusivamente no CTA principal e seleção ativa.

* **Tipografia e Alvos de Toque (Desktop \+ Mobile)**:

* Numerais tabulares (tabular-nums) em todos os contadores, tempos e placares.

* **Mobile Landscape-First nos Modais**: Botões com altura mínima de \*\**44px***, textos de interface nunca abaixo de** *10px*\*\* legíveis ao ar livre, e ações principais (VOLTAR / JOGAR / PRONTO) fixas no rodapé ao alcance dos polegares sem rolar a página.

### **Matriz Comparativa: O Que Muda no Desktop vs. no Celular**

┌──────────────────┬─────────────────────────────┬──────────────────────────────────┐  
│ TELA / SEÇÃO     │ DESKTOP                     │ CELULAR (APK / WEB MOBILE)       │  
├──────────────────┼─────────────────────────────┼──────────────────────────────────┤  
│ Tela Inicial     │ Jogar Solo · Jogar Co\-op    │ JOGAR (direto) · Opções · Editor │  
│                  │ Opções · Sair · Construtor  │ (Remove Co\-op s/ controle e Sair)│  
├──────────────────┼─────────────────────────────┼──────────────────────────────────┤  
│ Pré\-Partida      │ Painel Único 2 Colunas      │ Painel Único Paisagem Compacto   │  
│                  │ (1–4P \+ Armas \+ Mapa/Fases) │ (1P \+ Armas \+ Mapa/Fases, s/ PC) │  
├──────────────────┼─────────────────────────────┼──────────────────────────────────┤  
│ Configurações    │ 2 Abas:                     │ Painel Único Direto (sem abas):  │  
│                  │ \[Jogo & Áudio\] \[Controles\]  │ Música · Efeitos · Mudo · Tremor │  
│                  │ (Sem opções "Em breve")     │ (Só mostra Controles se gamepad) │  
├──────────────────┼─────────────────────────────┼──────────────────────────────────┤  
│ Editor de Níveis │ Barra esquerda enxuta \+     │ Barra topo só ícones \+           │  
│                  │ Barra superior \+ Modais     │ Paleta retrátil por ícones ≥44px │  
└──────────────────┴─────────────────────────────┴──────────────────────────────────┘

### **Detalhamento por Tela (Remoções, Unificações e Melhorias)**

#### **A. Tela Inicial**

* **Desktop**: Mantém JOGAR SOLO, JOGAR CO-OP, OPÇÕES, SAIR e botão CONSTRUTOR no canto inferior direito, com ícones claros e sem subtítulos.

* **Celular**:

* **Remove \`SAIR\`** (no Android/navegador mobile não faz sentido ter botão de fechar janela de PC).

* **Quando não há controles Bluetooth/USB conectados**: Exibe um único botão dominante **\`JOGAR\`** (levando direto ao Painel Único no modo Solo), além de **\`OPÇÕES\`** e **\`CONSTRUTOR\`** com área de toque ampla. *(Se controles externos forem detectados, libera automaticamente \`JOGAR CO-OP\`.)*

#### **B. Painel Único de Pré-Partida (Unificação Principal)**

Funde a configuração da partida e o Mapa Mundi em **um único quadro de duas colunas**:

* **Coluna Esquerda (Equipe & Armamento)**:

* **Desktop / Celular com Controle**: Seletor 2P / 3P / 4P \+ ícone de Fogo Amigo (ON / OFF) no modo Co-op *(remove "(DANO \+ TONTURA)")*.

* **Celular sem Controle**: Oculta barra de slots P1..P4 e controles de Co-op, dedicando o espaço direto para os **4 retratos** (só retrato \+ nome curto, *removendo arquétipo textual*) e os **2 slots de armas** com botões \< \> amplos (*≥ 44px* no touch).

* **Coluna Direita (Bioma, Estágios, Duração & Seed)**:

* **3 Miniaturas Visuais de Cenário** (**Floresta**, **Cemitério**, **Cidade Nevada**): Cenários bloqueados mostram apenas um **cadeado pixelado** sem banners de texto.

* **Grade Inline de 6 Estágios**: Exibe logo abaixo os **6 ícones temáticos** do bioma ativo (troncos, covas ou prédios numerados 1..6) para clique/toque direto *(elimina a tela separada do Mapa Mundi e qualquer texto explicativo de navegação)*.

* **Duração & Seed**: Botões 5m..30m (ou ∞ no editor) \+ campo Seed com botões de ícone **Colar** e **Dado**.

* **Rodapé Fixo**: VOLTAR \+ CTA principal JOGAR.

#### **C. Tela de Configurações (Reestruturação Radical Mobile vs. Desktop)**

**INFO:** 

*As opções **"Contorno Pixel (Em breve)"** e **"V-Sync (Em breve)"** serão removidas de todas as plataformas por não possuírem funcionalidade real.*

* **No Desktop (2 Abas Limpas)**:

**1\. \`JOGO & ÁUDIO\`**: Unifica Mira (MOUSE vs ALVO PRÓXIMO sem frases descritivas), Toggles 2x2 (TELA CHEIA, FPS, TREMOR DE TELA, VIBRAÇÃO) e Sliders de Áudio (MÚSICA, EFEITOS, MUDO).

**2\. \`CONTROLES\`**: Seletor P1..P4, dispositivo (AUTO \| TECLADO \| CONTROLE), porta (C1..C4) e mapeamento \+ Diagrama visual correspondente *(removendo os 3 presets redundantes no topo e os textos de ajuda longos)*.

* **No Celular (Remoção Massiva de Opções de Desktop)**:

* **Removidos no Mobile**:

* Toda a seção/diagrama de **Teclado** (WASD/SETAS, mapeamento de teclas, aviso de conflito de teclas);

* Seletor de **Mira (\`Mouse vs Alvo Próximo\`)** *(no celular a mira já é automática/direcional pelo analógico)*;

* Alternador de **Tela Cheia / Janela** *(no APK e mobile já opera em modo tela cheia/imersivo)*;

* Lista de **4 portas de controle e presets teclado+controle** quando nenhum controle externo está conectado.

* **O que fica no Celular**: Um **único painel limpo, sem abas** e sem rolagem, contendo apenas o que o jogador mobile realmente usa:

* **Áudio**: Botão SOM / MUDO \+ sliders largos e confortáveis para o dedo (MÚSICA e EFEITOS);

* **Feedback**: Toggles grandes (*≥ 48px*) de TREMOR DE TELA (ON/OFF), VIBRAÇÃO (ON/OFF) e CONTADOR FPS (ON/OFF).

* *(Caso o jogador conecte um controle Bluetooth no celular, aparece automaticamente apenas o botão de ajuste de controle/botões para aquele gamepad, mantendo o teclado oculto).*

#### **D. Construtor de Níveis (Editor), Sandbox e Arenas Salvas**

* **No Desktop**:

* Barra lateral enxuta **só para construção** (Arenas Salvas, Cenário, Luz Central, Paleta 3 colunas, Seed \+ Dado, Regras & Hordas), removendo os 14 checkboxes duplicados e os textos de atalho/instrução.

* Barra superior com ações diretas (Salvar, Mover, Desfazer, Refazer, Limpar, Jogar).

* **Otimização Específica no Celular (Modo Paisagem)**:

* Substituir a barra lateral fixa de 248px por uma **barra compacta de ferramentas retrátil por ícones** (ou faixa estreita colapsável) \+ barra superior apenas com ícones (*≥ 44px*), liberando quase toda a tela para visualizar e posicionar objetos na arena com o dedo\!

* Botão visual de modo MOVER / APAGAR / COLOCAR claro para toque (já que celular não tem botão direito do mouse nem tecla Del para apagar entidades\!).

* **Modal \`REGRAS & HORDAS\` e \`ARENAS SALVAS\`**:

* Unifica todas as regras num único modal, usando **ícones dos próprios itens do jogo** em grades visuais em vez de listas longas com texto.

* Em ARENAS SALVAS, exibe miniatura da arena \+ ícone do bioma \+ contagens por ícones, com botões amplos (JOGAR, EDITAR, Excluir) adaptados para toque.

#### **E. Pausa e Tela de Fim de Jogo**

* **Pausa**: Card limpo com botões de toque amplos (CONTINUAR, OPÇÕES, REINICIAR, MENU INICIAL / EDITOR).

* **Fim de Jogo**:

* **Remoções**: Elimina frases redundantes abaixo do título e subtítulos de arquétipo.

* **Visual**: Ícone herói (Fogueira / Caveira) \+ título \+ 7 estrelas quando aplicável \+ **4 blocos visuais** (Zumbis, Itens, Hordas, Relógio) em grid-cols-4 na horizontal (inclusive no celular paisagem, evitando que o modal fique alto e precise rolar\!).

* **Ações Finais**: Barra compacta de Seed (ícone copiar) \+ JOGAR NOVAMENTE (retorna ao Painel Único) e MENU INICIAL / EDITOR.

## **3\. Decisões de Produto e Trade-Offs**

**1\. Interface Condicional por Plataforma (\`Mobile Touch\` vs. \`Desktop\`)**

* *Abordagem Escolhida*: Ocultar no celular opções exclusivamente de PC (teclado, mouse aim, tela cheia, botão sair e co-op de teclado sem controles externos), exibindo Configurações em tela única sem abas e Editor com paleta retrátil \+ botão dedicado para apagar itens no toque.

* *Por quê*: No celular, telas em paisagem têm apenas \~360–412px de altura; manter controles de teclado/mouse cria rolagem frustrante e confunde o usuário com opções inutilizáveis.

* *Alternativa Descartada*: Apenas empilhar os mesmos modais de desktop em grid-cols-1 no mobile — ainda deixaria dezenas de botões irrelevantes e exigiria rolagem excessiva.

**2\. Unificação de Setup \+ Mapa Mundi em Painel Único**

* *Abordagem Escolhida*: Fundir escolha de personagem, armas, cenário e estágio 1..6 em um único painel de duas colunas (lado a lado tanto no desktop quanto na paisagem do celular).

* *Por quê*: Aproveita melhor o formato widescreen (inclusive do celular deitado), elimina uma troca de tela inteira e reduz o início da partida para 2 passos.

* *Alternativa Descartada*: Manter Mapa Mundi separado ou empilhar tudo numa coluna vertical única.

**3\. Centralização das Regras do Editor no Modal Único**

* *Abordagem Escolhida*: Deixar na barra do editor apenas ferramentas de desenho/mapa e concentrar regras e spawns de horda em REGRAS & HORDAS.

* *Por quê*: Elimina duplicação total de 14 checkboxes e libera espaço essencial na lateral, principalmente em celulares.

## **4\. Arquitetura Técnica e Estratégia de Dados *(Referência)***

### **Arquitetura Visual Responsiva e Fluxo de Estados**

┌──────────────────────────────────────────────────────────────────────────┐  
│                          APLICAÇÃO PRINCIPAL                             │  
│  Detecção de Contexto: Modo Desktop (Teclado/Mouse/Controles)            │  
│                        Modo Celular (Toque Paisagem \+ Gamepads Opcionais)│  
└────────────────────────────────────┬─────────────────────────────────────┘  
                                     │  
        ┌────────────────────────────┼────────────────────────────┐  
        ▼                            ▼                            ▼  
┌───────────────┐          ┌───────────────────┐        ┌───────────────────┐  
│  TELA INICIAL │          │   ARENA / CANVAS  │        │ EDITOR DE NÍVEIS  │  
│ PC: Solo/Coop │          │  HUD Minimalista  │        │ PC: Barra Lateral │  
│ Mobile: Jogar │          │  Analógico Mobile │        │ Mob: Gaveta Ícones│  
└───────┬───────┘          └─────────┬─────────┘        └─────────┬─────────┘  
        │                            │                            │  
        ▼                            ▼                            ▼  
┌──────────────────────────┐ ┌─────────────────┐        ┌───────────────────┐  
│ PAINEL ÚNICO PRÉ\-PARTIDA │ │ PAUSA / RESUMO  │        │   MODAIS EDITOR   │  
│ Esq: Equipe & Armas      │ │ Placar Compacto │        │  Regras & Hordas  │  
│ Dir: Bioma & Estágios 1\-6│ │ Jogar Novamente │        │   Arenas Salvas   │  
└───────────┬──────────────┘ └────────┬────────┘        └───────────────────┘  
            │                         │  
            └─────────────┬───────────┘  
                          ▼  
         ┌─────────────────────────────────┐  
         │         CONFIGURAÇÕES           │  
         │ PC: 2 Abas (Jogo&Áudio\|Control.)│  
         │ Mobile: Painel Único s/ Teclado │  
         └─────────────────────────────────┘

### **Estratégia de Componentes e Mapeamento de Estado**

* **Detecção Inteligente de Dispositivo \+ Gamepad**:

* O estado que identifica dispositivo touch e controles conectados passa a dirigir também a visibilidade de opções desktop-only nos menus (ocultando teclado/mouse/fullscreen/sair no celular e liberando Co-op ou ajuste de gamepad apenas se um controle físico estiver conectado).

* **Extração em Módulos Visuais Dedicados**:

**1\. Painel Único de Pré-Partida** (duas colunas compactas compatíveis com widescreen desktop e paisagem mobile, renderizando prévias dos 3 biomas e os 6 estágios).

**2\. Modal de Configurações Adaptativo** (layout 2 abas no desktop; layout direto sem abas e com sliders/toggles grandes no celular).

**3\. Workspace do Construtor Responsivo** (barra lateral fixa no desktop; gaveta compacta \+ modo apagar por toque no celular \+ modal unificado de Regras/Hordas por ícones).

**4\. Resumo de Fim de Jogo Compacto** (layout horizontal otimizado para não precisar rolar em telas baixas de celular).

* **Retrocompatibilidade Total**:

* Todas as preferências salvas, arenas criadas, última arena da tela inicial e configurações de partida preservam 100% de compatibilidade com os dados já gravados no dispositivo.

