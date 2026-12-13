export type ExtraCheatId =
  | 'farol'
  | 'vagalume'
  | 'brasa'
  | 'manha'
  | 'metralha'
  | 'demolidor'
  | 'pavio'
  | 'churrasco'
  | 'turbo'
  | 'fantasma'
  | 'ima'
  | 'ratoeira'
  | 'estatua'
  | 'blindado'
  | 'apocalipse'
  | 'camera_lenta'
  | 'disco'
  | 'cabecao'
  | 'ouro'
  | 'nevasca';

export type ExtraCheatsState = Record<ExtraCheatId, boolean>;

export const EXTRA_CHEAT_STORAGE_KEY = 'mg_extra_cheats_v1';

export const DEFAULT_EXTRA_CHEATS: ExtraCheatsState = {
  farol: false,
  vagalume: false,
  brasa: false,
  manha: false,
  metralha: false,
  demolidor: false,
  pavio: false,
  churrasco: false,
  turbo: false,
  fantasma: false,
  ima: false,
  ratoeira: false,
  estatua: false,
  blindado: false,
  apocalipse: false,
  camera_lenta: false,
  disco: false,
  cabecao: false,
  ouro: false,
  nevasca: false,
};

export interface ExtraCheatMeta {
  id: ExtraCheatId;
  code: string;
  title: string;
  toastOn: string;
  toastOff: string;
}

export const EXTRA_CHEAT_LIST: ExtraCheatMeta[] = [
  {
    id: 'farol',
    code: 'farol',
    title: 'Luz Máxima',
    toastOn: 'Cheat Farol ativado: fogueira e postes nunca apagam!',
    toastOff: 'Cheat Farol desativado.',
  },
  {
    id: 'vagalume',
    code: 'vagalume',
    title: 'Luz 2x',
    toastOn: 'Cheat Vagalume ativado: luz natural do personagem dobrada!',
    toastOff: 'Cheat Vagalume desativado.',
  },
  {
    id: 'brasa',
    code: 'brasa',
    title: 'Brasas ∞',
    toastOn: 'Cheat Brasa ativado: brasas infinitas no bolso!',
    toastOff: 'Cheat Brasa desativado.',
  },
  {
    id: 'manha',
    code: 'manhã',
    title: 'Sem Escuro',
    toastOn: 'Cheat Manhã ativado: escuridão removida!',
    toastOff: 'Cheat Manhã desativado.',
  },
  {
    id: 'metralha',
    code: 'metralha',
    title: 'Sem Recarga',
    toastOn: 'Cheat Metralha ativado: sem recarga ou reload!',
    toastOff: 'Cheat Metralha desativado.',
  },
  {
    id: 'demolidor',
    code: 'demolidor',
    title: 'Hit Kill',
    toastOn: 'Cheat Demolidor ativado: dano letal em zumbis!',
    toastOff: 'Cheat Demolidor desativado.',
  },
  {
    id: 'pavio',
    code: 'pavio',
    title: 'Mega TNT',
    toastOn: 'Cheat Pavio ativado: dinamite turbo e sem dano próprio!',
    toastOff: 'Cheat Pavio desativado.',
  },
  {
    id: 'churrasco',
    code: 'churrasco',
    title: 'Fogo Extra',
    toastOn: 'Cheat Churrasco ativado: ataques queimam e empurram zumbis!',
    toastOff: 'Cheat Churrasco desativado.',
  },
  {
    id: 'turbo',
    code: 'turbo',
    title: 'Velocidade+',
    toastOn: 'Cheat Turbo ativado: movimento 1,6x mais rápido!',
    toastOff: 'Cheat Turbo desativado.',
  },
  {
    id: 'fantasma',
    code: 'fantasma',
    title: 'Invisível',
    toastOn: 'Cheat Fantasma ativado: zumbis ignoram você!',
    toastOff: 'Cheat Fantasma desativado.',
  },
  {
    id: 'ima',
    code: 'ímã',
    title: 'Puxar Itens',
    toastOn: 'Cheat Ímã ativado: itens próximos vêm até você!',
    toastOff: 'Cheat Ímã desativado.',
  },
  {
    id: 'ratoeira',
    code: 'ratoeira',
    title: 'Espanta Rato',
    toastOn: 'Cheat Ratoeira ativado: roedores não roubam itens!',
    toastOff: 'Cheat Ratoeira desativado.',
  },
  {
    id: 'estatua',
    code: 'estátua',
    title: 'Congelar',
    toastOn: 'Cheat Estátua ativado: zumbis congelados no lugar!',
    toastOff: 'Cheat Estátua desativado.',
  },
  {
    id: 'blindado',
    code: 'blindado',
    title: 'Impala ∞',
    toastOn: 'Cheat Blindado ativado: Impala vermelho indestrutível!',
    toastOff: 'Cheat Blindado desativado.',
  },
  {
    id: 'apocalipse',
    code: 'apocalipse',
    title: 'Horda Max',
    toastOn: 'Cheat Apocalipse ativado: hordas gigantes e rápidas!',
    toastOff: 'Cheat Apocalipse desativado.',
  },
  {
    id: 'camera_lenta',
    code: 'câmera lenta',
    title: 'Slow Motion',
    toastOn: 'Cheat Câmera Lenta ativado: zumbis e projéteis 50% mais lentos!',
    toastOff: 'Cheat Câmera Lenta desativado.',
  },
  {
    id: 'disco',
    code: 'disco',
    title: 'Luz Disco',
    toastOn: 'Cheat Disco ativado: luzes trocando de cor!',
    toastOff: 'Cheat Disco desativado.',
  },
  {
    id: 'cabecao',
    code: 'cabeção',
    title: 'Gigante',
    toastOn: 'Cheat Cabeção ativado: personagens e zumbis ampliados!',
    toastOff: 'Cheat Cabeção desativado.',
  },
  {
    id: 'ouro',
    code: 'ouro',
    title: 'Pontos 5x',
    toastOn: 'Cheat Ouro ativado: pontuação multiplicada por 5x!',
    toastOff: 'Cheat Ouro desativado.',
  },
  {
    id: 'nevasca',
    code: 'nevasca',
    title: 'Neve Total',
    toastOn: 'Cheat Nevasca ativado: neve constante em qualquer cenário!',
    toastOff: 'Cheat Nevasca desativado.',
  },
];

export function loadExtraCheats(): ExtraCheatsState {
  const result: ExtraCheatsState = { ...DEFAULT_EXTRA_CHEATS };
  if (typeof window === 'undefined') return result;
  try {
    const raw = window.localStorage.getItem(EXTRA_CHEAT_STORAGE_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Partial<Record<ExtraCheatId, unknown>>;
    for (const key of Object.keys(DEFAULT_EXTRA_CHEATS) as ExtraCheatId[]) {
      result[key] = parsed[key] === true;
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

export function saveExtraCheats(state: ExtraCheatsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXTRA_CHEAT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
