import { Minus, Snowflake, Square, X } from 'lucide-react'
import { useLocale } from './locale'
import { useWindowChrome } from './useWindowChrome'

interface Props {
  snow: boolean
  onToggleSnow: () => void
  onError: (message: string) => void
}

export function WindowTitleBar({ snow, onToggleSnow, onError }: Props) {
  const { t } = useLocale()
  const control = useWindowChrome(onError)
  return (
    <header className="wbar titlebar" data-tauri-drag-region>
      <svg className="snowcap" viewBox="0 0 1200 52" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="52%" stopColor="#f2f8ff" stopOpacity=".95" />
            <stop offset="100%" stopColor="#b8dcff" stopOpacity=".76" />
          </linearGradient>
          <linearGradient id="sgb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dff0ff" stopOpacity=".72" />
            <stop offset="100%" stopColor="#87c4ff" stopOpacity=".32" />
          </linearGradient>
          <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="100%" stopColor="#fff" stopOpacity=".14" />
          </linearGradient>
        </defs>
        <path
          d="M0 0H1200V8C1150 11 1110 6 1060 9C1028 11 1014 20 994 20C974 20 972 38 960 38C948 38 946 18 924 17C898 16 882 11 846 13C818 15 814 46 798 46C782 46 778 19 750 18C720 17 704 32 686 32C668 32 658 14 628 13C594 12 586 28 570 28C554 28 546 13 518 14C488 15 478 48 462 48C446 48 440 20 416 19C396 18 394 35 382 35C370 35 362 14 334 13C300 12 284 22 262 22C240 22 228 12 204 14C178 16 170 43 154 43C138 43 132 19 110 20C94 21 94 34 82 34C70 34 64 16 42 16C22 16 12 19 0 21Z"
          fill="url(#sgb)"
        />
        <path
          d="M0 0H1200V6C1150 9 1110 4 1060 7C1028 9 1014 16 994 16C974 16 972 34 960 34C948 34 946 15 924 14C898 13 882 8 846 10C818 12 814 42 798 42C782 42 778 15 750 14C720 13 704 28 686 28C668 28 658 11 628 10C594 9 586 24 570 24C554 24 546 10 518 11C488 12 478 44 462 44C446 44 440 16 416 15C396 14 394 31 382 31C370 31 362 11 334 10C300 9 284 18 262 18C240 18 228 9 204 11C178 13 170 39 154 39C138 39 132 15 110 16C94 17 94 30 82 30C70 30 64 13 42 13C22 13 12 16 0 18Z"
          fill="url(#sg)"
        />
        <path
          d="M0 0H1200V3C1148 5 1108 2 1058 4C1024 5 1010 10 990 10C972 10 970 23 959 23C948 23 946 9 922 9C896 9 880 4 844 6C816 7 812 29 797 29C782 29 778 9 748 9C718 9 702 18 684 18C666 18 656 6 626 6C592 6 584 15 568 15C552 15 544 6 516 7C486 8 476 31 461 31C446 31 440 10 414 10C394 10 392 20 381 20C370 20 362 6 332 6C298 6 282 11 260 11C238 11 226 5 202 6C176 8 168 26 153 26C138 26 132 9 108 10C92 10 92 19 81 19C70 19 64 8 40 8C20 8 12 10 0 12Z"
          fill="url(#sg2)"
        />
        <g fill="#fff" opacity=".88">
          <ellipse cx="154" cy="34" rx="2.4" ry="2.2" />
          <ellipse cx="462" cy="39" rx="2.6" ry="2.4" />
          <ellipse cx="798" cy="37" rx="2.6" ry="2.4" />
          <ellipse cx="960" cy="29" rx="2" ry="1.8" />
          <circle cx="462" cy="49" r="2.1" opacity=".78" />
          <circle cx="798" cy="48" r="1.9" opacity=".72" />
        </g>
      </svg>
      <div className="wbar-left">
        <button
          type="button"
          className="wb wsnow"
          id="snowBtn"
          aria-label={t('Анимация снега')}
          aria-pressed={snow}
          title={t('Анимация снега')}
          onClick={onToggleSnow}
        >
          <Snowflake size={13} aria-hidden="true" />
        </button>
      </div>
      <div className="wc controls window-controls">
        <button className="wb" type="button" aria-label={t('Свернуть')} title={t('Свернуть')} onClick={() => void control('minimize')}>
          <Minus size={14} aria-hidden="true" />
        </button>
        <button
          className="wb"
          type="button"
          aria-label={t('Развернуть или восстановить')}
          title={t('Развернуть или восстановить')}
          onClick={() => void control('toggleMaximize')}
        >
          <Square size={12} aria-hidden="true" />
        </button>
        <button className="wb wx close" type="button" aria-label={t('Закрыть')} title={t('Закрыть')} onClick={() => void control('hide')}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
