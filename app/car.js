import { isModern, paints } from './teams.js'
// One SVG unit represents 10 mm. The year-specific width and maximum wheelbase
// are fixed in the same viewport. Bodywork and livery are original illustrations.
export function chassis(c) {
  const modern = c.rules26 ?? isModern(c.team)
  const key = c.team >= 476 ? c.team - 476 : c.team >= 220 ? c.team - 220 : c.team
  const [body, trim, accent] = ((c.custom || !paints[c.team]) && c.livery?.length
    ? c.livery
    : paints[c.team]) || ['#596775', '#b7c4cb', '#21252c']
  const base = body || '#475362',
    line = trim || '#ced6da',
    edge = accent || '#15181a'
  const rubber =
    { 16: '#ff464d', 17: '#ffd43c', 18: '#fafafa', 7: '#2cda69', 8: '#4793ff' }[c.compound] || '#717b88'
  const rear = modern ? 446 : 466,
    width = modern ? 95 : 100,
    shift = rear - 466
  const number = Number.isInteger(c.number) && c.number > 0 && c.number < 100 ? c.number : ''
  const sideWidth =
    { 0: 66, 1: 71, 2: 69, 3: 67, 4: 70, 5: 68, 6: 70, 7: 68, 8: 71, 9: 69, 10: 67 }[key] || 68
  const pod = sideWidth - (modern ? 5 : 0)
  const wheel = (y, w) => `<g transform="translate(${width - w} ${y - 36})">
 <rect width="${w}" height="72" rx="6" fill="#050607" stroke="#464c52" stroke-width="1.2"/>
 <rect x="2" y="1" width="${w - 4}" height="70" rx="6" fill="url(#rubber)"/>
 <path stroke="${rubber}" stroke-width="1.6" opacity=".9" d="M3 6v60M${w - 3} 6v60"/>
 <path stroke="#73777a" opacity=".4" d="M6 5v62m${w - 12} 0V5"/>
 <path stroke="#07090b" stroke-width="2.8" d="${[0, 1, 2].map((i) => 'M' + (8 + (i * (w - 16)) / 2) + ' 2v68').join(' ')}" opacity="${[7, 8].includes(c.compound) ? 0.9 : 0.16}"/>
 <path d="M7 2h${w - 14}M7 70h${w - 14}" stroke="#64686c" opacity=".4"/></g>`
  const nose = key === 2 ? '#fcd233' : key === 8 ? '#ff8b21' : key === 0 ? '#151a20' : base
  const graphic =
    [
      'M14 171L33 221 59 235 65 268 36 239 18 224Z',
      'M26 203L61 211 65 236 52 244 28 220Z',
      'M16 316Q36 233 59 227L56 270 38 262 23 325Z',
      'M15 180L64 231 55 258 15 205Z',
      'M25 194L59 213 61 223 27 206Z',
      'M18 197L63 221 59 296 35 260Z',
      'M16 170L65 244 43 250 21 211Z',
      'M27 194L66 219 54 284 48 225Z',
      'M18 188Q32 209 66 215L53 305 47 233 28 224Z',
      'M21 183L63 215 67 268 45 230Z',
      'M25 190L66 237 56 302 24 232Z',
    ][key] || 'M20 185L61 225 50 262Z'
  const half = `<g id="side">
 <path d="M0 21 Q40 12 92 27L${width} 63Q57 51 39 50L0 61Z" fill="#0b1016" stroke="#626973"/>
 <path d="M0 21Q42 11 89 26L${width - 5} 38Q40 24 0 36Z" fill="${base}"/>
 <path d="M13 31Q43 22 ${width - 3} 36M12 41Q47 32 ${width - 2} 45M13 53Q45 38 ${width - 1} 56" stroke="${line}" stroke-width="1.8" fill="none"/>
 <path d="M${width - 3} 20v47l-7-7-2-36Z" fill="${edge}" stroke="#858a93"/>
 <path d="M8 26L32 22 30 55 7 62Z" fill="${base}"/>
 <path d="M0 159 L34 179 88 192 86 389 43 404 24 437 0 496Z" fill="#090b10" stroke="#424952"/>
 <path d="M0 162 L88 195 84 385 44 400 18 446 0 491Z" fill="url(#carbon)"/>
 <path d="M11 82L77 103 14 135M12 111L73 116 12 155" stroke="#0b0d10" stroke-width="7" fill="none"/>
 <path d="M12 83L76 105 13 132M13 109L77 112 10 153M14 96L70 91" fill="none" stroke="#707881" stroke-width="4"/>
 <path d="M12 83L76 105 13 132M13 109L77 112 10 153M14 96L70 91" fill="none" stroke="#161a21" stroke-width="2.6"/>
 <g transform="translate(0 ${shift})">
 <path d="M10 419L70 459 9 486M9 454H70" stroke="#07090e" stroke-width="10" fill="none"/>
 <path d="M12 454H70" stroke="#48515c" stroke-width="4"/>
 <path d="M13 423L65 459 14 480" stroke="#909397" stroke-width="1.3" fill="none"/>
 </g>
 <path d="M12 396L71 459 22 481M12 421L69 477 20 489" transform="translate(0 ${shift})" fill="none" stroke="#52585e" stroke-width="5"/>
 <path d="M13 404L65 461 20 474" transform="translate(0 ${shift})" fill="none" stroke="#101216" stroke-width="3"/>
 <path d="M23 192Q${pod} 195 ${pod} 222C${pod + 4} 298 32 307 23 399L16 441H0V174Z" fill="${base}" stroke="#9ba6b4" stroke-width="1.1"/>
 <path d="M25 202Q52 190 ${pod - 2} 216L${pod - 6} 253Q52 218 28 234Z" fill="#080d14"/>
 <path d="${graphic}" fill="${line}"/>
 <path d="M20 354Q29 280 ${pod - 1} 256Q42 309 28 355Z" fill="${edge}"/>
 <path d="M24 185Q${pod + 7} 201 ${pod - 3} 244C58 300 33 346 21 416L0 417V177Z" fill="url(#gloss)"/>
 <path d="M17 157L58 177 65 171" fill="none" stroke="${line}" stroke-width="3"/>
 <rect x="52" y="168" width="21" height="10" rx="3" fill="${base}" stroke="${line}"/>
 <path d="M33 248L55 239M33 254L53 246M33 260L51 253M33 266L49 260M33 272L46 267M33 278L44 274" stroke="#060c12" stroke-width="3" opacity=".6"/>
 <path d="M83 207v168L66 391M74 222L70 333 53 368" fill="none" stroke="#4a535e" stroke-width="2"/>
 ${modern ? '<path d="M55 183L90 168 86 219 79 200Z" fill="#272d34" stroke="#666f77"/>' : ''}
 ${wheel(106, modern ? 28 : 30)}${wheel(rear, modern ? 35 : 40)}
 </g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-104 0 208 566" role="img" aria-label="Top view of car ${number}">
 <defs>
 <linearGradient id="rubber"><stop stop-color="#07090b"/><stop offset=".14" stop-color="#45494d"/><stop offset=".48" stop-color="#171b1f"/><stop offset=".9" stop-color="#30353b"/><stop offset="1" stop-color="#0d1114"/></linearGradient>
 <linearGradient id="gloss"><stop stop-color="#101822" stop-opacity=".4"/><stop offset=".4" stop-color="#fff" stop-opacity=".18"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
 <linearGradient id="shine"><stop stop-color="#000" stop-opacity=".6"/><stop offset=".25" stop-color="#fff" stop-opacity=".27"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient>
 <pattern id="carbon" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0h2v2H0zM2 2h2v2H2z" fill="#fff" opacity=".09"/></pattern>
 ${half}
 </defs>
 <g transform="translate(0 ${modern ? 10 : 0})">
 <use href="#side"/><use href="#side" transform="scale(-1 1)"/>
 ${key === 10 ? '<path d="M0 185L61 217 42 312 0 423Z" fill="#101318"/>' : ''}
 <path id="spine" d="M-9 28Q0 15 9 28L14 115Q16 160 26 191L29 267Q27 309 14 ${rear - 34}L18 ${rear + 20}H-18L-14 ${rear - 34}Q-27 309-29 267L-26 191Q-16 160-14 115Z" fill="${base}" stroke="#9ca5af" stroke-width="1.3"/>
 <path d="M-9 28Q0 14 9 28V76L0 85 -9 76Z" fill="${nose}"/>
 <path d="M-8 78L0 89 8 78 10 120 0 154 -10 120Z" fill="${edge}"/>
 <path d="M0 142V175M-18 292Q-12 341 0 375Q12 341 18 292Z" stroke="${line}" stroke-width="4" fill="${edge}"/>
 <use href="#spine" style="fill:url(#shine)" opacity=".2"/>
 <path d="M-12 70L-18 190H18L12 70ZM-28 249H28L13 410H-13Z" fill="url(#shine)"/>
 <path d="M0 176C-47 182-25 265 0 276C25 265 47 182 0 176" fill="#090b11" stroke="#b5bfc8" stroke-width="3"/>
 <circle cy="225" r="17" fill="${line}" stroke="#e6edf4" stroke-width="2"/>
 <path d="M-15 222Q0 214 15 222" stroke="#0c1620" stroke-width="8" fill="none"/>
 <path d="M-26 228Q0 169 26 228M0 174V201" stroke="#828b97" stroke-width="7" fill="none"/>
 <path d="M-26 228Q0 169 26 228M0 174V201" stroke="#11161b" stroke-width="4" fill="none"/>
 <ellipse cy="271" rx="17" ry="12" fill="#101319" stroke="${line}" stroke-width="4"/>
 ${key === 2 ? '<circle cy="329" r="14" fill="#ffd323"/><path d="M-22 320L0 328 22 320 0 339Z" fill="#e33035"/>' : ''}
 <text y="122" text-anchor="middle" fill="white" stroke="#111" stroke-width="3" paint-order="stroke" font-size="23" font-family="Barlow">${number}</text>
 <g transform="translate(0 ${shift})">
 <path d="M-18 444L-27 486 -47 494H47L27 486 18 444Z" fill="#141922" stroke="#58616a" stroke-width="2"/>
 <path d="M-10 462V503M10 462V503" stroke="#78818d" stroke-width="4"/>
 <rect x="-8" y="467" width="16" height="12" rx="3" fill="#080a0d" stroke="#696c70"/>
 <path d="M-52 496H52L54 548H-54Z" fill="#080b10" stroke="#606976" stroke-width="2"/>
 <path d="M-49 501H49V535H-49Z" fill="${base}"/>
 <path d="M-47 508H47M-48 535H48" stroke="${line}" stroke-width="2"/>
 <path d="M-49 516H49M-49 525H49" stroke="#000" opacity=".45" stroke-width="4"/>
 <path d="M-54 495V544M54 495V544" stroke="${edge}" stroke-width="5"/>
 <rect x="-5" y="548" width="10" height="5" rx="1" fill="#ff2537"/></g></g></svg>`
}
