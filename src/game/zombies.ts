import { EnemyKind, ZombieDefinition } from './types';

export const DESIGN_ARENA_WIDTH = 480;
export const DESIGN_ARENA_HEIGHT = 270;
export const ARENA_RENDER_SCALE = 2;

export const PLAYER_BASE_SPEED_DESIGN_PX = 88;
export const PLAYER_MAX_HP = 5;
export const PLAYER_INVULN_SECONDS = 1.1;

export const FAST_ZOMBIES_SPEED_MULTIPLIER = 1.25; // +25% speed modifier ("Zumbis rápidos")
export const ITEM_DESPAWN_MIN_SECONDS = 30;
export const ITEM_DESPAWN_MAX_SECONDS = 55;

/**
 * Catálogo dos 7 zumbis ativos de Midnight Guys (Comum + 6 especiais),
 * distribuídos com marcos mínimos de 2 horas (21h, 23h, 01h, 03h e 05h).
 */
export const ZOMBIE_CATALOG: Record<EnemyKind, ZombieDefinition> = {
  normal: {
    id: 'normal',
    slotNumber: 1,
    name: 'Comum',
    availableFromHour: 0,
    availableFromLabel: '21h',
    hp: 3,
    speedDesignPx: 22,
    damage: 1,
    drops: [
      { kind: 'drop', chance: 0.3, label: 'Restos de zumbi' },
      { kind: 'ammo', chance: 0.08, label: 'Munição' },
    ],
    points: 10,
    category: 'standard',
    behaviorNote: 'Persegue o jogador vivo mais próximo e forma a base das hordas desde as 21h.',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  runner: {
    id: 'runner',
    slotNumber: 2,
    name: 'Corredor',
    availableFromHour: 2,
    availableFromLabel: '23h',
    hp: 2,
    speedDesignPx: 62,
    damage: 2,
    drops: [{ kind: 'drop', chance: 0.15, label: 'Restos de zumbi' }],
    points: 15,
    category: 'standard',
    behaviorNote:
      'Atleta que nunca parou de treinar: dispara inclinado para a frente agitando os braços, castiga distraídos e quase iguala quem carrega tronco/aliado (61,6 px/s).',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  gnawer: {
    id: 'gnawer',
    slotNumber: 3,
    name: 'Roedor de Lenha',
    availableFromHour: 2,
    availableFromLabel: '23h',
    hp: 3,
    speedDesignPx: 61,
    damage: 0,
    damageNote: '0* — rouba lenha; se não houver lenha disponível, passa a atacar jogadores (1 dano).',
    drops: [{ kind: 'stolen_fuel', chance: 1.0, label: 'Carga de 3 a 5 lenhas' }],
    points: 20,
    category: 'standard',
    behaviorNote:
      'Pequeno (3 HP), quase de quatro, dentes enormes e saco às costas: corre até à Pilha ou lenhas no chão para roubar; se não houver lenha, ataca o jogador mais próximo.',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  spitter: {
    id: 'spitter',
    slotNumber: 4,
    name: 'Cuspidor',
    availableFromHour: 4,
    availableFromLabel: '01h',
    hp: 3,
    speedDesignPx: 15,
    damage: 1,
    drops: [{ kind: 'drop', chance: 0.4, label: 'Restos de zumbi' }],
    points: 20,
    category: 'standard',
    behaviorNote:
      'Corcunda de papo verde-ácido: mantém ~100 px de distância, recua se alguém se aproxima e avisa 0,8 s antes de cuspir ácido (1 de dano no jogador ou -1 estágio na fogueira).',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  tracker: {
    id: 'tracker',
    slotNumber: 5,
    name: 'Rastreador',
    availableFromHour: 6,
    availableFromLabel: '03h',
    hp: 5,
    speedDesignPx: 40,
    damage: 1,
    drops: [
      {
        kind: 'bandage',
        chance: 0.1,
        label: 'Curativo*',
        conditionalNote: 'Drop condicional quando implementado o sistema de cura.',
      },
    ],
    points: 25,
    category: 'standard',
    behaviorNote:
      'Curvado e farejando com nariz saliente e um olho amarelo brilhante; ignora a luz e persegue o jogador mais distante da fogueira, punindo quem se isola.',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  brute: {
    id: 'brute',
    slotNumber: 6,
    name: 'Brutamontes',
    availableFromHour: 6,
    availableFromLabel: '03h',
    hp: 9,
    speedDesignPx: 16,
    damage: 2,
    drops: [
      { kind: 'trunk', chance: 1.0, label: 'Tronco' },
      { kind: 'rare_item', chance: 0.2, label: 'Item raro' },
    ],
    points: 60,
    category: 'standard',
    behaviorNote:
      'Enorme, teimoso e lento a virar-se; tem 9 de vida, é imune ao dano do estilingue (só sofre recuo), causa 2 de dano e dropa Tronco (100%) + item raro (20%).',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
  extinguisher: {
    id: 'extinguisher',
    slotNumber: 7,
    name: 'Apagador',
    availableFromHour: 8,
    availableFromLabel: '05h',
    hp: 5,
    speedDesignPx: 44,
    damage: 0,
    damageNote: '0* — focado em apagar a fonte de luz; se estiver apagada, passa a atacar jogadores (1 dano).',
    drops: [
      {
        kind: 'ember',
        chance: 0.05,
        label: 'Brasa rara*',
        conditionalNote: 'Chance rara de dropar Brasa rara.',
      },
    ],
    points: 30,
    category: 'standard',
    behaviorNote:
      'Silhueta escura e encharcada sob manta molhada com vapor; contorna pelas sombras para apagar a fonte de luz, e passa a atacar jogadores se tudo estiver apagado.',
    enabledInSpawner: true,
    hasSpriteImplemented: true,
    availableInBuildMode: true,
  },
};

export const ZOMBIE_LIST: ZombieDefinition[] = Object.values(ZOMBIE_CATALOG).sort(
  (a, b) => a.slotNumber - b.slotNumber
);

export function isValidEnemyKind(value: string): value is EnemyKind {
  return Object.prototype.hasOwnProperty.call(ZOMBIE_CATALOG, value);
}

export function getZombieDefinition(kind: EnemyKind): ZombieDefinition {
  return ZOMBIE_CATALOG[kind] ?? ZOMBIE_CATALOG.normal;
}

export function getUnlockedZombieKindsAtHour(hourIndex: number): EnemyKind[] {
  return ZOMBIE_LIST.filter((def) => def.availableFromHour <= hourIndex).map((def) => def.id);
}

export function getEnabledSpawnerZombieKindsAtHour(
  hourIndex: number,
  allowedKinds?: EnemyKind[]
): EnemyKind[] {
  const filterSet = allowedKinds && allowedKinds.length > 0 ? new Set(allowedKinds) : null;
  const candidates = ZOMBIE_LIST.filter(
    (def) =>
      def.enabledInSpawner &&
      def.availableFromHour <= hourIndex &&
      (!filterSet || filterSet.has(def.id))
  ).map((def) => def.id);

  if (candidates.length > 0) return candidates;
  if (filterSet) {
    const customCandidates = ZOMBIE_LIST.filter(
      (def) => def.hasSpriteImplemented && filterSet.has(def.id)
    ).map((def) => def.id);
    if (customCandidates.length > 0) return customCandidates;
  }
  return ['normal'];
}

const SPAWN_WEIGHTS: Record<EnemyKind, number> = {
  normal: 1.85,
  runner: 0.34,
  gnawer: 0.25,
  spitter: 0.24,
  tracker: 0.22,
  brute: 0.14,
  extinguisher: 0.16,
};

export function pickSpawnerZombieKind(pool: EnemyKind[], rng: () => number): EnemyKind {
  if (pool.length <= 1) return pool[0] ?? 'normal';
  let total = 0;
  for (const kind of pool) {
    total += SPAWN_WEIGHTS[kind] ?? 0.25;
  }
  let roll = rng() * total;
  for (const kind of pool) {
    roll -= SPAWN_WEIGHTS[kind] ?? 0.25;
    if (roll <= 0) return kind;
  }
  return pool[0] ?? 'normal';
}

export function getBuildModeZombieCatalog(): ZombieDefinition[] {
  return ZOMBIE_LIST.filter((def) => def.availableInBuildMode);
}

export function getImplementedBuildZombies(): ZombieDefinition[] {
  return ZOMBIE_LIST.filter((def) => def.availableInBuildMode && def.hasSpriteImplemented);
}

export function rollItemDespawnSeconds(rng: () => number): number {
  return (
    ITEM_DESPAWN_MIN_SECONDS +
    rng() * (ITEM_DESPAWN_MAX_SECONDS - ITEM_DESPAWN_MIN_SECONDS)
  );
}
