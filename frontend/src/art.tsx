export function Logo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" width="37">
      <rect width="40" height="40" rx="12" fill="#075b4c" />
      <path fill="#adf1c6" d="M10 29V12q0-3 3-3h6q8 0 8 6 0 3-3 5L10 31Z" />
      <path fill="white" d="m11 31 13-12q7 0 7 6t-7 6z" />
      <circle cx="24.5" cy="25" r="2.1" fill="#075b4c" />
    </svg>
  );
}

export function Valley() {
  const pine = (x: number, y: number, h: number, c: string, i: string) => (
    <g
      key={i}
      transform={"translate(" + x + " " + y + ") scale(" + h / 100 + ")"}
      fill={c}
    >
      <path d="M-2 0h4v-13h24L15-29h6L9-47h6L6-64h5L0-100l-11 36h5l-10 17h7l-13 18h7l-12 16h25Z" />
    </g>
  );
  return (
    <svg
      className="valley"
      aria-hidden="true"
      viewBox="0 0 620 245"
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="sky" x1="0" x2="1" y1="0" y2=".6">
          <stop stopColor="#064336" />
          <stop offset=".58" stopColor="#096456" />
          <stop offset="1" stopColor="#73be98" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#074b40" />
          <stop offset=".35" stopColor="#074b40" stopOpacity=".97" />
          <stop offset=".74" stopColor="#074b40" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lake" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#82c7aa" />
          <stop offset="1" stopColor="#207b72" />
        </linearGradient>
        <linearGradient id="sun" x1="0" x2=".1" y1="0" y2="1">
          <stop stopColor="#fff5b7" />
          <stop offset="1" stopColor="#facb75" />
        </linearGradient>
        <path
          id="bird"
          d="M-7-3Q-2-3 0 1Q2-4 8-4"
          fill="none"
          stroke="#093e36"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h620v245H0z" />
      {[48, 67, 86].map((r) => (
        <circle key={r} r={r} cx="494" cy="92" fill="#ffe9a4" opacity=".07" />
      ))}
      <circle cx="494" cy="92" r="36" fill="url(#sun)" />
      <g opacity=".5" strokeWidth="1.1" strokeLinecap="round" stroke="#e6ecd4">
        <path d="M374 83h66m-18-6h41m54 5h37m-14-4h24m-174 8h27m98 8h13" />
      </g>
      <g fill="#a4d8b2">
        {[
          [319, 38],
          [420, 50],
          [378, 22],
          [557, 45],
          [346, 80],
          [469, 28],
          [404, 61],
          [586, 19],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.3" />
        ))}
      </g>
      <use href="#bird" x="447" y="46" />
      <use href="#bird" transform="translate(429 57) scale(.7)" />
      <use href="#bird" transform="translate(465 41) scale(.56)" />
      <path
        fill="#72b599"
        d="m240 138 110-50 25 13 32-12 41 22 18-6 29 12 50-24 27 6 48-18v104H240Z"
      />
      <path
        fill="#489681"
        d="m219 106 122-20 26 13 28 6 27 14 38 8 30 14 65-34 26 2 39-32v97H219Z"
      />
      <path
        fill="#247c70"
        d="m272 110 37-18 28 19 37 9 39 16 28-3 47 13 43-18 19-7 23-14 47-10v91H272Z"
      />
      <path fill="url(#lake)" d="M300 152h320v93H300z" />
      {Array.from({ length: 37 }, (_, i) => (
        <path
          key={i}
          d={
            "M" +
            (398 + ((i * 57) % 169)) +
            " " +
            (154 + ((i * 11) % 82)) +
            "h" +
            (8 + (i % 7) * 4)
          }
          stroke="#b0ddbf"
          opacity=".53"
        />
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d={
            "M" +
            (486 - ((i * 13) % 23)) +
            " " +
            (154 + i * 3.8) +
            "h" +
            (((i * 7) % 35) + 10)
          }
          stroke="#ffe5a4"
          strokeWidth="1.6"
          opacity={0.87 - i * 0.04}
        />
      ))}
      <path fill="#136658" d="M620 107q-55 2-85 29l-47 16h132Z" />
      {Array.from({ length: 31 }, (_, i) =>
        pine(
          505 + 4 * i,
          150 - i * 1.18,
          10 + ((i * 5) % 16),
          "#136658",
          "r" + i,
        ),
      )}
      <path
        fill="#0e6054"
        d="m200 95 110 12 51 22 47 13 51 15-62 6-48 31H200Z"
      />
      {Array.from({ length: 25 }, (_, i) =>
        pine(
          329 + i * 5,
          126 + i * 1.33,
          (36 - i) * (1 + (i % 3) * 0.24),
          "#0e6054",
          "l" + i,
        ),
      )}
      <path
        fill="#074a41"
        d="M620 143 582 155 554 167 518 176 558 182 620 184Z"
      />
      {Array.from({ length: 19 }, (_, i) =>
        pine(
          541 + i * 5,
          173 - i * 1.44,
          15 + i * 2.2 + ((i * 23) % 19),
          "#074a41",
          "b" + i,
        ),
      )}
      <path fill="#05392f" d="M620 180Q576 187 550 205t-97 40h167Z" />
      {[
        [605, 205, 144],
        [571, 213, 90],
        [548, 227, 57],
        [529, 235, 40],
        [584, 223, 66],
        [618, 236, 117],
      ].map(([x, y, h]) => pine(x, y, h, "#05392f", "s" + x))}
      <path
        fill="#074437"
        d="M200 123 351 152 402 177 443 183 389 197 381 222 469 245H200Z"
      />
      {[
        [361, 186, 78],
        [389, 190, 65],
        [406, 190, 40],
        [336, 178, 113],
        [315, 180, 70],
      ].map(([x, y, h]) => pine(x, y, h, "#074437", "c" + x))}
      <path d="M0 0h620v245H0z" fill="url(#mist)" />
    </svg>
  );
}

export function Bike() {
  return (
    <svg viewBox="0 0 176 105" className="bike" aria-hidden="true">
      <circle cx="95" cy="52" r="48" fill="#ffedc6" />
      <path d="M24 87 43 61l15 3 35-39 25 35 14-9 25 36" fill="#f6ce88" />
      <path d="m78 42 15-17 13 19-12-7-4 4-4-3Z" fill="#fff9eb" />
      <ellipse cx="89" cy="94" rx="86" ry="5" fill="#eed6aa" opacity=".7" />
      {[37, 137].map((x) => (
        <g key={x} transform={"translate(" + x + ",72)"}>
          <circle r="20.5" fill="#fffaf0" stroke="#172e31" strokeWidth="8" />
          <circle r="13" fill="none" stroke="#7c8683" strokeWidth="2" />
          {[0, 45, 90, 135].map((a) => (
            <path
              key={a}
              d="M-13 0H13"
              transform={"rotate(" + a + ")"}
              stroke="#9ca5a2"
              strokeWidth="1.6"
            />
          ))}
          <circle r="6" fill="#284345" />
        </g>
      ))}
      <g
        stroke="#143d3b"
        strokeWidth="5"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="m37 71 23-31 22 34-45-2m42-24 33-10-18 34H77L54 44l-30-6m113 34-29-53H95m25 36a29 29 0 0 1 34-5" />
        <path
          stroke="#849593"
          strokeWidth="3"
          d="m137 72-22-39m-22 19 8 15q2 11-7 11H29"
        />
        <path stroke="#3e5554" strokeWidth="7" d="M26 76h39" />
      </g>
      <path
        fill="#075f53"
        d="m53 45 24-2 3 11-11 9H53zm21-7q17-16 35-2l-1 7-25 6-10-5Z"
      />
      <path fill="#46aa8c" d="M81 36q11-9 24-1l-13 1-9 5Z" />
      <path
        stroke="#203837"
        strokeWidth="7"
        strokeLinecap="round"
        d="m31 36 42 6"
      />
      <circle cx="82" cy="66" r="11" fill="#345454" />
      <circle cx="82" cy="66" r="6" fill="#95a29a" />
      <circle
        cx="122"
        cy="31"
        r="7"
        fill="#ffd783"
        stroke="#193938"
        strokeWidth="3"
      />
      <path d="m84 54 11-3 4 12-10 2Z" fill="#273e3d" />
      <path
        d="m18 35 8 1"
        stroke="#e47839"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
