/**
 * capture-thumbs.mjs — ゲーム画面サムネイル自動生成(ローカル実行専用)
 *
 * 本番サイトの各ゲームHTMLを headless Chrome で開き、描画後の画面を
 * public/thumbs/<route>.webp として保存する。ビルドパイプラインには含めない。
 *
 * 準備(依存はpackage.jsonに保存しない):
 *   npm i -D puppeteer sharp --no-save
 *
 * 使い方:
 *   node scripts/capture-thumbs.mjs              # 全ルート(既存webpはスキップ)
 *   node scripts/capture-thumbs.mjs /mura /kart  # 指定ルートのみ
 *   node scripts/capture-thumbs.mjs --force      # 既存を上書き
 *
 * 環境変数:
 *   THUMB_BASE  取得元(既定: https://wakuwakuislands.com)
 *               ローカル検証時は `npx serve public` 等で http://localhost:3000 を指定
 *   CHROME_PATH Puppeteer同梱版がない環境で使用するChrome実行ファイル
 */
import { mkdir, access, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';

const puppeteer = (await import('puppeteer')).default;
const sharp = (await import('sharp')).default;

let localServer = null;
let BASE = process.env.THUMB_BASE || 'https://wakuwakuislands.com';
if (BASE === 'local') {
  localServer = await createServer({ configFile: './vite.config.js', server: { host: '127.0.0.1', port: 0 } });
  await localServer.listen();
  BASE = `http://127.0.0.1:${localServer.httpServer.address().port}`;
}
const OUT_DIR = path.resolve('public/thumbs');
const VIEWPORT = { width: 800, height: 600 };   // カード比4:3
const THUMB_WIDTH = 480;                         // 出力webp幅
const WEBP_QUALITY = 78;
const DEFAULT_WAIT_MS = 4500;                    // 描画安定待ち(タイトル画面想定)
const FLAT_STDEV = 6;                            // これ未満は「ほぼ単色」= 撮影失敗とみなす
const RETRY_WAIT_MS = 4000;                      // 単色だった場合の追加待ち
const MAX_RETRY = 2;

/* route → ゲームHTML(src/App.jsx + src/games/*.jsx から抽出。
   同一HTMLを共有するエイリアスrouteは1回のキャプチャを複製する) */
const MAP = [
  ['/animal-block', 'doubutsu_block_v3.html'],
  ['/animal-soccer', 'soccer_v7.html'],
  ['/bike', 'wakuwaku_bike_v3.html'],
  ['/block', 'block_kuzushi_v4.html'],
  ['/doubutsu-mura', 'mura_v1.html'],
  ['/doubutsu-puzzle', 'doubutsu_puzzle_v3.html'],
  ['/dressup', 'dressup_v2.html'],
  ['/flag-quiz', 'flag_quiz_v2.html'],
  ['/houki', 'mahou_houki_gp_v5.html'],
  ['/ichigo', 'ichigo_v3.html'],
  ['/iro', 'iro_awase_v3.html'],
  ['/iro-awase', 'iro_awase_v3.html'],
  ['/jewelry-master', 'jewelry_master_v8.html'],
  ['/kakurenbo', 'kakurenbo_v2.html'],
  ['/kart', 'animal_kart_v7.html'],
  ['/katachi', 'katachi_awase_v1.html'],
  ['/katachi-awase', 'katachi_awase_v1.html'],
  ['/katakana-asobi', 'katakana_asobi_v1.html'],
  ['/kazu', 'kazu_asobi_v3.html'],
  ['/kazu-asobi', 'kazu_asobi_v3.html'],
  ['/kokki', 'flag_quiz_v2.html'],
  ['/kotsu-safety', 'kotsu_safety_v6.html'],
  ['/pitatto-poppo', 'pitatto_poppo_v1.html'],
  ['/reji', 'wakuwaku_reji_v1.html'],
  ['/bowling', 'bowling_v1.html'],
  ['/kudamono', 'kudamono_v2.html'],
  ['/kudamono-catch', 'kudamono_v2.html'],
  ['/kyoshitsu', 'sora_kyoshitsu_v1.html'],
  ['/machi', 'machi_v7.html'],
  ['/mahou-meiro', 'meiro_v6.html'],
  ['/mahou-nakama', 'mahou_nakama_v1.html'],
  ['/moji', 'moji_asobi_v2.html'],
  ['/moji-asobi', 'moji_asobi_v2.html'],
  ['/mori', 'mori_v4.html'],
  ['/mura', 'mura_v1.html'],
  ['/homerun-kyousou', 'homerun_kyousou_v1.html'],
  ['/korokoro-pinball', 'korokoro_pinball_v1.html'],
  ['/parking-game', 'parking_game_v1.html'],
  ['/fuwafuwa-koubou', 'fuwafuwa_koubou_v1.html'],
  ['/neko', 'neko_chou_v1.html'],
  ['/neko-chou', 'neko_chou_v1.html'],
  ['/nurie', 'nurie_oekaki_v1.html'],
  ['/okashi-crossing', 'okashi_crossing.html'],
  ['/otakara-horihori', 'otakara_horihori_v1.html'],
  ['/puzzle', 'doubutsu_puzzle_v3.html'],
  ['/runner', 'runner_v8.html'],
  ['/shabondama', 'shabondama_v3.html'],
  ['/shoot', 'shoot3.html'],
  ['/shooting', 'shoot3.html'],
  ['/sniper', 'sniper_v3.html'],
  ['/soccer', 'soccer_v7.html'],
  ['/sora', 'sora_v3.html'],
  ['/sora-kyoshitsu', 'sora_kyoshitsu_v1.html'],
  ['/sushi', 'sushi_v3.html'],
  ['/tashizan', 'sansu_v4.html'],
  ['/tokei-yomi', 'tokei_yomi_v1.html'],
  ['/usagi', 'usagi_carrot_v2.html'],
  ['/usagi-carrot', 'usagi_carrot_v2.html'],
];
const BATCH1_HTMLS = new Set(['homerun_kyousou_v1.html','korokoro_pinball_v1.html','parking_game_v1.html','fuwafuwa_koubou_v1.html']);

/* 描画に時間がかかるゲームの個別待ち時間(ms) */
const WAIT_OVERRIDES = {
  'mura_v1.html': 7000,
  'machi_v7.html': 7000,
  'animal_kart_v7.html': 6000,
  'sora_kyoshitsu_v1.html': 6000,
};

const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyRoutes = args.filter(a => a.startsWith('/'));

const exists = p => access(p).then(() => true, () => false);
const outPath = route => path.join(OUT_DIR, `${route.replace(/^\//, '')}.webp`);
async function clickCenter(page, selector) {
  const element = await page.$(selector);
  if (!element) throw new Error(`missing capture control ${selector}`);
  const box = await element.boundingBox();
  if (!box || !box.width || !box.height) throw new Error(`hidden capture control ${selector}`);
  await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
}
async function clickText(page, selector, pattern) {
  const elements = await page.$$(selector);
  for (const element of elements) {
    const text = await element.evaluate(node => (node.innerText || node.textContent || '').trim());
    const box = await element.boundingBox();
    if (pattern.test(text) && box?.width && box?.height) {
      await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
      return;
    }
  }
  throw new Error(`no visible capture control ${selector} matching ${pattern}`);
}
async function prepareBatch1Capture(page, html) {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  if (html === 'homerun_kyousou_v1.html') {
    const canvas=await page.$('#game'),box=await canvas.boundingBox();
    for(let i=0;i<4;i++){await page.mouse.click(box.x+box.width/2,box.y+box.height*.78);await wait(800);}
    await page.mouse.click(box.x+box.width/2,box.y+box.height*.93);await wait(850);
    await page.mouse.click(box.x+box.width/2,box.y+box.height*.23);await wait(1500);
  } else if (html === 'korokoro_pinball_v1.html') {
    await clickCenter(page, '#title');
    await page.waitForSelector('#cards .card', { visible:true, timeout:5000 });
    await clickCenter(page, '#cards .card');
    await page.waitForFunction(() => document.querySelector('#game')?.classList.contains('on'), { timeout:5000 });
    const stage=await page.$('#stage'),box=await stage.boundingBox();
    await page.mouse.click(box.x+box.width*.85,box.y+box.height*.8);await wait(900);
  } else if (html === 'parking_game_v1.html') {
    await clickCenter(page, '#btnStart');
    await page.waitForSelector('[aria-label^="ステージ1 "]', { visible:true, timeout:5000 });
    await clickCenter(page, '[aria-label^="ステージ1 "]');
    await page.waitForFunction(() => document.querySelector('#hStage')?.textContent.includes('ステージ 1'), { timeout:5000 });
    await page.waitForFunction(() => document.querySelector('#banner')?.classList.contains('hidden'), { timeout:8000 });
    const forward = await page.$('#bF');
    const box = await forward.boundingBox();
    await page.mouse.move(box.x + box.width/2, box.y + box.height/2);
    await page.mouse.down(); await wait(260); await page.mouse.up();
  } else if (html === 'fuwafuwa_koubou_v1.html') {
    await clickCenter(page, '#startBtn');
    await clickText(page, '.shop-card', /ケーキ/);
    await clickText(page, '.lv', /かんたん/);
    await clickCenter(page, '#openBtn');
    await page.waitForFunction(() => document.querySelector('.st.now')?.textContent.includes('まぜる'), { timeout:6000 });
    for (let i=0;i<10;i++) await clickText(page, '#panel .big', /ぐるぐる/);
    await page.waitForSelector('.shapes .opt', { visible:true, timeout:5000 });
    const shape = await page.evaluate(() => {
      const order = document.querySelector('#ocard .oi svg')?.outerHTML;
      return [...document.querySelectorAll('.shapes .opt')].find(node => node.querySelector('svg')?.outerHTML === order)?.dataset.id;
    });
    if (!shape) throw new Error('order shape could not be matched for thumbnail');
    await clickCenter(page, `.shapes .opt[data-id="${shape}"]`);
    await page.waitForSelector('#takeBtn', { visible:true, timeout:6000 });
    let baked = false;
    for (let i=0;i<240;i++) {
      const zone = await page.evaluate(() => {
        const n=document.querySelector('#needle'), z=document.querySelector('#zone');
        if(!n||!z)return null;
        const p=parseFloat(n.style.left)/100,l=parseFloat(z.style.left)/100,w=parseFloat(z.style.width)/100;
        return {p,l,w};
      });
      if(zone && zone.p>=zone.l && zone.p<=zone.l+zone.w){await clickCenter(page,'#takeBtn');baked=true;break;}
      await wait(40);
    }
    if(!baked)throw new Error('bake target was not reached for thumbnail');
    await page.waitForSelector('.coats .coat', { visible:true, timeout:5000 });
    await wait(250);
    await clickCenter(page, '.coats .coat');
    await clickCenter(page, '.tops .top');
    const svg = await page.$('#stageIn svg.main');
    const box = await svg.boundingBox();
    await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
    await wait(350);
  }
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  // 対象を html 単位にグルーピング(エイリアスは複製で対応)
  const targets = MAP.filter(([r]) => onlyRoutes.length === 0 || onlyRoutes.includes(r));
  const byHtml = new Map();
  for (const [route, html] of targets) {
    if (!byHtml.has(html)) byHtml.set(html, []);
    byHtml.get(html).push(route);
  }

  const launchOptions = {
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'],
  };
  if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
  const browser = await puppeteer.launch(launchOptions);

  let done = 0, skipped = 0, failed = 0;
  try {
    const page = await browser.newPage();
    await page.setViewport(VIEWPORT);

    for (const [html, routes] of byHtml) {
      const pending = [];
      for (const r of routes) {
        if (force || !(await exists(outPath(r)))) pending.push(r);
        else skipped++;
      }
      if (pending.length === 0) continue;

      const url = `${BASE}/games/${html}`;
      try {
        const res = await page.goto(url, { waitUntil: html === 'bowling_v1.html' ? 'load' : 'networkidle2', timeout: 45000 });
        if (!res || !res.ok()) throw new Error(`HTTP ${res ? res.status() : 'no response'}`);
        if (html === 'bowling_v1.html') {
          await page.waitForSelector('#startBtn', { visible: true, timeout: 10000 });
          await page.click('#startBtn');
          await page.waitForFunction(() => document.querySelector('#title')?.classList.contains('hidden'), { timeout: 5000 });
          await new Promise(r => setTimeout(r, 900));
        }
        if (BATCH1_HTMLS.has(html)) await prepareBatch1Capture(page, html);

        // ゲームのタイトル/セレクト画面はDOMで組まれ <canvas> は display:none の
        // パネル内に隠れていることが多い。canvasを直接撮ると失敗するか真っ白になるため、
        // 常にビューポート全体を撮る。
        let webp = null;
        let stdev = 0;
        const baseWait = WAIT_OVERRIDES[html] ?? DEFAULT_WAIT_MS;

        for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
          await new Promise(r => setTimeout(r, attempt === 0 ? baseWait : RETRY_WAIT_MS));
          const png = await page.screenshot({ type: 'png' });

          // ほぼ単色(=ロード中の白画面など)でないか検査
          const stats = await sharp(png).stats();
          stdev = Math.max(...stats.channels.map(c => c.stdev));
          webp = await sharp(png)
            .resize({ width: BATCH1_HTMLS.has(html) || html === 'bowling_v1.html' ? VIEWPORT.width : THUMB_WIDTH, withoutEnlargement: true })
            .webp({ quality: WEBP_QUALITY })
            .toBuffer();

          if (stdev >= FLAT_STDEV) break;
          if (attempt < MAX_RETRY) {
            console.warn(`   ⏳ ${html}: ほぼ単色(stdev ${stdev.toFixed(1)})。待機して再取得…`);
          }
        }

        if (stdev < FLAT_STDEV) {
          throw new Error(`描画されませんでした (stdev ${stdev.toFixed(1)} < ${FLAT_STDEV})`);
        }

        const first = outPath(pending[0]);
        await sharp(webp).toFile(first);
        for (const r of pending.slice(1)) await copyFile(first, outPath(r));

        done += pending.length;
        console.log(`✅ ${html} → ${pending.join(', ')} (${(webp.length / 1024).toFixed(0)}KB, stdev ${stdev.toFixed(1)})`);
      } catch (e) {
        failed += pending.length;
        console.error(`❌ ${html} (${pending.join(', ')}): ${e.message}`);
      }
    }
  } finally {
    await browser.close();
    if (localServer) await localServer.close();
  }
  console.log(`\n完了: ${done}件生成 / ${skipped}件スキップ / ${failed}件失敗`);
  console.log(`出力: ${OUT_DIR}/<route>.webp — TopPageは未配置分を自動でSVGアイコンにフォールバックします`);
  if (failed > 0) process.exitCode = 1;
}

main();
