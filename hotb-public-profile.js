/* Public, read-only HotB profile view for Rebels Scout.
   Firestore /recruitingProfiles contains only public aggregate statistics and
   verified athletic bests; never reads coach backups or player portals. */
(async function(){
 const slug=location.pathname.split('/').filter(Boolean)[0];
 if(!slug||!document.querySelector('.page'))return;
 const profileId=slug==='matti-hardy'?'mattingly-hardy':slug;
 const root='https://firestore.googleapis.com/v1/projects/hotb-kc-rebels/databases/(default)/documents/recruitingProfiles/';
 const decode=v=>{
  if(v==null)return null;
  if('integerValue'in v)return Number(v.integerValue);
  if('doubleValue'in v)return Number(v.doubleValue);
  if('stringValue'in v)return v.stringValue;
  if('timestampValue'in v)return v.timestampValue;
  if('booleanValue'in v)return v.booleanValue;
  if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,item])=>[k,decode(item)]));
  if('arrayValue'in v)return(v.arrayValue.values||[]).map(decode);
  return null;
 };
 const labeled=(n,digits=0)=>Number.isFinite(n)?(n*100).toFixed(digits).replace(/\.0$/,'')+'%':null;
 const avg=n=>Number.isFinite(n)?n.toFixed(3).replace(/^0/,''):null;
 const athleticArticle=Array.from(document.querySelectorAll('article')).find(a=>a.querySelector('h2')?.textContent?.trim()==='Current Athletic Bests');
 const hittingBlock=Array.from(document.querySelectorAll('.sport-block')).find(b=>b.querySelector('.sport-title h3')?.textContent?.trim()==='Hitting');
 const note=document.querySelector('.data-note');
 const whole=n=>Number.isInteger(n)&&n>=0?String(n):'—';
 const values={};
 const result=(key)=>hittingBlock?.querySelector('[data-result="'+key+'"] strong');
 const setResult=(key,value)=>{const target=result(key);if(target)target.textContent=value??'—';};
 const setApproach=(first,two)=>{
  const target=result('aba');
  if(target)target.replaceChildren('1P '+(first??'—'),document.createElement('br'),'2K '+(two??'—'));
 };
 const cards=(entries,counts=false)=>'<div class="scout-guide-cards'+(counts?' scout-guide-counts':'')+'">'+entries.map(([label,value])=>'<div><b>'+value+'</b><span>'+label+'</span></div>').join('')+'</div>';
 function openGuide(kind){
  const labels={aba:['AT-BAT APPROACH','ABA'],hhb:['CONTACT QUALITY','HHB'],ipa:['IMPACT PLATE APPEARANCE','IPA']};
  const [subtitle,title]=labels[kind];
  let body;
  if(kind==='aba'){
   const f=values.abaFirstBreakdown,t=values.abaTwoBreakdown;
   const breakdown=(label,data)=>'<h3>'+label+'</h3>'+cards(['GOOD','MINOR','POOR'].map(key=>[key,whole(data?.[key])]),true);
   body='<p>ABA measures how well a hitter executes the right approach in two situations. 1P evaluates the first-pitch decision against the hitting plan and pitch location. 2K evaluates how the hitter adjusts to protect the plate and compete with two strikes.</p>'+
    cards([['1ST PITCH APPROACH',labeled(values.abaFirstPct)??'—'],['2-STRIKE APPROACH',labeled(values.abaTwoPct)??'—']])+
    breakdown('1st Pitch Approach',f)+breakdown('2-Strike Approach',t)+
    '<p class="scout-guide-note">1P: '+whole(f?.n)+' scored first pitches · 2K: '+whole(t?.n)+' plate appearances that reached two strikes. Good = full credit · Minor = half credit · Poor = zero.</p>';
  }else if(kind==='hhb'){
   const h=values.hhbBreakdown;
   body=cards([['HHB%',labeled(values.hhbPct)??'—'],['WEAK%',labeled(h?.weakPct)??'—'],['AVG ON HHB',avg(h?.avgOnHhb)??'—'],['AVG ON WEAK',avg(h?.avgOnWeak)??'—']])+
    '<p class="scout-guide-note">'+(h?'Calculated from this player’s published HotB game data.':'The full contact breakdown has not been published by HotB yet.')+'</p>';
  }else{
   body='<p>IPA measures how often a slap hitter creates an impactful plate appearance.</p>'+
    cards([['IPA%',labeled(values.ipaPct)??'—'],['IMPACTFUL PA',whole(values.IPA)+' / '+whole(values.PA)]])+
    '<h3>Formula</h3><p>Impactful plate appearances ÷ total plate appearances × 100</p>'+
    '<h3>An impactful PA includes</h3><ul><li>Reaching base on a hit, walk, hit-by-pitch, error or fielder’s choice</li><li>Producing or advancing a run through an RBI or RBA</li><li>A successful sacrifice</li><li>Seeing eight or more pitches</li></ul>';
  }
  const dialog=document.createElement('dialog');
  dialog.className='scout-guide';
  dialog.setAttribute('aria-labelledby','scout-guide-title');
  dialog.innerHTML='<header class="scout-guide-header"><div><small>'+subtitle+'</small><h2 id="scout-guide-title">'+title+'</h2></div><form method="dialog"><button autofocus>Close</button></form></header>'+body;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();}});
  document.body.appendChild(dialog);
  dialog.showModal();
 }
 for(const button of hittingBlock?.querySelectorAll('[data-scout-guide]')??[]){
  button.addEventListener('click',()=>openGuide(button.dataset.scoutGuide));
 }
 const historical=()=>{
  const existing=document.querySelector('.performance-head .live-status');
  if(existing)existing.textContent='Historical snapshot — not synchronized';
  if(note)note.textContent='Historical HotB snapshot. Live statistics have not yet been verified on this profile.';
  if(athleticArticle&&!athleticArticle.querySelector('[data-hotb-sync-note]')){
   const p=document.createElement('p');p.className='source-line';p.dataset.hotbSyncNote='pending';
   p.textContent='Historical Scout measurements. HotB is the source for future updates once synchronization is confirmed.';
   athleticArticle.appendChild(p);
  }
 };
 try{
  const response=await fetch(root+encodeURIComponent(profileId),{cache:'no-store'});
  if(!response.ok)throw Error('HotB public profile not ready ('+response.status+')');
  const documentJson=await response.json();
  const d=Object.fromEntries(Object.entries(documentJson.fields||{}).map(([k,v])=>[k,decode(v)]));
  if(d.source!=='HotB'||d.status!=='published'||typeof d.playerName!=='string'||!d.playerName.trim())throw Error('Public profile not validated');
  const when=documentJson.updateTime?new Date(documentJson.updateTime):null;
  const stamp=when&&!Number.isNaN(when.valueOf())?when.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'recently';
  if(Number.isFinite(d.PA)&&d.PA>0){
   Object.assign(values,d);
   const pa=hittingBlock?.querySelector('[data-hit="PA"]');if(pa)pa.textContent=whole(d.PA);
   setResult('pa',whole(d.PA));
   setResult('avg',avg(d.AVG));
   setResult('obp',avg(d.OBP));
   setApproach(labeled(d.abaFirstPct),labeled(d.abaTwoPct));
   setResult('hits',whole(d.H));
   setResult('rbi',whole(d.RBI));
   setResult('hhb',labeled(d.hhbPct));
   setResult('ipa',labeled(d.ipaPct));
   setResult('contact',labeled(d.contactPct));
   setResult('k/bb',whole(d.K)==='—'||whole(d.BB)==='—'?'—':whole(d.K)+'/'+whole(d.BB));
   const status=document.querySelector('.performance-head .live-status');if(status)status.textContent='HotB published · '+stamp;
   const asof=document.querySelector('.performance-head .asof');if(asof)asof.childNodes.forEach(n=>{if(n.nodeType===Node.TEXT_NODE)n.textContent='';});
   const asofDate=d.statsAsOf?new Date(d.statsAsOf):null;
   const gameThrough=asofDate&&!Number.isNaN(asofDate.valueOf())?' · Games through '+asofDate.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
   if(note)note.textContent='HotB verified public hitting totals · '+d.season+gameThrough+' · published '+stamp+'. Scrimmages excluded.';
  }else{
   const status=document.querySelector('.performance-head .live-status');if(status)status.textContent='Historical snapshot — no current HotB game statistics';
   if(note)note.textContent='Historical hitting figures; no current-season aggregate has yet been published by HotB.';
  }
  // Pitching numbers are coach-managed/imported inside HotB. When those
  // values exist they replace the old static Scout GameChanger figures.
  const pitchingBlock=Array.from(document.querySelectorAll('.sport-block')).find(b=>b.querySelector('.sport-title h3')?.textContent?.trim()==='Pitching');
  if(pitchingBlock){
   const p=d.pitching&&typeof d.pitching==='object'?d.pitching:{};
   const keys=Object.keys(p);
   const pitchTitle=pitchingBlock.querySelector('.sport-title span');
   if(keys.length){
    for(const card of pitchingBlock.querySelectorAll('.stat')){
     const label=card.querySelector('span')?.textContent?.trim();
     const out=card.querySelector('strong');
     if(label&&out&&Object.prototype.hasOwnProperty.call(p,label))out.textContent=String(p[label]);
     else if(out)out.textContent='—';
    }
    if(pitchTitle)pitchTitle.textContent='GameChanger · published through HotB';
   }else{
    if(pitchTitle)pitchTitle.textContent='GameChanger · historical snapshot (not synced)';
   }
  }
  if(athleticArticle){
   const bests=d.athleticBests&&typeof d.athleticBests==='object'?d.athleticBests:{};
   const names=Object.keys(bests).filter(type=>Number.isFinite(bests[type]?.value));
   const old=athleticArticle.querySelector('.measurements');
   const oldNote=athleticArticle.querySelector('.source-line');
   // Keep Matti’s verified Scout measurements until HotB publishes replacements.
   if(slug==='matti-hardy'&&old&&!names.length)return;
   if(old)old.remove();
   if(oldNote)oldNote.remove();
   const existing=athleticArticle.querySelector('[data-hotb-sync-note]');if(existing)existing.remove();
   if(names.length){
    const grid=document.createElement('div');grid.className='measurements';grid.dataset.source='hotb';
    const order=['Home to First','Overhand Throw','Exit Velocity','Broad Jump','Fastball','Changeup','Pop Time'];
    names.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
    for(const type of names){
     const rec=bests[type],tile=document.createElement('div');tile.className='measurement';
     const title=document.createElement('span');title.textContent=type.toUpperCase();
     const value=document.createElement('strong');
     const n=rec.value;
     value.textContent=type==='Home to First'||type==='Pop Time'?n.toFixed(2)+' sec':type==='Broad Jump'?String(n):n+' mph';
     const verified=document.createElement('span');verified.className='verified-date';
     const date=new Date(rec.date+'T12:00:00');
     verified.textContent=(slug==='brooklyn-gering'&&rec.source==='Rebels Scout'&&rec.date==='2026-08-01')?'Recorded Aug 2026':(rec.date&&!Number.isNaN(date.valueOf())?'Recorded '+date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Recorded in HotB');
     tile.append(title,value,verified);
     if(typeof rec.event==='string'&&rec.event.trim()){
      const event=document.createElement('span');event.className='verified-date';event.style.display='block';event.style.overflowWrap='anywhere';event.textContent=rec.event;tile.appendChild(event);
     }
     grid.appendChild(tile);
    }
    athleticArticle.appendChild(grid);
   }else{
    const empty=document.createElement('p');empty.className='source-line';
    empty.textContent='No athletic measurements recorded in HotB yet.';
    athleticArticle.appendChild(empty);
   }
   const line=document.createElement('p');line.className='source-line';
   line.textContent='Athletic bests synchronized from HotB · '+stamp;
   athleticArticle.appendChild(line);
  }
 }catch(error){console.info('Rebels Scout profile awaiting HotB public sync:',error.message);historical()}
})();
