// Original, resolution-independent illustrations for the library and board.
const heart =
  'M0 62 C-18 38 -76 10 -64 -33 C-57 -61 -20 -65 0 -38 C20 -65 57 -61 64 -33 C76 10 18 38 0 62Z'
const star = 'M0 -23Q2 -2 16 0Q2 2 0 23Q-2 2 -16 0Q-2 -2 0 -23'
function Rays({ x = 300, y = 200 }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} fill="#ffc16e" opacity=".14">
      {Array.from({ length: 32 }, (_, i) => (
        <path key={i} d="M0 0L-18 -480H22Z" transform={'rotate(' + i * 11.25 + ')'} />
      ))}
    </g>
  )
}
function Sparkles() {
  return (
    <g fill="#ffdf90">
      {[
        [74, 118, 1],
        [115, 54, 0.4],
        [517, 144, 0.7],
        [463, 49, 0.72],
        [107, 303, 0.65],
        [40, 234, 0.5],
        [485, 321, 1],
        [550, 236, 0.5],
        [270, 32, 0.5],
        [188, 359, 0.48],
        [356, 348, 0.68]
      ].map(([x, y, s], i) => (
        <path key={i} d={star} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />
      ))}
    </g>
  )
}
function HeartsArt() {
  return (
    <>
      <rect width="600" height="390" fill="#9b2934" />
      <Rays />
      <circle cx="300" cy="200" r="171" fill="#ca4a3e" stroke="#ea8054" strokeWidth="2" />
      <circle
        cx="300"
        cy="200"
        r="163"
        stroke="#f1b075"
        fill="none"
        strokeDasharray="2 6"
        strokeWidth="3"
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={'translate(300 199) scale(' + side + ' 1)'} fill="#f1ac64">
          <path d="M0 146Q170 199 255 25Q176 207 0 151" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + (-15 - i * 6.5) + ' -87 -145) translate(0 156)'}
              d="M0 0Q4 26 36 27Q24 5 0 0Q18 -18 0 -34Q-6 -15 0 0"
            />
          ))}
        </g>
      ))}
      {[
        ['Q', -23, -66, 15],
        ['K', -5, -5, -10],
        ['A', 16, 59, 0]
      ].map(([rank, angle, x, y], i) => (
        <g
          key={i}
          transform={
            'translate(' + (300 + Number(x)) + ' ' + (196 + Number(y)) + ') rotate(' + angle + ')'
          }
        >
          <rect x="-88" y="-119" width="183" height="257" rx="14" fill="#3e1622" opacity=".52" />
          <rect
            x="-92"
            y="-130"
            width="184"
            height="258"
            rx="13"
            fill="#ffefd2"
            stroke="#5a2523"
            strokeWidth="3"
          />
          <rect
            x="-82"
            y="-120"
            width="164"
            height="238"
            rx="7"
            fill="none"
            stroke="#d5a568"
            strokeWidth="2"
          />
          {[0, 180].map((d) => (
            <g key={d} transform={'rotate(' + d + ')'} fill={i ? '#bf2f31' : '#172e39'}>
              <text
                x="-60"
                y="-79"
                fontFamily="Fraunces, Georgia"
                fontSize="41"
                fontWeight="650"
                textAnchor="middle"
              >
                {rank}
              </text>
              {i ? (
                <path transform="translate(-60 -60) scale(.19)" d={heart} />
              ) : (
                <path d="M-60 -75q-26 22 -2 19l-4 7h12l-4 -7q24 3 -2 -19" />
              )}
            </g>
          ))}
          {i === 0 ? (
            <path
              d="M0 -65Q-115 25 -39 36Q-18 39 -8 23L-24 60H24L8 23Q22 39 39 36Q115 25 0 -65"
              fill="#172e39"
            />
          ) : (
            <>
              <path d={heart} fill="#b52b32" />
              <path d="M0 61C-32 26 -86 -3 -57 -44Q-29 -74 0 -38Z" fill="#de4437" />
              <path
                d="M-51 -18Q-51 -46 -25 -43"
                fill="none"
                stroke="#f58764"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path d={star} transform="translate(38 -28) scale(.55)" fill="#ffde9c" />
            </>
          )}
        </g>
      ))}
      {[
        [80, 189, -24, 0.35],
        [503, 95, 23, 0.27],
        [172, 61, 15, 0.19],
        [523, 274, 18, 0.34],
        [95, 344, -9, 0.17]
      ].map(([x, y, a, s], i) => (
        <path
          key={i}
          d={heart}
          transform={'translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + s + ')'}
          fill="#fa7155"
          strokeWidth="6"
          stroke="#ffb06f"
        />
      ))}
      <Sparkles />
    </>
  )
}
function SpiteArt() {
  return (
    <>
      <rect width="600" height="390" fill="#322441" />
      <Rays />
      {[-1, 1].map((side, k) => (
        <g key={k} transform={'translate(300 200) scale(' + side + ' 1)'}>
          <path d="M196 -79L265 -147 245 -82 284 -99 202 26 228 -53 188 -30" fill="#edb460" />
          <path d="M121 107L173 127 214 97 179 166 68 141" fill="#ad5b56" />
          <path d="M235 38l17 28 -17 28 -17 -28Z" fill="#e99c51" />
        </g>
      ))}
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(376 205) rotate(14)' : 'translate(218 202) rotate(-16)'}>
          <rect
            x="-96"
            y="-137"
            rx="13"
            width="192"
            height="274"
            fill="#170e21"
            transform="translate(1 9)"
          />
          <rect
            x="-96"
            y="-137"
            rx="13"
            width="192"
            height="274"
            fill={i ? '#fff0cf' : '#152f3a'}
            stroke="#f5c578"
            strokeWidth="4"
          />
          <rect
            x="-86"
            y="-127"
            rx="7"
            width="172"
            height="254"
            fill="none"
            stroke="#dc9252"
            strokeWidth="2"
          />
          {[0, 180].map((d) => (
            <g key={d} fill={i ? '#ab3933' : '#f4bd70'} transform={'rotate(' + d + ')'}>
              <path d="M-66 -115l11 17 -11 17 -11 -17Z M66 -115l6 9 -6 9 -6 -9Z" />
              <path d="M-37 -107h74M-30 -102h60" stroke="#cc9256" strokeWidth="2" />
            </g>
          ))}
          <g transform={i ? 'scale(-1 1)' : ''} stroke="#311f34" strokeWidth="3" strokeLinejoin="round">
            <path
              d="M-62 77L-84 43 -31 55 1 26 31 55 78 40 54 84 30 70 0 104 -25 73Z"
              fill={i ? '#318486' : '#c7433b'}
            />
            <path d="M-42 42L-27 81 -7 65 4 89 32 55" fill="#e49c40" />
            <path d="M-55 -27Q-59 33 -19 59Q1 78 17 62Q54 37 56 -27Q3 -59 -55 -27Z" fill="#ffdda1" />
            <path d="M-51 -27Q-56 32 -15 59L-6 57 -20 26 -2 23 3 -42" fill="#de8151" stroke="none" />
            <path
              d="M-51 -24Q-87 -72 -72 -79Q-33 -88 0 -57Q34 -85 73 -69Q96 -54 80 -5Q65 -43 43 -16Z"
              fill={i ? '#247279' : '#be433d'}
            />
            <path
              d="M-24 -35C-20 -68 16 -111 49 -89Q16 -77 29 -34L12 -21Z"
              fill={i ? '#d44e39' : '#318486'}
            />
            <path d="M-55 -19Q-1 -50 55 -19L59 -33Q-3 -62 -61 -33Z" fill="#fac362" />
            {[
              [-73, -77],
              [50, -89],
              [80, -5],
              [0, 100]
            ].map(([x, y], j) => (
              <circle key={j} cx={x} cy={y} r="9" fill="#fbc755" />
            ))}
            <g fill="#321d32" stroke="none">
              <path
                d={
                  i
                    ? 'M-49 -12Q-17 -14 -10 6Q-36 6 -49 -12M48 -13Q20 -14 9 5Q33 7 48 -13'
                    : 'M-46 2Q-27 -22 -10 -1Q-26 -6 -46 2M43 2Q23 -26 9 -2Q25 -9 43 2'
                }
              />
              <path d={i ? 'M-32 47Q-7 11 30 45Q-4 33 -32 47' : 'M-37 16Q0 36 35 15Q-4 82 -37 16'} />
              <path d="M-2 -3L-9 20 7 18 -2 14Z" />
            </g>
            <path d="M-40 5l5 8 -5 7 -4 -8M37 5l5 8 -5 7 -4 -8" fill="#b52e39" stroke="none" />
          </g>
        </g>
      ))}
      <Sparkles />
    </>
  )
}
export function Port() {
  return (
    <>
      <rect width="600" height="390" fill="#68b5c1" />
      <Rays x={235} y={175} />
      <circle cx="234" cy="171" r="106" fill="#ffd178" />
      <path
        fill="#fff0c9"
        d="M0 115H170L125 108Q114 79 90 87Q44 39 6 94H0M600 95H469L505 90Q520 62 548 70Q575 33 600 47M83 165H356L271 159H180L137 155Z"
      />
      <path d="M0 156L78 121 197 203 280 177 328 200 511 112 600 161V290H0" fill="#508b9b" />
      <path d="M0 192L117 164 240 225 385 207 519 167 600 189V290H0" fill="#296577" />
      <path d="M0 245H600V390H0Z" fill="#12607b" />
      <path d="M0 247H600L600 281 493 272 333 297 178 283 0 320" fill="#389aa8" />
      {Array.from({ length: 39 }, (_, i) => (
        <path
          key={i}
          d={
            'M' +
            ((i * 157) % 595) +
            ' ' +
            (246 + ((i * 47) % 141)) +
            'l' +
            (15 + (i % 6) * 9) +
            ' -2 -6 5Z'
          }
          fill={i % 3 === 0 ? '#f9c880' : '#90d6cb'}
        />
      ))}
      <path
        d="M0 242H163L131 263H0M282 277L354 224 492 209 600 185V321L505 295 421 302Z"
        fill="#133e52"
      />
      <path d="M289 273L354 229 431 236 404 249 345 256ZM453 278L480 255 600 263V284Z" fill="#508581" />
      {[0, 48, 99, 465, 515, 559].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' ' + (i < 3 ? 197 - (i % 2) * 19 : 207 - i * 4) + ')'}>
          <path d="M0 56V0L18 -18H55V56Z" fill={i % 2 ? '#f2b455' : '#f8e5be'} />
          <path d="M17 -18L34 1V56H56V-17" fill="#ce7143" />
          <path d="M-4 1L16 -22H45L59 2H32L16 -14Z" fill="#952f30" />
          <path d="M7 9H14V20H7ZM19 9H26V20H19ZM10 30H21V53H10Z" fill="#194255" />
        </g>
      ))}
      <g transform="translate(403 106)">
        <path d="M-18 0H18L36 143H-36Z" fill="#ffedc9" />
        <path d="M-21 27H21L25 57H-25ZM-29 87H29L32 116H-32Z" fill="#d54d36" />
        <path d="M9 1H19L37 143H7Z" fill="#642638" opacity=".29" />
        <path
          d="M-30 -5H30L23 5H-24ZM-21 -6V-36H21V-6ZM-29 -35L0 -59 29 -35ZM-4 -54V-73H4V-54ZM-8 143V122Q0 109 8 122V143ZM-4 64H4V78H-4ZM-4 13H4V23H-4Z"
          fill="#1d3440"
        />
        <path d="M-15 -31H-6V-12H-15ZM-2 -31H6V-12H-2ZM10 -31H16V-12H10Z" fill="#ffcd53" />
      </g>
      <path d="M217 122V330" stroke="#183245" strokeWidth="6" />
      <path d="M218 123L274 137 218 147Z" fill="#d6412c" />
      <path d="M211 139Q185 194 91 299L211 286M225 160Q290 231 306 304L225 291" fill="#fff2cf" />
      <path d="M202 177L177 274 115 290ZM240 199L291 293 251 282Z" fill="#ebba78" />
      <path d="M74 309Q157 327 329 311L293 352H107Z" fill="#182d42" />
      <path d="M82 317Q181 341 320 321L313 329Q185 348 91 327Z" fill="#e7633c" />
      <path d="M6 350L119 344 227 353 332 343 412 353 600 327V390H0" fill="#0f455e" />
      <path d="M63 355L125 351 256 362 301 355 369 352 303 365 169 369Z" fill="#79bfbd" />
      {[
        [121, 58, 1],
        [184, 87, 0.62],
        [304, 61, 0.75],
        [323, 112, 0.5],
        [452, 154, 0.52]
      ].map(([x, y, z], i) => (
        <path
          key={i}
          transform={'translate(' + x + ' ' + y + ') scale(' + z + ')'}
          d="M-26 0Q-9 0 0 9Q9 -4 27 -4Q11 1 0 17Q-10 5 -26 0Z"
          fill="#193448"
        />
      ))}
    </>
  )
}
// The near half of a board, running away from the viewer.
function Ranks() {
  const x = (f: number, r: number) => 300 + (f - 4) * (52 + r * 14)
  return [0, 1, 2, 3].flatMap((row) =>
    Array.from({ length: 8 }, (_, i) => {
      const y = 172 + row * 48
      return (
        <path
          key={row + '-' + i}
          d={`M${x(i, row)} ${y}H${x(i + 1, row)}L${x(i + 1, row + 1)} ${y + 48}H${x(i, row + 1)}Z`}
          fill={(row + i) % 2 ? '#8b5e3c' : '#f3deb0'}
        />
      )
    })
  )
}
function Checker({
  x,
  y,
  size = 1,
  tall = 1,
  dark
}: {
  x: number
  y: number
  size?: number
  tall?: number
  dark?: boolean
}) {
  const [top, edge, line] = dark ? ['#3a2c30', '#1f161a', '#e9b864'] : ['#fff4d8', '#dcc394', '#4a3428']
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} stroke={line} strokeWidth="4">
      {Array.from({ length: tall }, (_, i) => (
        <g key={i} transform={'translate(0 ' + -i * 27 + ')'}>
          <path d="M-62 -26V0A62 27 0 0 0 62 0V-26Z" fill={edge} />
          <ellipse cy="-26" rx="62" ry="27" fill={top} />
          <ellipse cy="-26" rx="43" ry="18" fill="none" strokeWidth="2.5" />
        </g>
      ))}
    </g>
  )
}
function CheckersArt() {
  return (
    <>
      <rect width="600" height="390" fill="#6d2f4b" />
      <Rays x={300} y={150} />
      <circle cx="300" cy="150" r="128" fill="#f0a04b" opacity=".9" />
      <Ranks />
      <Checker x={430} y={222} size={0.72} dark />
      <Checker x={318} y={268} size={0.86} />
      {/* the jump */}
      <path
        d="M434 176C410 70 250 62 196 168"
        fill="none"
        stroke="#fff0c4"
        strokeWidth="6"
        strokeDasharray="3 15"
        strokeLinecap="round"
      />
      <path d="M178 150 192 184 220 160Z" fill="#fff0c4" />
      <Checker x={172} y={334} size={1.1} tall={2} dark />
      <path
        d="M126 272 116 214 146 236 172 194 198 236 228 214 218 272Q172 290 126 272Z"
        fill="#f2b93c"
        stroke="#5d3410"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <Checker x={470} y={346} size={1.15} />
      <Sparkles />
    </>
  )
}
function ChessArt() {
  return (
    <>
      <rect width="600" height="390" fill="#2c3f5c" />
      <Rays x={300} y={150} />
      <circle cx="300" cy="150" r="128" fill="#e9b864" opacity=".9" />
      <Ranks />
      {/* king */}
      <g
        transform="translate(232 300)"
        fill="#fff4d8"
        stroke="#4a3428"
        strokeWidth="4"
        strokeLinejoin="round"
      >
        <path d="M-58 20H58V0L42 -16 24 -108 46 -124 30 -156H-30L-46 -124 -24 -108 -42 -16 -58 0Z" />
        <path d="M-9 -156V-180H-26V-198H-9V-216H9V-198H26V-180H9V-156Z" />
        <path d="M-30 -108H30M-42 -16H42" fill="none" />
      </g>
      {/* knight */}
      <g
        transform="translate(392 318)"
        fill="#2b2226"
        stroke="#e9b864"
        strokeWidth="4"
        strokeLinejoin="round"
      >
        <path d="M-52 16H56V-6L40 -20C46 -62 22 -74 18 -84L62 -82 70 -106 40 -146 14 -166 10 -190 -10 -168C-44 -156 -58 -112 -46 -20L-52 -6Z" />
        <circle cx="14" cy="-132" r="6" fill="#e9b864" stroke="none" />
      </g>
      <Sparkles />
    </>
  )
}
function SeaBattleArt() {
  return (
    <>
      <rect width="600" height="390" fill="#e0763f" />
      <Rays x={196} y={196} />
      <circle cx="196" cy="186" r="98" fill="#ffd58a" />
      <path
        d="M0 92H150L118 82Q104 56 76 68Q44 30 8 70H0M600 66H452L488 58Q506 30 536 42Q566 14 600 30M330 128H540L492 116H400Z"
        fill="#ffe3b4"
        opacity=".75"
      />
      <path d="M0 222L90 204 170 214 300 200 420 216 520 198 600 210V390H0Z" fill="#245a78" />
      {/* far ship, burning */}
      <g transform="translate(92 214)">
        <path d="M-62 -14H58L44 8H-50Z" fill="#1d3a50" />
        <path d="M-24 -14V-32H-4V-44H12V-32H26V-14ZM2 -44V-66H6V-44Z" fill="#1d3a50" />
        <path d="M18 -18Q2 -46 20 -74Q24 -54 38 -60Q50 -36 34 -16Z" fill="#e2431e" />
        <path d="M24 -18Q16 -36 26 -50Q38 -34 32 -18Z" fill="#ffc451" />
        <path
          d="M26 -74Q4 -98 26 -118Q16 -140 44 -148Q66 -140 56 -120Q66 -96 42 -84Z"
          fill="#3a3540"
          opacity=".7"
        />
      </g>
      <path d="M0 236L120 228 260 240 400 226 600 240V390H0Z" fill="#1b4b69" />
      {/* near ship, firing */}
      <g strokeLinejoin="round">
        <path d="M168 262H574L590 244H600V330H206Z" fill="#14283a" />
        <path d="M150 256H600V268H174Z" fill="#f3dcae" />
        <path d="M196 300H600V312H202Z" fill="#b8402c" />
        <path d="M376 256V204H402V168H452V204H492V256Z" fill="#8fa3a8" />
        <path d="M402 168H452V180H402ZM376 204H492V214H376Z" fill="#f3dcae" />
        <path
          d="M410 186H420V196H410ZM428 186H438V196H428ZM388 224H400V238H388ZM412 224H424V238H412ZM436 224H448V238H436Z"
          fill="#14283a"
        />
        <path d="M424 168V96H430V168ZM404 116H450V122H404ZM412 136H442V141H412Z" fill="#14283a" />
        <path d="M430 98L470 106 430 116Z" fill="#d6412c" />
        <path d="M500 256V190H534V256Z" fill="#5f7680" />
        <path d="M498 190H536V204H498Z" fill="#b8402c" />
        <path d="M284 256V230Q286 216 304 214H342Q356 218 358 232V256Z" fill="#8fa3a8" />
        <path d="M290 222L198 186 202 176 300 208ZM288 240L190 212 193 202 296 228Z" fill="#14283a" />
        <path d="M284 244H358V256H284Z" fill="#5f7680" />
      </g>
      <path
        d="M196 180L172 190 176 172 148 178 162 162 140 148 166 148 162 128 180 144 192 126 194 148 214 148 200 164Z"
        fill="#ffe9a6"
      />
      <path d="M188 168L172 172 174 160 162 156 176 152 182 142 188 156Z" fill="#f08a2c" />
      {/* shell splashes */}
      {[
        [66, 318, 1],
        [136, 352, 0.7]
      ].map(([x, y, z]) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ') scale(' + z + ')'} fill="#e6f7f3">
          <path d="M-22 0Q-20 -50 -34 -74Q-12 -54 -8 -28Q-8 -80 2 -106Q12 -76 10 -28Q16 -52 36 -66Q22 -40 24 0Z" />
          <ellipse cx="0" cy="2" rx="46" ry="9" fill="#8fd0d2" />
        </g>
      ))}
      <path d="M0 330L110 322 230 334 380 318 600 334V390H0Z" fill="#123a56" opacity=".86" />
      <path
        d="M30 348H110L96 353H44ZM240 342H372L350 348H262ZM430 362H560L540 368H452Z"
        fill="#79bfbd"
      />
      <g transform="translate(92 206)" fill="none" stroke="#fff0c4" strokeWidth="4">
        <circle r="62" />
        <path d="M0 -78V-44M0 78V44M-78 0H-44M78 0H44" />
      </g>
    </>
  )
}
export function Art({ id }: { id: string }) {
  return (
    <div className="art" aria-hidden="true">
      <svg viewBox="0 0 600 390" preserveAspectRatio="xMidYMid slice">
        {id === 'hearts' ? (
          <HeartsArt />
        ) : id === 'spite' ? (
          <SpiteArt />
        ) : id === 'chess' ? (
          <ChessArt />
        ) : id === 'checkers' ? (
          <CheckersArt />
        ) : id === 'seabattle' ? (
          <SeaBattleArt />
        ) : (
          <Port />
        )}
        <path
          d="M12 39Q39 39 39 12H561Q561 39 588 39V351Q561 351 561 378H39Q39 351 12 351Z"
          fill="none"
          stroke="#ffe6a6"
          opacity=".65"
          strokeWidth="2"
        />
      </svg>
    </div>
  )
}
