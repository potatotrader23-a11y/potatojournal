import { CoastVehicle } from './art';

export function CoastIsland({
  app,
}: {
  app: 'journal' | 'finance' | 'workout';
}) {
  return (
    <svg
      className="coast-island coast-only"
      viewBox="0 0 340 190"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <rect
        width="340"
        height="190"
        fill={
          app === 'journal'
            ? '#5a1f9e'
            : app === 'finance'
              ? '#b02a9c'
              : '#ff726d'
        }
      />
      <circle
        cx={app === 'journal' ? '222' : '216'}
        cy="120"
        r="46"
        fill="#ffe27a"
      />
      <rect y="132" width="340" height="58" fill="#18b9bf" />
      <path
        d="M40 152C60 118 120 108 170 108S286 118 302 152Z"
        fill="#ffc98a"
      />
      <path
        d="M40 152C90 146 250 146 302 152C290 166 60 166 40 152Z"
        fill="#e79a5e"
      />
      {app === 'journal' && (
        <g fill="none">
          <path
            d="M60 116C96 116 106 66 140 66S176 88 206 88S250 48 290 40"
            stroke="#1b0a38"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M60 116C96 116 106 66 140 66S176 88 206 88S250 48 290 40"
            stroke="#fff0a0"
            strokeWidth="2.5"
          />
          <path
            d="M100 92V128M140 66V124M180 84V122M220 86V124M260 56V132"
            stroke="#1b0a38"
            strokeWidth="4"
          />
          <g transform="translate(140 58) scale(.49)">
            <CoastVehicle name="car" />
          </g>
        </g>
      )}
      {app === 'finance' && (
        <g>
          <path d="M112 84H228V140H112Z" fill="#8a4a2a" />
          <path
            d="M112 84C112 62 130 54 170 54S228 62 228 84Z"
            fill="#b8683a"
          />
          <path
            d="M112 84H228M140 56V140M200 56V140"
            stroke="#1b0a38"
            strokeWidth="5"
          />
          <path d="M158 78H182V100H158Z" fill="#ffd23f" />
          <g fill="#ffd23f" stroke="#1b0a38" strokeWidth="3">
            {[140, 131, 122].map((y) => (
              <ellipse key={y} cx="252" cy={y} rx="17" ry="6" />
            ))}
            <ellipse cx="88" cy="140" rx="17" ry="6" />
            <ellipse cx="88" cy="131" rx="17" ry="6" />
          </g>
        </g>
      )}
      {app === 'workout' && (
        <g fill="#2ee6c5" stroke="#1b0a38" strokeWidth="4">
          <path d="M120 106H222" strokeWidth="9" strokeLinecap="round" />
          <rect x="92" y="78" width="18" height="56" rx="6" />
          <rect x="112" y="86" width="14" height="40" rx="5" />
          <rect x="232" y="78" width="18" height="56" rx="6" />
          <rect x="216" y="86" width="14" height="40" rx="5" />
        </g>
      )}
      <g transform="translate(58 128) scale(.42)" fill="#1b0a38">
        <path d="M-7 30C-2 -30 2 -130 24 -214L33 -212C18 -130 14 -30 15 30Z" />
        <path d="M26 -208C-6 -257 -57 -267 -110 -250C-60 -248 -35 -229 3 -217C-46 -233 -73 -217 -96 -198C-47 -211 -15 -204 20 -206C-22 -197 -43 -180 -93 -159C-53 -168 -19 -180 26 -202C32 -177 21 -155 9 -136C43 -150 53 -175 34 -205C63 -203 95 -177 117 -157C110 -183 82 -206 40 -210C85 -213 111 -207 140 -194C125 -229 81 -233 42 -218C59 -244 52 -260 41 -280C29 -263 20 -227 26 -208Z" />
      </g>
    </svg>
  );
}
