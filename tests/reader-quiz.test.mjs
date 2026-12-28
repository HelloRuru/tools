import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateRecommendation, getBudgetThreshold, getLibrarySupport, getReasonText } from '../public/reader-quiz/js/recommendation.js';
import { renderResult } from '../public/reader-quiz/js/render.js';

const load = (file) => JSON.parse(readFileSync(new URL('../public/reader-quiz/data/' + file, import.meta.url), 'utf8'));
const devices = load('devices.json');
const rules = load('rules.json');
const answers = { experience:'none', platform:['library'], content:['novel'], usage:['commute'], budget:'low', typesetting:'basic', priority:['easy'] };
const result = (a = answers, d = devices) => calculateRecommendation(d, rules, a);
const ranked = (r) => [r.primary, ...r.alternatives].filter(Boolean);
const render = (r, a = answers) => {
  const app = { innerHTML:'', querySelector: () => ({ addEventListener: () => {} }) };
  renderResult(app, {}, r, a, null, null, { onRestart() {} });
  return app.innerHTML;
};

test('real seven-answer library path returns only in-budget native/open APK candidates', () => {
  const r = result();
  assert.deepEqual(ranked(r).map(d => d.id), ['boox-poke-5']);
  const html = render(r);
  assert.match(html, /找到 1 款候選機型/);
  assert.match(html, /6,000 元以下/);
  assert.match(html, /購買前請確認借閱平台與版本/);
  assert.doesNotMatch(html, /7,000 元以下|Kobo Clara|Kindle|建議先從封閉平台/);
  assert.match(html, /半開放式機型須個別驗證 APK/);
});

test('library plus other sources still requires a library candidate', () => {
  const r = result({ ...answers, platform:['library', 'multi', 'webnovel'], budget:'mid' });
  assert.equal(ranked(r).length, 3);
  assert.ok(ranked(r).every(d => ['native','app'].includes(getLibrarySupport(d)) && d.price <= 12000));
  assert.match(render(r), /其他書源/);
});

test('no compatible source gives explicit empty result rather than closed device cards', () => {
  const r = result(answers, devices.filter(d => !['native','app'].includes(getLibrarySupport(d))));
  assert.equal(ranked(r).length, 0);
  const html = render(r);
  assert.match(html, /目前沒有符合書源的推薦/);
  assert.doesNotMatch(html, /class="ranking-card/);
  assert.match(html, /重新測驗/);
});

test('no compatible model within budget gives an explicit empty result and budget guidance', () => {
  const r = result(answers, devices.filter(d => d.price > 6000));
  assert.equal(ranked(r).length, 0);
  const html = render(r);
  assert.match(html, /預算內沒有符合書源的推薦/);
  assert.match(html, /重新調整預算/);
  assert.doesNotMatch(html, /class="ranking-card/);
});

test('normal single-store path retains its original ranking', () => {
  const a = { ...answers, platform: ['single'] };
  const r = result(a);
  assert.deepEqual(ranked(r).map(d => d.id), ['kobo-clara-colour','kindle-basic-2024','kindle-paperwhite-12']);
  const html = render(r,a);
  assert.match(html, /最適合的前三名/);
  assert.match(html, /6,000 元以下/);
  assert.doesNotMatch(html, /圖書館書源優先篩選|7,000 元以下/);
});

test('undecided path works, no library filter; out-of-budget alternatives disclose cost', () => {
  const a = { ...answers, platform:['undecided'] };
  assert.equal(ranked(result(a)).length,3);
  const over = { ...devices[0], price:6100 };
  const reasons = getReasonText(over,a);
  assert.match(reasons[0], /超出你選的預算上限 NT\$ 6,000/);
  assert.ok(!reasons.some(r=>r.includes('不超過')));
});

test('budget labels, boundary and unlimited high/flexible choices agree with question', () => {
  assert.equal(getBudgetThreshold('low'), 6000);
  assert.equal(getBudgetThreshold('mid'), 12000);
  assert.equal(getBudgetThreshold('high'), Infinity);
  assert.equal(getBudgetThreshold('flexible'), Infinity);
  const fixture = { ...devices.find(d=>d.id==='boox-poke-5'), price:6000 };
  assert.equal(ranked(result(answers,[fixture])).length,1);
  assert.equal(ranked(result(answers,[{...fixture,price:6001}])).length,0);
  const high = {...fixture,price:22000};
  const a = {...answers,budget:'high'};
  assert.equal(ranked(result(a,[high])).length,1);
  assert.ok(getReasonText(high,a).some(r=>r.includes('12,000 元以上')));
  assert.ok(!getReasonText(high,a).some(r=>r.includes('18,000')));
});

test('source classification does not turn unknown or semi-open flags into guarantees', () => {
  assert.equal(getLibrarySupport({brand:'凌網 HyRead',library:true,openSystem:false}),'native');
  assert.equal(getLibrarySupport({brand:'其他',library:true,openSystem:'semi-open'}),'conditional');
  assert.equal(getLibrarySupport({brand:'其他',library:false,openSystem:true}),'none');
  assert.equal(getLibrarySupport({brand:'其他',openSystem:true}),'none');
});
