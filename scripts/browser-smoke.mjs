import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright');
const files={'/':'index.html','/style.css':'style.css','/app.js':'app.js','/stock.js':'stock.js','/storage.js':'storage.js'};
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8'};
const server=createServer(async(req,res)=>{
  const file=files[req.url];if(!file){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]}).end(await readFile(new URL('../docs/'+file,import.meta.url)));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{});
  const width=Number(process.env.EXPIRY_VIEWPORT ?? 390);
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage(), other=await context.newPage();
  const errors=[]; for(const p of [page,other])p.on('pageerror',e=>errors.push(e.message));
  const url=process.env.EXPIRY_URL || 'http://127.0.0.1:'+server.address().port;
  const name=await (async()=>{await page.goto(url); await page.getByText('C-101',{exact:true}).waitFor();return (await page.locator('tr').filter({hasText:'C-101'}).locator('td').first().textContent());})();
  async function fill(p,quantity){
    await p.getByRole('button',{name:'Record sale',exact:true}).click();
    await p.locator('dialog select').selectOption({label:name});
    await p.getByLabel('Whole packs').fill(String(quantity));
  }
  async function verifyText(locator,pattern){await locator.waitFor();assert.match(await locator.textContent(),pattern);}
  assert.match(await page.locator('#watch-summary').textContent(),/35 packs across 5 batches.*2,868/);
  await page.getByRole('button',{name:'Show due-soon batches'}).click();
  assert.equal(await page.locator('#expiry-filter').inputValue(),'soon');
  assert.equal(await page.locator('#expiry-filter').evaluate(e=>document.activeElement===e),true);
  assert.equal(await page.getByText('C-102',{exact:true}).count(),0);
  for(const code of ['C-101','M-287','A-271']) assert.equal(await page.locator('#rows').getByText(code,{exact:true}).count(),1);
  await page.locator('#expiry-filter').selectOption('expired');
  assert.equal(await page.locator('#rows tr').count(),2);
  await page.locator('#expiry-filter').selectOption('all');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await other.goto(url); await other.getByText('C-101',{exact:true}).waitFor();
  await fill(page,4); await fill(other,4);
  await verifyText(page.locator('#preview'),/3 × C-101 \+ 1 × C-102/);
  await page.getByRole('button',{name:'Confirm sale'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await other.getByRole('button',{name:'Confirm sale'}).click();
  await verifyText(other.locator('#problem'),/Stock or the date changed/);
  await page.reload(); await page.getByText('C-102',{exact:true}).waitFor();
  assert.equal(await page.locator('tr').filter({hasText:'C-102'}).locator('[data-label=Units]').textContent(),'4');
  await fill(page,5);await verifyText(page.locator('#preview'),/Not enough sellable/);
  assert.equal(await page.getByRole('button',{name:'Confirm sale'}).isDisabled(),true);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.locator('tr').filter({hasText:'P-208'}).getByRole('button',{name:'Discard'}).click();
  await page.getByRole('button',{name:'Discard batch'}).click();
  await page.getByRole('button',{name:'Activity'}).click();
  await verifyText(page.locator('#activity'),/discard.*P-208/s);
  await page.getByRole('button',{name:'Compare'}).click();
  await verifyText(page.locator('#comparison'),/3 expired packs.*0 expired packs/s);
  await page.getByRole('button',{name:'Inventory'}).click();
  await page.getByRole('combobox',{name:'Shop',exact:true}).selectOption('real');
  await page.getByText('No stock yet.',{exact:false}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Add batch'}).click();
  await page.getByLabel('Product and pack size').fill('Test oats 200 g');
  await page.getByLabel('Batch code').fill('T-01');
  await page.getByLabel('Whole packs').fill('2');
  await page.getByLabel('Acquisition cost per pack',{exact:false}).fill('39.50');
  await page.getByLabel('Expiry date').fill('2099-01-01');
  await page.getByRole('button',{name:'Save batch'}).click();
  await page.getByText('T-01',{exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Shop',exact:true}).selectOption('demo');
  await page.getByText('C-102',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Reset demo',exact:true}).click();
  await page.locator('dialog').getByRole('button',{name:'Reset demo',exact:true}).click();
  await page.getByText('C-101',{exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Shop',exact:true}).selectOption('real');
  await page.getByText('T-01',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: '+width+'px layout, expiry watch filters, FEFO sale, shortfall, stale tab, persistence, discard, comparison and shop isolation');
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
