/** 아이콘과 공유 이미지를 만든다: node research/icons.cjs */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
const pub = path.join(__dirname, '../public'), svg = fs.readFileSync(path.join(pub, 'icon.svg'), 'utf8')
const font = fs.readFileSync(path.join(__dirname, '../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).toString('base64')
;(async () => {
  const b = await chromium.launch(), p = await b.newPage()
  const shot = async (file, w, h, html) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(pub, file), omitBackground: true }) }
  for (const s of [180, 192, 512]) await shot(`icon-${s}.png`, s, s, (s === 180 ? svg.replace('rx="116"', '') : svg).replace('<svg ', `<svg width="${s}" height="${s}" `))
  await shot('icon-maskable.png', 512, 512, svg.replace('rx="116"', '').replace('rotate(-14 256 256)', 'translate(51 51) scale(.8) rotate(-14 256 256)').replace('<svg ', '<svg width="512" height="512" '))
  const dot = (x, y, c, r = 17) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#fff" stroke-width="5"/>`
  await shot('og.png', 1200, 630, `<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${font});font-weight:45 920}body{background:#f3f4f6;font-family:P;color:#17181b;letter-spacing:-.03em}</style>
  <div style="position:absolute;left:84px;top:72px;display:flex;align-items:center;gap:18px;font-weight:800;font-size:36px">${svg.replace('<svg ', '<svg width="60" height="60" ')}K-BIAS</div>
  <div style="position:absolute;left:84px;top:176px;font-weight:760;font-size:82px;line-height:1.25">이 뉴스, 해석이<br>얼마나 얹혔을까요?</div>
  <div style="position:absolute;left:84px;right:84px;bottom:76px;height:136px;background:#fff;border-radius:40px"><svg width="1032" height="136"><rect x="52" y="76" width="928" height="26" rx="13" fill="#eceef1"/>${dot(150, 89, '#cfc8ee')}${dot(186, 89, '#cfc8ee')}${dot(186, 55, '#cfc8ee')}${dot(224, 89, '#cfc8ee')}${dot(330, 89, '#a796ea')}${dot(366, 89, '#a796ea')}${dot(520, 89, '#7558dc')}${dot(850, 89, '#4522b4', 23)}</svg></div>`)
  await b.close()
})()
