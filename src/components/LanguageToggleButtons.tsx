import { GameLanguage, tx } from '../game/i18n';

interface LanguageToggleButtonsProps {
  language: GameLanguage;
  onSelect: (lang: GameLanguage) => void;
  compact?: boolean;
}

export function LanguageToggleButtons({
  language,
  onSelect,
  compact = false,
}: LanguageToggleButtonsProps) {
  const isPt = language === 'pt-BR';
  const isEn = language === 'en-US';

  const frameClass = compact ? 'w-[34px] h-[22px]' : 'w-[38px] h-[24px]';

  const getBtnClass = (selected: boolean) =>
    `ui-focusable relative inline-flex items-center justify-center border-[2.5px] border-[#050608] p-[3px] transition-all duration-100 select-none ${
      selected
        ? 'bg-[#ffd466] translate-x-[1.5px] translate-y-[2px] shadow-[inset_0_2px_0_rgba(5,6,8,0.45)] cursor-default ring-1 ring-[#fff8e7]/80'
        : 'bg-[#1a1f2e] hover:bg-[#272f45] shadow-[2.5px_3px_0_#050608] hover:-translate-y-[0.5px] active:translate-x-[1.5px] active:translate-y-[2px] active:shadow-none cursor-pointer opacity-90 hover:opacity-100'
    }`;

  return (
    <div
      role="group"
      aria-label={tx('Selecionar idioma', 'Select language')}
      className="inline-flex items-center gap-1.5"
    >
      <button
        type="button"
        aria-pressed={isPt}
        disabled={isPt}
        title={tx('Português (Brasil)', 'Portuguese')}
        aria-label={tx('Português', 'Portuguese')}
        onClick={() => onSelect('pt-BR')}
        className={getBtnClass(isPt)}
      >
        <span className={`relative block overflow-hidden bg-[#050608] ${frameClass}`}>
          <img
            src="./assets/aistudio/Portugu_s_ca1e7a2f.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{
              position: 'absolute',
              width: '120%',
              height: '166.6%',
              left: '-10%',
              top: '-33.3%',
              maxWidth: 'none',
              imageRendering: 'pixelated',
            }}
            className={`pointer-events-none select-none ${isPt ? '' : 'brightness-90'}`}
          />
        </span>
      </button>

      <button
        type="button"
        aria-pressed={isEn}
        disabled={isEn}
        title={tx('Inglês (EUA)', 'English (US)')}
        aria-label={tx('Inglês (EUA)', 'English (US)')}
        onClick={() => onSelect('en-US')}
        className={getBtnClass(isEn)}
      >
        <span className={`relative block overflow-hidden bg-[#050608] ${frameClass}`}>
          <img
            src="./assets/aistudio/Ingl_s_b304a086.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{
              position: 'absolute',
              width: '148.1%',
              height: '230.4%',
              left: '-23.4%',
              top: '-65.1%',
              maxWidth: 'none',
              imageRendering: 'pixelated',
            }}
            className={`pointer-events-none select-none ${isEn ? '' : 'brightness-90'}`}
          />
        </span>
      </button>
    </div>
  );
}
