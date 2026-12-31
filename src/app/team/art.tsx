const paths = {
  link: "M10 13a5 5 0 0 0 7.5.5l3-3A5 5 0 0 0 13.4 3.4l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3A5 5 0 0 0 10.6 20.6l1.7-1.7",
  repo: "M5 19V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h1m11-4v4h-2M9 7v6m2 6v3l1.5-1 1.5 1v-3",
  down: "m6 9 6 6 6-6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  external: "M6 18 18 6M7 6h11v11",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1M12 14v3",
  check: "m4 12 5 5L20 6",
  plus: "M5 12h14M12 5v14",
  copy: "M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 15H3V5q0-2 2-2h10v1",
  users: "M2 20v-2q0-4 4-4h5q4 0 4 4v2m3-6q4 0 4 4v2M8.5 3a4 4 0 1 0 .01 0M16 3a4 4 0 0 1 0 8",
  time: "M12 2a10 10 0 1 0 .01 0M12 7v5l3 2",
  x: "M6 6l12 12M6 18 18 6",
  search: "M10 3a7 7 0 1 0 .01 0M15 15l6 6",
  eye: "M2 12q10-16 20 0-10 16-20 0M12 9a3 3 0 1 0 .01 0",
  edit: "m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z",
  more: "M5 12h.01m6.99 0h.01m6.99 0h.01",
  filter: "M3 6h18M6 12h12M10 18h4",
};
export function Icon({ name, size = 17 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3.6 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Artwork() {
  return (
    <svg className="art" viewBox="0 0 350 134" fill="none" aria-hidden>
      <defs>
        <linearGradient id="cover" x1="0" y1="0" x2=".95" y2="1">
          <stop stopColor="#7499ff" />
          <stop offset="1" stopColor="#3155e9" />
        </linearGradient>
        <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="#b8ccff" />
        </linearGradient>
        <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#8399cf" opacity=".4" />
        </pattern>
      </defs>
      <path fill="url(#dots)" d="M33 14h277v104H33z" />
      <g stroke="#8ea9f5" strokeDasharray="4 5" strokeWidth="1.5">
        <path d="M0 96h79c26 0 17-42 45-42h92c27 0 20 34 45 34h84" />
        <path d="M52 27h41c16 0 13 26 35 26M218 57c22 0 24-26 51-26h64" />
      </g>
      <g transform="translate(126 18) rotate(-8 51 46)">
        <path
          d="M4 16Q4 8 12 8H39L51 20H98Q106 20 106 28V87Q106 95 98 95H12Q4 95 4 87Z"
          fill="#2348c7"
        />
        <rect x="14" y="18" width="83" height="63" rx="6" fill="#a9c4ff" transform="rotate(-7 55 53)" />
        <rect
          x="12"
          y="24"
          width="86"
          height="59"
          rx="6"
          fill="url(#paper)"
          transform="rotate(3 55 53)"
        />
        <path
          d="M1 42Q0 34 9 34H101Q110 34 109 42L104 89Q103 96 95 96H15Q7 96 6 89Z"
          fill="url(#cover)"
          stroke="#8daaff"
        />
        <g transform="translate(38 46) scale(1.45)" stroke="white" strokeWidth="2" strokeLinecap="round">
          <path d={paths.lock} />
        </g>
      </g>
      {(
        [
          ["link", 65, 77, -12],
          ["users", 263, 15, 10],
        ] as const
      ).map(([name, x, y, deg]) => (
        <g key={name} transform={`translate(${x} ${y}) rotate(${deg} 17 17)`}>
          <rect y="3" width="34" height="34" rx="10" fill="#d9e4ff" />
          <rect width="34" height="34" rx="10" fill="white" stroke="#cddcff" />
          <path
            transform="translate(6 6) scale(.92)"
            d={paths[name]}
            stroke="#496fe8"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path stroke="#6587f0" strokeWidth="2" d="M108 17h10m-5-5v10M249 99h10m-5-5v10" />
    </svg>
  );
}
