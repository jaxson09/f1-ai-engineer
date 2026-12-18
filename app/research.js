import { esc, $, html } from './views.js'
import { icon } from './icons.js'
const topics = [
  [
    'Car balance',
    'Understeer',
    'If the front pushes wide, try an earlier brake point. Release the brake smoothly as you add steering. For persistent high-speed understeer, test a single click more front wing in practice.',
    'Compare the minimum corner speed and throttle pickup point. More lock can scrub the front tyres without tightening your line.',
  ],
  [
    'Car balance',
    'Oversteer on exit',
    'If the rear slides as you accelerate, unwind some steering before asking for full throttle. Try shifting up one gear early.',
    'Use the telemetry trace to check whether the first throttle spike coincides with a correction. Test one change at a time on similar fuel.',
  ],
  [
    'Braking',
    'Brake bias and lockups',
    'Brake hardest while straight, then ease off as downforce falls. For repeated front lockups test a small move rearward. If the rear is unstable under braking, try moving bias forwards.',
    'Check stability on corner entry across several laps. Moving too far rearward can make the car spin.',
  ],
  [
    'Car balance',
    'Differential',
    'On-throttle differential controls how strongly the driven wheels are coupled under power. Try a lower setting if the car runs wide as you accelerate.',
    'Keep the line and gear consistent. Compare speed at the next braking point, including any time lost to wheelspin.',
  ],
  [
    'Strategy',
    'Undercut and overcut',
    'An undercut means stopping first to use fresh tyres against a rival still on worn rubber. An overcut means staying out to exploit clear track or their slow warm-up.',
    'Check the predicted rejoin, traffic, weather and your last few laps. A fresh set loses its advantage if you rejoin in a queue.',
  ],
  [
    'Racecraft',
    'Dirty air and following',
    'Following closely can reduce downforce, especially through fast corners. Leave a small gap on entry, then prioritise an early clean exit onto the straight.',
    'If the front starts sliding, watch inner temperature and wear. Chasing too closely can compromise the next overtaking chance.',
  ],
  [
    'Racecraft',
    'DRS and battery',
    'DRS availability comes from the game. The battery reading shows stored energy. Save energy through corners and deploy where it helps you attack or defend on a straight.',
    'Check whether you actually close on the car ahead. An energy advantage has little value if you run out before the passing zone.',
  ],
  [
    'Strategy',
    'Saving fuel',
    'Lift off a little before your usual braking point and coast in a high gear. Use the end of a long straight to start.',
    'Check the fuel margin at the same place on successive laps. If it is improving, compare the time cost before extending the lift.',
  ],
  [
    'Strategy',
    'Tyre temperature and wear',
    'Surface temperature reacts quickly to slides. Inner temperature changes more slowly. Wear is the proportion of rubber already used.',
    'Use the display toggle to compare temperatures. Keep steering smooth, avoid wheelspin and compare the loaded tyre with its opposite side.',
  ],
  [
    'Practice',
    'A controlled setup test',
    'Run one warm-up lap followed by three clean laps. Record your splits, change one setting, and repeat on comparable fuel, compound and weather.',
    'Compare average pace and consistency as well as the fastest lap. Watch for traffic and track evolution.',
  ],
  [
    'Qualifying',
    'Banker and final run',
    'A banker is a valid timed lap you can build on. Give yourself space to the car ahead, avoid draining the battery on the out lap, then cross the line before time expires.',
    'The theoretical best combines your fastest valid sectors. Target the largest repeatable loss first. The sum may be hard to achieve on one lap.',
  ],
  [
    'Weather',
    'Crossing over to wet tyres',
    'A rain forecast is a reason to plan. Use grip, lap times and the conditions on track to decide when to switch to intermediates or wets.',
    'Consider whether another stop is worth the time left. Forecast samples can be absent or uncertain.',
  ],
]
export function research() {
  html(
    'detail',
    '<section class="box"><h2>' +
      icon('book-open') +
      'Engineering guide</h2><div class="search"><input id="find" aria-label="Search guide" maxlength="140" placeholder="Search offline notes on driving, setup and strategy"></div></section><div class="detail-grid" id="articles"></div>',
  )
  function filter() {
    const query = $('find').value.toLowerCase().trim().replaceAll('tire', 'tyre')
    const matches = topics.filter((t) =>
      query.split(/\s+/).every((w) => t.join(' ').toLowerCase().includes(w)),
    )
    $('articles').innerHTML =
      matches
        .map(
          ([area, title, guide, check]) =>
            '<section class="box"><div class="mini orange">' +
            esc(area) +
            '</div><h2>' +
            esc(title) +
            '</h2><p>' +
            esc(guide) +
            '</p><p class="test">' +
            esc(check) +
            '</p></section>',
        )
        .join('') ||
      '<section class="box wide">No matching notes. Try a single term such as “fuel” or “tyre”.</section>'
  }
  $('find').oninput = filter
  filter()
}

export function reference(question) {
  const words =
    question
      .toLowerCase()
      .replaceAll('tire', 'tyre')
      .match(/[a-z]{4,}/g) || []
  const keys = [
    ...new Set(
      words.filter(
        (w) =>
          ![
            'with',
            'should',
            'could',
            'that',
            'does',
            'what',
            'best',
            'which',
            'where',
            'from',
            'when',
            'this',
            'have',
            'need',
            'want',
            'know',
            'would',
            'about',
            'more',
            'help',
          ].includes(w),
      ),
    ),
  ]
  const ranked = topics
    .map((t) => {
      const title = t.slice(0, 2).join(' ').toLowerCase(),
        body = t.join(' ').toLowerCase()
      const score = keys.reduce((n, k) => n + (title.includes(k) ? 4 : body.includes(k) ? 1 : 0), 0)
      return { score, note: t.slice(2).join(' ') }
    })
    .sort((a, b) => b.score - a.score)
  return ranked[0].score ? ranked[0].note : ''
}
