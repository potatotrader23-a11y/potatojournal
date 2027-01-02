// What stands on the coast of each app. Drawn to the height of its heading, so
// nothing is stretched: the sea starts at 174 of 230.

const lamps = Array.from({ length: 12 }, (_, at) => {
  const angle = (at / 12) * Math.PI * 2;
  return [Math.cos(angle), Math.sin(angle)].map((side) => side * 62);
});

function Buoy() {
  return (
    <g className="os-prop-bob">
      <path d="M232 178Q290 200 348 178L334 199H246Z" fill="#ff4f98" />
      <path d="M232 178Q290 200 348 178" stroke="#fff4ee" strokeWidth="5" />
      <path
        d="M254 180L280 82H300L326 180M262 150H318M271 116H309"
        stroke="#fff4ee"
        strokeWidth="6"
      />
      <g className="os-prop-swing">
        <path d="M290 118V126" stroke="#1b0a38" strokeWidth="4" />
        <path
          d="M268 158C272 150 270 126 290 126S308 150 312 158Z"
          fill="#ffd23f"
          stroke="#1b0a38"
          strokeWidth="3"
        />
        <circle cx="290" cy="163" r="5" fill="#1b0a38" />
      </g>
      <path d="M279 82V72Q290 60 301 72V82Z" fill="#24105a" />
      <circle className="os-prop-blink" cx="290" cy="74" r="7" fill="#3ff0cf" />
    </g>
  );
}

function Signpost() {
  return (
    <g>
      <path
        d="M186 184Q240 160 294 161T402 184Q350 196 294 196T186 184Z"
        fill="#ffb45e"
      />
      <path
        d="M186 184Q294 200 402 184"
        stroke="#a8eef1"
        strokeWidth="2.500"
        opacity=".7"
      />
      <path d="M293 186V46" stroke="#1b0a38" strokeWidth="13" />
      <path d="M293 186V46" stroke="#8a4a7c" strokeWidth="7" />
      <g stroke="#1b0a38" strokeWidth="3.500">
        <path d="M250 52H344L362 66 344 80H250Z" fill="#ff4f98" />
        <path d="M336 86H246L228 100 246 114H336Z" fill="#3ff0cf" />
        <path d="M258 120H338L355 133 338 146H258Z" fill="#ffd23f" />
      </g>
      <path
        d="M264 66H328M252 100H320M271 133H323"
        stroke="#1b0a38"
        strokeWidth="5"
        strokeDasharray="17 9"
      />
      <path
        d="M226 180Q220 158 206 152M226 180Q226 154 220 142M226 180Q232 158 246 152"
        stroke="#2c8f6d"
        strokeWidth="5"
      />
    </g>
  );
}

function Boardwalk() {
  return (
    <g>
      <path d="M268 178L300 96 332 178" stroke="#fff4ee" strokeWidth="5" />
      <g transform="translate(300 96)">
        <g className="os-prop-turn">
          <circle r="62" stroke="#ff4f98" strokeWidth="5" />
          <circle r="47" stroke="#8f7bff" strokeWidth="2.500" />
          <path
            d="M-62 0H62M0 -62V62M-44 -44L44 44M44 -44L-44 44"
            stroke="#fff4ee"
            strokeWidth="2"
            opacity=".75"
          />
          {lamps.map(([x, y], at) => (
            <circle
              key={at}
              cx={x.toFixed(1)}
              cy={y.toFixed(1)}
              r="6.500"
              fill={['#ffd23f', '#3ff0cf', '#ff8cc0'][at % 3]}
              stroke="#1b0a38"
              strokeWidth="2"
            />
          ))}
        </g>
        <circle r="8" fill="#ffd23f" stroke="#1b0a38" strokeWidth="3" />
      </g>
      <g stroke="#1b0a38" strokeWidth="3">
        <path d="M168 178V138H236V178Z" fill="#3a1766" />
        <path
          d="M160 138L172 116H232L244 138Q237 146 230 138Q223 146 216 138Q209 146 202 138Q195 146 188 138Q181 146 174 138Q167 146 160 138Z"
          fill="#ff4f98"
        />
        <path d="M181 152H223V178H181Z" fill="#ffd77e" />
      </g>
      <path
        d="M140 178H400V187H140ZM152 187V216M192 187V220M232 187V220M272 187V220M312 187V220M352 187V220"
        fill="#1b0a38"
        stroke="#1b0a38"
        strokeWidth="6"
      />
      <path d="M140 178H400" stroke="#ffe18b" strokeWidth="2.500" />
    </g>
  );
}

function DriveIn() {
  return (
    <g>
      <path
        d="M216 178V60M366 178V60M216 178L200 190M366 178L382 190"
        stroke="#1b0a38"
        strokeWidth="9"
      />
      <path
        className="os-prop-screen"
        d="M200 42H382V140H200Z"
        fill="#fff4ee"
        stroke="#1b0a38"
        strokeWidth="6"
      />
      <clipPath id="os-drive-in">
        <path d="M206 48H376V134H206Z" />
      </clipPath>
      <g clipPath="url(#os-drive-in)">
        <path d="M206 48H376V134H206Z" fill="#ffb9a0" />
        <circle cx="291" cy="106" r="31" fill="#ffd23f" />
        <path
          d="M206 110L238 92 262 106 300 84 336 108 376 90V134H206Z"
          fill="#8b3c8f"
        />
        <path d="M206 124H376V134H206Z" fill="#3a1766" />
      </g>
      <path d="M140 184H400V192H140Z" fill="#1b0a38" />
      {[178, 262, 340].map((x, at) => (
        <g key={x} transform={`translate(${x} 184)`}>
          <path
            d="M-26 0V-9Q-24 -14 -14 -14L-7 -23H11L18 -14Q27 -13 28 0Z"
            fill={['#3ff0cf', '#ff4f98', '#ffb45e'][at]}
            stroke="#1b0a38"
            strokeWidth="3"
          />
          <path d="M-6 -14L-3 -20H9L13 -14Z" fill="#1b0a38" />
          <path
            d="M-15 1A1 1 0 0 0 -14 1M17 1A1 1 0 0 0 18 1"
            stroke="#1b0a38"
            strokeWidth="10"
          />
        </g>
      ))}
    </g>
  );
}

function Lighthouse() {
  return (
    <g>
      <path
        className="os-prop-beam"
        d="M296 62L-120 -6V104Z"
        fill="#ffe681"
        opacity=".3"
      />
      <path d="M244 178Q262 158 296 160T352 178L372 200H226Z" fill="#1b0a38" />
      <g stroke="#1b0a38" strokeWidth="3.500">
        <path d="M268 170L279 78H313L324 170Z" fill="#fff4ee" />
        <path d="M271 146L274.500 116H317.500L321 146Z" fill="#ff4f98" />
        <path d="M277 96L279 78H313L315 96Z" fill="#ff4f98" />
        <path d="M268 78H324V70H268Z" fill="#24105a" />
        <path d="M281 70V48H311V70Z" fill="#ffd23f" />
        <path d="M274 48L296 28 318 48Z" fill="#24105a" />
        <path d="M288 170V156Q296 146 304 156V170Z" fill="#24105a" />
      </g>
      <path
        d="M289 127Q290 118 297 118T304 126Q304 131 297 133V138M297 144V144.500"
        stroke="#fff4ee"
        strokeWidth="4.500"
      />
    </g>
  );
}

const props = {
  reminders: Buoy,
  links: Signpost,
  arcade: Boardwalk,
  shows: DriveIn,
  trivia: Lighthouse,
};
export type PropName = keyof typeof props;
export const isProp = (name: string): name is PropName =>
  Object.hasOwn(props, name);

export function SceneProp({ name }: { name: PropName }) {
  const Shape = props[name];
  return (
    <svg
      className="os-prop"
      data-prop={name}
      viewBox="0 0 400 230"
      preserveAspectRatio="xMaxYMid meet"
      focusable="false"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Shape />
    </svg>
  );
}
