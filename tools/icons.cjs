const fs = require('fs')
const icons = {}
for (const name of 'book-open layout-dashboard timer activity route chevron-down volume-2 volume-x settings maximize minimize list-ordered map fuel zap circle-dot radio mic send plus minus locate expand flag cloud-sun sun cloud cloud-rain wind gauge chart-no-axes-combined clock-3 headphones x chevron-right arrow-up-right arrow-down-right crosshair cable audio-lines message-square-text play pause circle-help triangle-alert thermometer car-front radio-tower history check sliders-horizontal corner-down-left rotate-ccw'.split(
  ' ',
)) {
  const svg = fs.readFileSync('.cache/node_modules/lucide-static/icons/' + name + '.svg', 'utf8')
  icons[name] = svg
    .split(/<svg[^>]*>/)[1]
    .split('</svg>')[0]
    .trim()
}
fs.copyFileSync('.cache/node_modules/lucide-static/LICENSE', 'app/LUCIDE-LICENSE.txt')
fs.writeFileSync(
  'app/icons.js',
  '// Lucide icons. See LUCIDE-LICENSE.txt\nconst paths=' +
    JSON.stringify(icons) +
    '\nexport const icon=name=>\'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">\'+paths[name]+\'</svg>\'\n',
)
