import {localDay, shiftDay, summary, byExpiry, planSale, receive, sell, discard, money, sellable} from './stock.js';
import {demo, transact} from './storage.js';
const $ = id => document.getElementById(id);
const E = (tag, value) => {const e = document.createElement(tag); e.textContent = value; return e;};
const price = paise => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100);
const errors = {short:'Not enough sellable packs. No stock was changed.', stale:'Stock or the date changed. Close and reopen to refresh the preview.',expired:'Only an expired batch can be discarded.',cost:'Enter a valid cost with up to two decimal places.',units:'Enter a positive, whole number of packs.',duplicate:'This product already has that batch code.',date:'Enter a valid expiry date.',required:'Enter a product and batch code.',storage:'Browser storage is unavailable. Try a normal browser window.'};
let book, shop = 'demo', screen = 'stock', mode, captured, selected, busy = false, generation = 0;
let locale = 'en';
const statusOf = (b,d) => b.expiry<d?'Expired':b.expiry<=shiftDay(d,6)?'Due soon':'On shelf';
const showError = (id,error) => { $(id).textContent=errors[error.message] || 'Could not complete the action.'; $(id).hidden=false; };
const clear = id => {$(id).hidden=true; $(id).textContent='';};
function labels() {
  document.querySelectorAll('[data-en]').forEach(x=>x.textContent=x.dataset[locale] || x.dataset.en);
  $('language').textContent=locale==='en'?'हिन्दी':'English';
  document.documentElement.lang=locale;
}
async function load() {
  const n=++generation, current=$('shop').value;
  book=null; render(); clear('error');
  try {const next=await transact(current); if(n===generation){shop=current; book=next; render();}}
  catch(error){if(n===generation) showError('error',error);}
}
function render() {
  const day=localDay();
  $('heading').textContent=locale==='hi'?'स्टॉक डेस्क':'Batch inventory';
  $('date').textContent=day;
  $('watch-filter').disabled=true;
  $('watch-list').replaceChildren();
  $('watch-summary').textContent=book?'':'Loading batch data…';
  $('note').textContent=shop==='demo'?'Practice shop · sample data':'Personal shop · stored in this browser';
  for(const id of ['add','sale','reset']) $(id).disabled=!book||busy||(id==='reset'&&shop!=='demo');
  for(const [id,panel] of [['stock','inventory'],['history','activity'],['compare','comparison']]) {
    $(id).setAttribute('aria-pressed',String(id===screen)); $(panel).hidden=id!==screen;
  }
  for(const id of ['rows','cards','activity','comparison']) $(id).replaceChildren();
  if(!book)return;
  const s=summary(book,day);
  for(const [label,value] of [['Sellable packs',s.available],['Cost at risk · 7 days',price(s.risk)],['Expired packs',s.expired]]) {
    const card=E('article',''); card.append(E('span',label),E('strong',value)); $('cards').append(card);
  }
  const cutoff=shiftDay(day,6);
  const due=book.batches.filter(b=>b.qty>0&&b.expiry>=day&&b.expiry<=cutoff).sort(byExpiry);
  const dueQty=due.reduce((sum,b)=>sum+b.qty,0);
  $('watch-summary').textContent=due.length ? dueQty+' packs across '+due.length+' batches · '+price(s.risk)+' at acquisition cost.' : 'No batches due in the next seven days.';
  $('watch-filter').disabled=!due.length;
  for(const b of due.slice(0,3)){const item=E('li','');item.append(E('strong',b.name),E('span',b.code+' · '+b.expiry+' · '+b.qty+' packs'));$('watch-list').append(item);}
  const filter=$('expiry-filter').value;
  const q=$('search').value.trim().toLowerCase();
  for(const b of book.batches.filter(b=>b.qty&&(filter==='all'||(filter==='soon'&&b.expiry>=day&&b.expiry<=cutoff)||(filter==='expired'&&b.expiry<day))&&[b.name,b.code].some(v=>v.toLowerCase().includes(q))).sort(byExpiry)){
    const row=E('tr','');
    for(const [key,val] of [['Product',b.name],['Batch',b.code],['Expiry',b.expiry],['Status',statusOf(b,day)],['Units',b.qty],['Stock cost',price(b.qty*b.cost)]]) {
      const cell=E('td',val); cell.dataset.label=key; if(key==='Status'){const badge=E('span',val);badge.className='badge '+val.toLowerCase().replaceAll(' ','-');cell.replaceChildren(badge);}row.append(cell);
    }
    const cell=E('td',''); if(b.expiry<day) {const button=E('button','Discard');button.onclick=()=>edit('discard',b);cell.append(button);} row.append(cell); $('rows').append(row);
  }
  $('noRows').hidden=$('rows').childElementCount!==0; $('noRows').textContent=q||filter!=='all'?'No matching batches.':'No stock yet. Add a batch to get started.';
  $('activity').append(E('h2','Activity'));
  if(!book.events.length)$('activity').append(E('p','No movements recorded.'));
  const log=E('ul','');
  for(const e of book.events){
    log.append(E('li',e.day+' · '+e.type+' · '+e.name+' · '+e.qty+' packs'+(e.picks?' ('+e.picks.map(p=>p.qty+' × '+p.code).join(', ')+')':e.code?' · '+e.code:'')));
  }
  $('activity').append(log);
  const box=$('comparison');box.append(E('h2','FIFO versus FEFO'),E('p','Practice scenario only. Sell three of eight packs, then compare the expired stock after three days.'));
  let fixture={revision:0,batches:[],events:[]};
  fixture=receive(fixture,{name:'Sample curd',code:'A',qty:5,cost:5000,expiry:shiftDay(day,8)},day);
  fixture=receive(fixture,{name:'Sample curd',code:'B',qty:3,cost:5000,expiry:shiftDay(day,2)},day);
  for(const [label,sort] of [['FIFO · first received',()=>0],['FEFO · first expiring',byExpiry]]) {
    const result=sell(fixture,'Sample curd',3,day,sort);
    const later=summary(result,shiftDay(day,3));
    box.append(E('p',label+': Pick '+result.events[0].picks.map(p=>p.qty+' × '+p.code).join(', ')+'; '+later.expired+' expired packs ('+price(later.expiredCost)+').'));
  }
}
function field(name,label,type='text') {
  const wrap=E('label',label);const input=E('input','');input.name=name;input.type=type;input.required=true;input.maxLength=96;
  if(name==='qty')input.inputMode='numeric'; if(name==='cost')input.inputMode='decimal';
  wrap.append(input); $('fields').append(wrap); return input;
}
function edit(action,b) {
  if(!book||busy)return;
  mode=action; selected=b; captured={revision:book.revision,day:localDay()}; clear('problem');
  $('fields').replaceChildren(); $('preview').replaceChildren();
  $('title').textContent={add:'Add batch',sale:'Record sale',discard:'Discard expired batch',reset:'Reset demo'}[mode];
  $('save').textContent={add:'Save batch',sale:'Confirm sale',discard:'Discard batch',reset:'Reset demo'}[mode];
  if(mode==='add'){field('name','Product and pack size'); field('code','Batch code');field('qty','Whole packs');field('cost','Acquisition cost per pack (₹)');field('expiry','Expiry date','date');}
  if(mode==='sale'){
    const label=E('label','Product'); const input=E('select',''); input.name='name';input.required=true;const initial=E('option','Choose a product');initial.value='';input.append(initial);
    for(const name of new Set(book.batches.filter(b=>sellable(b,captured.day)).map(b=>b.name)))input.append(E('option',name));
    label.append(input);$('fields').append(label);field('qty','Whole packs');
  }
  if(mode==='discard') $('preview').textContent=b.qty+' packs from '+b.code+' will be removed and logged.';
  if(mode==='reset') $('preview').textContent='This replaces practice stock and its log. Personal stock stays unchanged.';
  $('save').disabled=mode==='sale';$('dialog').showModal();
}
function preview() {
  if(mode!=='sale'||!captured)return;
  const d=Object.fromEntries(new FormData($('editor')));$('save').disabled=true; $('preview').textContent='';
  if(!d.name||!d.qty)return;
  try {const picks=planSale(book,d.name,d.qty,captured.day);$('preview').textContent='Pick '+picks.map(p=>p.qty+' × '+p.code).join(' + '); $('save').disabled=false;}
  catch(e){$('preview').textContent=errors[e.message]||e.message;}
}
$('editor').oninput=preview;
$('editor').onsubmit=async e=>{
  e.preventDefault();if(busy||$('save').disabled)return; const details=Object.fromEntries(new FormData(e.currentTarget)); const current=shop;
  busy=true; $('save').disabled=true; clear('problem');
  try {
    const next=await transact(current,captured,(state,day)=>{
      if(mode==='add')return receive(state,{...details,cost:money(details.cost)},day);
      if(mode==='sale')return sell(state,details.name,details.qty,day);
      if(mode==='discard')return discard(state,selected.name,selected.code,day);
      return demo(day);
    });
    book=next; $('dialog').close(); $('toast').textContent='Saved in this browser.';$('toast').hidden=false;setTimeout(()=>{$('toast').hidden=true;},2600);
  }catch(error){showError('problem',error);if(error.message==='stale') {captured=null; await load();}}
  finally {busy=false;$('save').disabled=$('problem').textContent===errors.stale;render();}
};
for(const id of ['cancel','close'])$(id).onclick=()=>{if(!busy)$('dialog').close();};
$('dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
for(const id of ['stock','history','compare'])$(id).onclick=()=>{screen=id;render();};
for(const id of ['add','sale','reset'])$(id).onclick=()=>edit(id);
$('search').oninput=render;
$('expiry-filter').onchange=render;
$('watch-filter').onclick=()=>{screen='stock';$('expiry-filter').value='soon';$('search').value='';render();$('expiry-filter').focus();};
$('shop').onchange=()=>{$('expiry-filter').value='all';$('search').value='';load();};
$('language').onclick=()=>{locale=locale==='en'?'hi':'en';labels();render();};
$('search').setAttribute('aria-label','Search product or batch');labels();load();
