// Run: serve the site folder on http://localhost:8769 (python3 -m http.server 8769), then: node tests/location-checker.test.js
// permanent Location checker test set: real OpenStreetMap lookups (fetched with curl, ~1 per second)
const { chromium } = require('playwright'); const { execFileSync } = require('child_process');
const M = 'Match', N = 'Not a match', C = "Can't decide";
const CASES = [
 ['Baden, Canton of Aargau, Switzerland', 'Baden, Aargau, Switzerland', M, '#0016/#0017'],
 ['Zurich, Canton of Zurich, Switzerland', 'Winterthur, Zurich, Switzerland', M, 'canton (new)'],
 ['Washington, District of Columbia, United States', 'Arlington, Virginia, United States', M, 'D.C. kept'],
 ['Bury Saint Edmunds, Inglaterra, Reino Unido', 'Bury St Edmunds, England, United Kingdom', M, '#0004'],
 ['Cat and Fiddle Inn, Cheshire, United Kingdom', 'Buxton, England, United Kingdom', M, '#0005'],
 ['Barr Hall, Essex, United Kingdom', 'Castle Hedingham, England, United Kingdom', C, '#0006'],
 ['Brussels, Brussels Capital Region, Belgium', 'Brussels Metropolitan Area', M, '#0007'],
 ['Oldham Metropolitan Borough Council', 'Oldham Council', M, '#0008/9'],
 ['Arrondissement of Tongeren, Flemish Region, Belgiumm', 'Leuven, Flanders, Belgium', M, '#0010'],
 ['Luxemburg, Walloon Region, Belgium', 'Arlon, Walloon Region, Belgium', M, '#0011'],
 ['Leuven, Flanders, Belgium', 'Limburg, Flemish Region, Belgium', M, '#0012-14'],
 ['Turnhout, Flanders, Belgium', 'Turnhout, Flemish Region, Belgium', M, '#0015'],
 ['Munich, Bavaria, Germany', 'Nuremberg, Bavaria, Germany', M, 'EU region'],
 ['Edinburgh, Scotland, United Kingdom', 'Glasgow, Scotland, United Kingdom', M, 'EU region'],
 ['Colchester, England, United Kingdom', 'Chelmsford, England, United Kingdom', M, 'EU county'],
 ['Milan, Lombardy, Italy', 'Bergamo, Lombardy, Italy', M, 'EU'],
 ['Lyon, Auvergne-Rhône-Alpes, France', 'Saint-Étienne, Auvergne-Rhône-Alpes, France', M, 'EU'],
 ['Manchester, England, United Kingdom', 'Liverpool, England, United Kingdom', M, 'EU'],
 ['Amsterdam, North Holland, Netherlands', 'Rotterdam, South Holland, Netherlands', M, 'EU 57 km'],
 ['Brussels, Belgium', 'Antwerp, Belgium', M, 'EU'],
 ['Manchester, England, United Kingdom', 'London, England, United Kingdom', N, 'EU far'],
 ['Paris, Île-de-France, France', 'Lyon, Auvergne-Rhône-Alpes, France', N, 'EU far'],
 ['Dublin, Ireland', 'Cork, Ireland', N, 'EU far'],
 ['Oakland, California, United States', 'San Francisco Bay Area', M, 'US metro'],
 ['Brooklyn, New York, United States', 'New York City Metropolitan Area', M, 'US metro'],
 ['New York, New York, United States', 'Los Angeles, California, United States', N, 'US far'],
];
let last = 0; const fetchCurl = url => { const wait = 1150 - (Date.now() - last); if (wait > 0) execFileSync('sleep', [String(wait / 1000)]); last = Date.now();
  return execFileSync('curl', ['-s', '-m', '30', '-A', 'chrysolite-checker-test', url], {maxBuffer: 64e6}).toString(); };
(async () => { const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/nominatim\.openstreetmap\.org/, async r => { try { r.fulfill({status: 200, contentType: 'application/json', body: fetchCurl(r.request().url())}); } catch (e) { r.fulfill({status: 503, body: ''}); } });
  await p.route(/overpass-api\.de/, r => r.fulfill({status: 200, contentType: 'application/json', body: '{"elements":[]}'}));
  await p.route(/gstatic|googleapis|fonts\.|cdnjs|unpkg|tile/, r => r.fulfill({status: 200, body: ''}));
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await p.goto('http://localhost:8769/location-checker.html'); let ok = 0;
  for (const [a, bb, want, tag] of CASES) { await p.evaluate(() => { window.__lcLast = null; });
    await p.fill('#lcA', a); await p.fill('#lcB', bb); await p.click('#lcGo');
    try { await p.waitForFunction(() => window.__lcLast && window.__lcLast.answerText, null, {timeout: 120000}); } catch (e) {}
    const L = await p.evaluate(() => window.__lcLast || {}); const pass = L.answerText === want; ok += pass;
    console.log(pass ? 'OK  ' : 'FAIL', tag.padEnd(12), a, '⇄', bb, '→', L.answerText, '·', String(L.why || '').slice(0, 110)); }
  console.log(ok + '/' + CASES.length, 'passed · errors:', errs); await b.close(); })();
