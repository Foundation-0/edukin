// Pixel scenery shares a 240 × 80 grid. Counts and controls stay in the DOM.
const ink = '#1d2941'
const cloud = '<path fill="#fff9e3" d="M0 8h5V5h6V1h10v3h5v4h8v4H0z"/>'
const star = '<path fill="#fff6ad" d="M0 -2h1v2h2v1H1v2H0V1h-2V0h2z"/>'

export function sky(night: boolean, beacon: boolean) {
  const stars = [
    [16, 11],
    [87, 6],
    [62, 30],
    [34, 45],
    [132, 14],
    [171, 8],
    [217, 19],
    [190, 42],
    [123, 55],
  ]
  return `<svg class="st-land" viewBox="0 0 240 80" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges">
    <rect width="240" height="80" fill="${night ? '#353d77' : '#78c6ef'}"/>
    <path fill="${night ? '#5c5193' : '#99ddfa'}" d="M0 29h240v51H0z"/>
    <path fill="${night ? '#aa6c96' : '#c0ecf8'}" d="M0 44h240v36H0z"/>
    <path fill="${night ? '#f29c7f' : '#ffefb4'}" d="M0 55h240v25H0z"/>
    ${
      night
        ? stars.map(([x, y]) => `<g transform="translate(${x} ${y})">${star}</g>`).join('')
        : `<g class="st-cloud"><g transform="translate(10 18)">${cloud}</g>
      <g transform="translate(184 7)">${cloud}</g><g transform="translate(126 33)">${cloud}</g></g>`
    }
    <path fill="${night ? '#514580' : '#75b1c1'}" d="M0 40h8v6h9v4h8v5h10v6h32v-5h9v-8h9v-6h7v-6h7v7h6v8h9v5h23v5h39v-9h9v-8h8v-6h9v9h8v6h14v-7h9v-4h7v38H0z"/>
    <path fill="${night ? '#292e59' : '#397f84'}" d="M0 52h7v4h7v6h15v5h16v6h65v-7h19v-6h13v-5h12v3h14v6h17v4h27v-8h12v-5h16v25H0z"/>
    ${
      night
        ? `<path fill="${ink}" d="M0 70h13V60h4v-4h4v-3h4v3h4v4h4v10h24v-6h16v9h22v-8h11v-4h6v-3h4v3h6v4h13v7h49V59h5v-4h6v4h5v13h40v8H0z"/>
      <path fill="#ffde78" d="M19 63h3v4h-3zM25 63h3v4h-3zM112 68h3v4h-3zM190 63h4v5h-4z"/> `
        : '<path fill="#92c65d" d="M0 74h240v6H0z"/><path fill="#bee878" d="M0 74h240v2H0z"/>'
    }
    ${
      beacon
        ? `<g transform="translate(95 68)">
      <path class="st-ray" fill="#fff5ac" opacity=".65" d="M0 -16L-95 -32v23zM0 -16L145 -40v33z"/>
      <path fill="#192342" d="M-6 12V1h2v-14h-2v-6h2v-2h2v-2h4v2h2v2h2v6H4V1h2v11z"/>
      <path fill="#e58d79" d="M-3 -11h6v6h-6zM-4 1h8v6h-8z"/>
      <path fill="#ffe1ac" d="M-3 -5h6v6h-6zM-4 7h8v5h-8z"/>
      <path class="st-lens" d="M-3 -18h6v4h-6z"/>
    </g>`
        : ''
    }
  </svg>`
}

// A belt drives the pump. The windmill always has four sails. Each scoop
// reaches the upper trough once per turn and adds one drop to that turn’s row.
export function mill(scoops: number, turns: number, run: boolean) {
  const blades = [0, 90, 180, 270]
    .map(
      (angle) =>
        `<g transform="rotate(${angle})">
      <path fill="${ink}" d="M-2 0v-31h12v17H6v5H2v9z"/>
      <path fill="#fffae1" d="M0 -29h8v13H4v5H0z"/>
      <path fill="#e76742" d="M0 -27h8v4H0z"/>
    </g>`,
    )
    .join('')
  const cups = Array.from(
    { length: scoops },
    (_, j) =>
      `<g transform="rotate(${((j + 0.5) * 360) / scoops})">
      <path fill="${ink}" d="M-2 0v-18h-6v-10H5v4h3v8H2V0z"/>
      <path fill="#ffbd57" d="M-6 -26h9v4h3v4H-6z"/>
      <path fill="#5de8ff" d="M-4 -24h5v4h-5z"/>
    </g>`,
  ).join('')
  const period = Math.min(0.92, 2.4 / turns)
  const drops = run
    ? Array.from({ length: scoops * turns }, (_, j) => {
        const row = Math.floor(j / scoops)
        const delay = (period * (j + 0.5)) / scoops
        return `<path class="st-drop" style="animation-delay:${delay}s"
      transform="translate(${154 + 12 * (j % scoops)} ${68 - 7 * row})"
      fill="#61e7fe" d="M0 0h9v5H0zM2 -1h5v1H2z"/>`
      }).join('')
    : ''
  return `<svg viewBox="0 0 240 80" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges"
      style="--turn-time:${period}s;--cycles:${run ? turns : 0}">
    <path fill="${ink}" d="M19 76V56h4V34h-4v-4h5v-5h6v-5h6v-5h8v5h6v5h6v5h5v4h-4v22h4v20z"/>
    <path fill="#ffe6ab" d="M26 34h28v23h4v16H22V57h4z"/>
    <path fill="#d6996d" d="M48 34h6v23h4v16H48z"/>
    <path fill="#de6950" d="M28 31v-4h5v-5h5v-4h4v4h5v5h5v4z"/>
    <path fill="${ink}" d="M34 73V60h3v-4h6v4h3v13zM15 50h50v4H15z"/>
    <path fill="none" stroke="${ink}" stroke-width="3" d="M40 29l60 9v10l-60 -9z"/>
    <g transform="translate(40 34)"><g class="st-rotor">${blades}</g>
      <rect x="-5" y="-5" width="10" height="10" fill="${ink}"/><rect x="-3" y="-3" width="6" height="6" fill="#ffc956"/></g>
    <path fill="${ink}" d="M66 65h68v15H66zM102 19h54v12h-7v-3h-47z"/>
    <path fill="#37b7ec" d="M69 67h62v13H69zM102 21h52v8h-3v-4h-49z"/>
    <path fill="#b9ffff" d="M69 67h62v2H69z"/>
    <g transform="translate(100 43)">
      <circle r="20" fill="none" stroke="${ink}" stroke-width="6"/>
      <circle r="20" fill="none" stroke="#d98548" stroke-width="2"/>
      <g class="st-rotor">${cups}</g>
      <rect x="-5" y="-5" width="10" height="10" fill="${ink}"/><rect x="-3" y="-3" width="6" height="6" fill="#ffc956"/>
    </g>
    <path fill="${ink}" d="M145 28h84v50h-84z"/>
    <path fill="#345375" d="M148 31h78v44h-78z"/>
    ${Array.from({ length: 6 }, (_, j) => `<path fill="#bde6ef" d="M148 ${70 - j * 7}h4v1h-4z"/>`).join('')}
    ${drops}
  </svg>`
}

export function aqueduct() {
  return `<svg viewBox="0 0 240 80" preserveAspectRatio="none" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="${ink}" d="M0 35h240v11H0zM0 66h240v14H0z"/>
    <path fill="#b98976" d="M0 38h240v5H0zM0 69h240v5H0z"/>
    ${[0, 1, 2]
      .map(
        (i) => `<g transform="translate(${i * 80 + 16} 9)">
      <path fill="${ink}" d="M0 0h48v59H0z"/>
      <rect x="3" y="3" width="42" height="53" fill="#38567a"/>
      <svg x="3" y="3" width="42" height="53" overflow="hidden">
        <g class="st-water">
          <rect width="42" height="53" fill="#2896cf"/>
          <rect width="42" height="2" fill="#90fbfa"/>
        </g>
      </svg>
      ${Array.from({ length: 8 }, (_, y) => `<path fill="#caefff" d="M3 ${56 - (y + 1) * 6}h5v1H3z"/>`).join('')}
      <path fill="#fff" opacity=".24" d="M10 5h3v49h-3zM15 5h1v49h-1z"/>
    </g>`,
      )
      .join('')}
  </svg>`
}

export const lamp = `<svg viewBox="0 0 40 56" aria-hidden="true" shape-rendering="crispEdges">
  <path fill="${ink}" d="M19 0h2v8h7v4h4v4h4v21h-4v4h-4v4h-7v3h2v6h-6v-6h2v-3h-7v-4H8v-4H4V16h4v-4h4V8h7z"/>
  <path fill="#dd7960" d="M14 10h12v3H14zM14 40h12v3H14zM18 49h4v4h-4z"/>
  <path class="st-shell" d="M11 15h18v4h4v15h-4v4H11v-4H7V19h4z"/>
  <path class="st-heart" d="M15 15h10v23H15z"/>
  <path fill="${ink}" opacity=".35" d="M7 21h26v2H7zM7 30h26v2H7z"/>
  <g class="st-spark" transform="translate(21 26)">${star}</g>
</svg>`
