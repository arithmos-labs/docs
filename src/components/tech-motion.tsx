import type { ReactNode } from "react";
/**
 * Small animated technical illustrations (no characters), drawn in SVG with SMIL so they
 * need no CSS and sit on any background. Colours follow currentColor plus the Arithmos green.
 */
const GREEN = '#5fae8c';
const GOLD = '#d6a35a';
const mono = { fontFamily: "'DM Mono', monospace" } as const;

type Props = { className?: string; label?: string };

function Frame({ className = '', label, children, viewBox = '0 0 560 340' }: Props & { children: ReactNode; viewBox?: string }) {
  return (
    <svg viewBox={viewBox} role="img" aria-label={label} className={`block h-auto w-full ${className}`} fill="none">
      {children}
    </svg>
  );
}

/** Drifting math symbols around slowly turning orbits, like the Markets portfolio mark. */
export function FormulaMotion({ className, label = 'Mathematical symbols orbiting a computation core' }: Props) {
  const symbols = [['∫', 70, 80], ['π', 470, 60], ['Σ', 500, 260], ['√', 90, 270], ['∂', 260, 40], ['∞', 300, 300], ['Δ', 420, 160], ['λ', 140, 170]] as const;
  return (
    <Frame className={className} label={label}>
      <g stroke="currentColor" strokeOpacity=".28">
        <circle cx="280" cy="170" r="120" />
        <circle cx="280" cy="170" r="82" strokeDasharray="3 7" />
        <circle cx="280" cy="170" r="44" />
      </g>
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0 280 170" to="360 280 170" dur="28s" repeatCount="indefinite" />
        <circle cx="400" cy="170" r="5" fill={GREEN} />
        <circle cx="198" cy="170" r="4" fill="currentColor" fillOpacity=".55" />
      </g>
      <g>
        <animateTransform attributeName="transform" type="rotate" from="360 280 170" to="0 280 170" dur="18s" repeatCount="indefinite" />
        <circle cx="280" cy="88" r="4" fill={GOLD} />
      </g>
      <text x="280" y="178" textAnchor="middle" fill="currentColor" style={{ ...mono, fontSize: 18 }}>x·y=k</text>
      {symbols.map(([s, x, y], i) => (
        <text key={s} x={x} y={y} fill="currentColor" fillOpacity=".5" style={{ fontFamily: 'Georgia, serif', fontSize: 30 }}>
          {s}
          <animateTransform attributeName="transform" type="translate" values={`0 0; ${i % 2 ? 6 : -6} ${i % 3 ? -8 : 8}; 0 0`} dur={`${5 + (i % 4)}s`} repeatCount="indefinite" />
          <animate attributeName="fill-opacity" values=".25;.6;.25" dur={`${6 + (i % 3)}s`} repeatCount="indefinite" />
        </text>
      ))}
    </Frame>
  );
}

/** Validators in a ring passing a block; the block number counts up. */
export function NetworkMotion({ className, label = 'Validators passing blocks around the Arithmos network' }: Props) {
  const nodes = [[280, 50], [410, 120], [380, 270], [180, 270], [150, 120]] as const;
  const ring = nodes.map(([x, y]) => `${x},${y}`).join(' ') + ` ${nodes[0][0]},${nodes[0][1]}`;
  return (
    <Frame className={className} label={label}>
      <g stroke="currentColor" strokeOpacity=".22">
        {nodes.flatMap(([x1, y1], i) => nodes.slice(i + 1).map(([x2, y2], j) => <line key={`${i}-${j}`} x1={x1} y1={y1} x2={x2} y2={y2} />))}
      </g>
      <polyline points={ring} stroke={GREEN} strokeWidth="2" strokeDasharray="6 10">
        <animate attributeName="stroke-dashoffset" from="0" to="-160" dur="4s" repeatCount="indefinite" />
      </polyline>
      {nodes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="20" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".5" />
          <circle cx={x} cy={y} r="20" stroke={GREEN} strokeWidth="2" opacity="0">
            <animate attributeName="opacity" values="0;1;0" keyTimes="0;.1;.3" dur="6s" begin={`${i * 1.2}s`} repeatCount="indefinite" />
            <animate attributeName="r" values="20;30;20" keyTimes="0;.15;.3" dur="6s" begin={`${i * 1.2}s`} repeatCount="indefinite" />
          </circle>
          <text x={x} y={y + 4} textAnchor="middle" fill="currentColor" fillOpacity=".7" style={{ ...mono, fontSize: 10 }}>V{i + 1}</text>
        </g>
      ))}
      <rect x="-11" y="-11" width="22" height="22" fill={GOLD} stroke="currentColor" strokeOpacity=".6">
        <animateMotion dur="6s" repeatCount="indefinite" path={`M${ring.split(' ').join(' L')}`} />
      </rect>
      <text x="280" y="178" textAnchor="middle" fill="currentColor" style={{ ...mono, fontSize: 12, letterSpacing: 1.4 }}>QBFT · ~2s</text>
      <text x="280" y="198" textAnchor="middle" fill={GREEN} style={{ ...mono, fontSize: 11 }}>chain 7777002</text>
    </Frame>
  );
}

/** Source chain → 2 of 3 quorum → Arithmos, with a token travelling the path. */
export function FlowMotion({ className, label = 'A token moving from its source chain through a 2 of 3 quorum to Arithmos' }: Props) {
  const path = 'M142 200 C200 200 200 110 280 110 C360 110 360 200 420 200';
  return (
    <Frame className={className} label={label}>
      <path d={path} stroke="currentColor" strokeOpacity=".25" strokeWidth="2" />
      <path d={path} stroke={GREEN} strokeWidth="2" strokeDasharray="5 9">
        <animate attributeName="stroke-dashoffset" from="0" to="-140" dur="3s" repeatCount="indefinite" />
      </path>
      {[[30, 'SOURCE', 'vault'], [420, 'ARITHMOS', 'ledger']].map(([x, t, s]) => (
        <g key={String(t)}>
          <rect x={Number(x)} y="160" width="112" height="80" fill="currentColor" fillOpacity=".05" stroke="currentColor" strokeOpacity=".5" />
          <text x={Number(x) + 56} y="196" textAnchor="middle" fill="currentColor" style={{ ...mono, fontSize: 10, letterSpacing: 0.8 }}>{t}</text>
          <text x={Number(x) + 56} y="216" textAnchor="middle" fill="currentColor" fillOpacity=".55" style={{ ...mono, fontSize: 10 }}>{s}</text>
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle cx={240 + i * 40} cy="70" r="13" stroke="currentColor" strokeOpacity=".5" fill="currentColor" fillOpacity=".04" />
          {i < 2 && (
            <g opacity="0">
              <animate attributeName="opacity" values="0;0;1;1;0" keyTimes={`0;${0.3 + i * 0.08};${0.36 + i * 0.08};.9;1`} dur="5s" repeatCount="indefinite" />
              <circle cx={240 + i * 40} cy="70" r="13" fill={GREEN} />
              <path d={`M${234 + i * 40} 70 l4 5 l9 -10`} stroke="#fff" strokeWidth="2.4" />
            </g>
          )}
        </g>
      ))}
      <text x="280" y="38" textAnchor="middle" fill="currentColor" fillOpacity=".7" style={{ ...mono, fontSize: 10, letterSpacing: 1.3 }}>2 OF 3 ATTESTORS</text>
      <circle r="9" fill={GOLD} stroke="currentColor" strokeOpacity=".6">
        <animateMotion dur="5s" repeatCount="indefinite" path={path} keyPoints="0;0;1;1" keyTimes="0;.15;.75;1" calcMode="linear" />
      </circle>
    </Frame>
  );
}

/** Two signatures sliding into a lock; the lock turns green once both arrive. */
export function KeyMotion({ className, label = 'Two post-quantum signatures authorizing a ledger action' }: Props) {
  return (
    <Frame className={className} label={label}>
      <rect x="330" y="90" width="150" height="170" fill="currentColor" fillOpacity=".05" stroke="currentColor" strokeOpacity=".55" />
      <circle cx="405" cy="190" r="34" stroke="currentColor" strokeOpacity=".5" />
      <circle cx="405" cy="190" r="34" stroke={GREEN} strokeWidth="3" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.55;.6;.92;1" dur="5s" repeatCount="indefinite" />
      </circle>
      <line x1="405" y1="190" x2="405" y2="164" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <animateTransform attributeName="transform" type="rotate" values="0 405 190;0 405 190;120 405 190;120 405 190;0 405 190" keyTimes="0;.55;.62;.92;1" dur="5s" repeatCount="indefinite" />
      </line>
      {[['ML-DSA-87', 110, GREEN, 0], ['SLH-DSA', 150, GOLD, 0.12]].map(([t, y, c, d]) => (
        <g key={String(t)}>
          <rect x="0" y={Number(y) - 14} width="118" height="26" fill={String(c)} />
          <text x="59" y={Number(y) + 4} textAnchor="middle" fill="#fff" style={{ ...mono, fontSize: 11 }}>{t}</text>
          <animateTransform attributeName="transform" type="translate" values="40 0;40 0;290 0;290 0;40 0" keyTimes={`0;${0.12 + Number(d)};${0.42 + Number(d)};.92;1`} dur="5s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;1;1;1;0" keyTimes={`0;${0.1 + Number(d)};.5;.92;1`} dur="5s" repeatCount="indefinite" />
        </g>
      ))}
      <text x="405" y="290" textAnchor="middle" fill={GREEN} opacity="0" style={{ ...mono, fontSize: 12, letterSpacing: 1.3 }}>
        AUTHORIZED
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.6;.65;.92;1" dur="5s" repeatCount="indefinite" />
      </text>
      <g stroke="currentColor" strokeOpacity=".3">
        <path d="M60 230 h170 M60 250 h120 M60 270 h150" strokeDasharray="4 6" />
      </g>
    </Frame>
  );
}

/** Lines of code typing out, then a deploy check. */
export function CodeMotion({ className, label = 'Code typing out and deploying' }: Props) {
  const lines = ['const vault = await deploy()', 'await vault.lock(token, amount)', 'const proof = quorum(2, 3)', 'receiver.credit(proof)'];
  return (
    <Frame className={className} label={label}>
      <rect x="40" y="30" width="480" height="270" fill="currentColor" fillOpacity=".05" stroke="currentColor" strokeOpacity=".45" />
      <line x1="40" y1="60" x2="520" y2="60" stroke="currentColor" strokeOpacity=".3" />
      {['#d9604e', '#e3b34c', GREEN].map((c, i) => <circle key={c} cx={60 + i * 16} cy="45" r="5" fill={c} />)}
      {lines.map((l, i) => (
        <g key={l}>
          <clipPath id={`code-clip-${i}`}>
            <rect x="64" y={84 + i * 38} height="28" width="0">
              <animate attributeName="width" values="0;0;380;380;0" keyTimes={`0;${i * 0.17};${i * 0.17 + 0.15};.92;1`} dur="7s" repeatCount="indefinite" />
            </rect>
          </clipPath>
          <text x="66" y={104 + i * 38} clipPath={`url(#code-clip-${i})`} fill="currentColor" style={{ ...mono, fontSize: 15 }}>
            <tspan fill={GREEN}>{l.split(' ')[0]}</tspan> {l.split(' ').slice(1).join(' ')}
          </text>
        </g>
      ))}
      <g opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.72;.76;.92;1" dur="7s" repeatCount="indefinite" />
        <rect x="380" y="250" width="120" height="32" fill={GREEN} />
        <text x="440" y="271" textAnchor="middle" fill="#fff" style={{ ...mono, fontSize: 12, letterSpacing: 1.2 }}>DEPLOYED</text>
      </g>
    </Frame>
  );
}
