import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const client=readFileSync(new URL('../src/site.js',import.meta.url),'utf8');
function visitor(choice, page='pricing', host='dariazamorskaia.com', id='G-TEST123456') {
  const element=(dataset={})=>({
    dataset,hidden:true,events:{},
    addEventListener(event,handler){this.events[event]=handler;},
    click(){this.events.click?.({preventDefault(){}});}
  });
  const yes=element({consent:'yes'}), no=element({consent:'no'}), reset=element();
  const notice=element(), book=element({track:'book_shoot_click'}), scripts=[];
  const photo=element({title:'Portrait 01'}), lightbox=element();
  photo.querySelector=()=>element();photo.href='https://dariazamorskaia.com/images/portrait.webp';
  photo.closest=selector=>selector==='[hidden]' ? null : {querySelectorAll:()=>[photo]};
  lightbox.querySelector=()=>element();
  lightbox.querySelectorAll=()=>[];
  lightbox.showModal=()=>{};
  const nodes={'#consent':notice,'#reset-consent':reset,'#lightbox':lightbox};
  const lists={'[data-consent]':[yes,no],'[data-track]':[book],'[data-lightbox]':[photo]};
  const document={
    body:{dataset:{analytics:id,page},style:{}},head:{append:s=>scripts.push(s)},
    createElement:()=>element(),querySelector:s=>nodes[s],querySelectorAll:s=>lists[s]||[],
    addEventListener(){}
  };
  const window={};
  const localStorage={getItem:()=>choice,setItem:(key,val)=>choice=val,removeItem:()=>choice=null};
  const location={hostname:host,pathname:'/pricing/',reload(){}};
  runInNewContext(client,{document,window,localStorage,location,matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener(){},requestAnimationFrame(){},URL});
  return {notice,yes,no,book,photo,reset,scripts,choice:()=>choice,events:()=>(window.dataLayer||[]).filter(x=>x[0]==='event').map(x=>x[1])};
}
test('No Google tag or events before opt-in, after refusal or on a later visit with refusal',()=>{
  const v=visitor(null);
  assert.equal(v.notice.hidden,false);v.book.click();v.photo.click();v.no.click();v.book.click();
  assert.equal(v.choice(),'no');assert.equal(v.scripts.length,0);assert.equal(v.events().length,0);
  const next=visitor('no');assert.equal(next.notice.hidden,true);assert.equal(next.scripts.length,0);
  next.reset.click();assert.equal(next.choice(),null);
});
test('Consent loads the configured tag once and tracks pricing and booking',()=>{
  const v=visitor(null);v.yes.click();v.book.click();
  assert.equal(v.choice(),'yes');assert.equal(v.scripts.length,1);
  assert.equal(v.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id=G-TEST123456');
  assert.deepEqual([...v.events()],['pricing_view','book_shoot_click']);
});
test('Returning visitor with consent records the project view',()=>{
  const v=visitor('yes','project');assert.equal(v.scripts.length,1);
  assert.ok(v.events().includes('portfolio_project_view'));
});
test('Missing ID keeps analytics disabled',()=>{
  const v=visitor('yes','project','dariazamorskaia.com','');assert.equal(v.scripts.length,0);
});
test('Preview does not create production visits',()=>{
  const v=visitor('yes','pricing','localhost');assert.equal(v.scripts.length,0);
});
test('Opening a photograph after consent records a photo view',()=>{
  const v=visitor('yes','project');v.photo.click();assert.deepEqual([...v.events()],['portfolio_project_view','photo_view']);
});
