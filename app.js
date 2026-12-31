'use strict';
const KEY='carnet-cistre';
const METERS={reel:'4/4',jig:'6/8','slip jig':'9/8',hornpipe:'4/4',polka:'2/4',slide:'12/8',waltz:'3/4',barndance:'4/4',strathspey:'4/4','three-two':'3/2',mazurka:'3/4',march:'4/4'};
// Accordage GDADA, du grave à l'aigu. "session" : on lit la partition violon,
// l'instrument sonne une octave plus bas (comme au bouzouki).
const TUNINGS={session:['G,','D','A','d','a'],reel:['G,,','D,','A,','D','A']};
let db={tunes:[],sets:[],octave:'session',size:'normal',mode:'both',speed:80};
try{db=Object.assign(db,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){alert("Enregistrement impossible : stockage plein ou bloqué.")}};
const $=s=>document.querySelector(s);
const app=$('#app');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const field=(abc,f)=>{const m=abc.match(new RegExp('^'+f+':\\s*(.*)$','m'));return m?m[1].trim():''};
const byId=id=>db.tunes.find(t=>t.id===id);
const meta=t=>[field(t.abc,'R'),field(t.abc,'K')].filter(Boolean).join(' · ');

// Sépare un texte contenant un ou plusieurs airs (chaque air commence par X:)
function splitAbc(text){
  text=text.replace(/\r\n?/g,'\n').trim();
  if(!text)return[];
  const parts=/^X:/m.test(text)?text.split(/^(?=X:)/m):[text];
  return parts.map(p=>p.trim()).filter(p=>/^K:/m.test(p));
}
function sessionAbc(tune,setting){
  const body=setting.abc.replace(/\r\n?/g,'\n').replace(/\|\s*!\s*/g,'|\n').trim();
  return ['X:1','T:'+tune.name,'R:'+tune.type,'M:'+(METERS[tune.type]||'4/4'),'L:1/8','S:https://thesession.org/tunes/'+tune.id,'K:'+setting.key,body].join('\n');
}
// Recoupe l'ABC en lignes de n mesures : l'option "wrap" d'abcjs supprime la tablature
function reflow(abc,n){
  const lines=abc.split('\n');
  const k=lines.findIndex(l=>/^K:/.test(l));
  const out=lines.slice(0,k+1);
  let row='',bar='',count=0;
  const flush=()=>{const l=(row+bar).trim();if(l)out.push(l);row=bar='';count=0};
  for(const line of lines.slice(k+1)){
    if(/^([A-Za-z]:|%)/.test(line)){flush();out.push(line);continue}
    const tok=line.replace(/\\\s*$/,'').replace(/\|\s*(\d)/g,'|[$1').split(/("[^"]*"|:*\|[|\]:]*|::|\[\|)/);
    tok.forEach((x,i)=>{
      if(i%2===0){bar+=x;return}
      if(x[0]==='"'){bar+=x;return}
      // une levée (3 notes au plus) ne compte pas comme une mesure
      const notes=(bar.replace(/"[^"]*"|![^!]*!/g,'').match(/[A-Ga-g]/g)||[]).length;
      row+=bar+x;bar='';
      if(notes>3&&++count>=n)flush();
    });
    bar+=' ';
  }
  flush();
  return out.join('\n');
}
function draw(el,abc){
  if(!window.ABCJS){el.textContent="La bibliothèque de partitions n'est pas chargée : reconnectez-vous une fois au réseau.";return}
  const big=db.size==='big';
  el.innerHTML='';el.removeAttribute('style');
  const box=el.appendChild(document.createElement('div'));
  const opts={responsive:'resize',staffwidth:big?320:430,add_classes:true,paddingleft:4,paddingright:4};
  if(db.mode!=='score')opts.tablature=[{instrument:'fiveString',label:'',tuning:TUNINGS[db.octave]}];
  // Les champs S: et R: restent stockés mais ne sont pas affichés sur la partition
  ABCJS.renderAbc(box,reflow(abc.replace(/^[SRN]:.*\n/gm,''),2),opts);
  if(db.mode==='tab')tabOnly(el,box);
}
// Rythme au-dessus de la tablature : hampes, ligatures et points
function rhythm(line,y){
  const NS='http://www.w3.org/2000/svg';
  const g=document.createElementNS(NS,'g');
  const add=(tag,a)=>{const e=g.appendChild(document.createElementNS(NS,tag));for(const k in a)e.setAttribute(k,a[k])};
  const bottom=y-10,top=y-28;
  const beams=[...line.querySelectorAll(':scope > .abcjs-beam-elem')].map(b=>b.getBBox());
  const notes=[...line.querySelectorAll(':scope > .abcjs-tabNumber')].map(n=>{
    const b=n.getBBox(),m=(n.getAttribute('class').match(/abcjs-d(\d+(?:-\d+)?)/)||[])[1];
    const d=m?parseFloat(m.replace('-','.')):0.125,x=b.x+b.width/2;
    // durée de base (noire, croche…) et point éventuel
    const dotted=[0.09375,0.1875,0.375,0.75].some(v=>Math.abs(d-v)<0.002);
    const base=dotted?d/1.5:d;
    const flags=base<0.05?3:base<0.078?2:base<0.2?1:0; // les triolets (1/12) comptent comme des croches
    const beam=beams.findIndex(r=>x>=r.x-9&&x<=r.x+r.width+9);
    return {x,base,dotted,flags,beam};
  });
  const bar=(x1,x2,level)=>add('rect',{x:x1,y:top+level*5,width:x2-x1,height:3,fill:'currentColor'});
  notes.forEach((n,i)=>{
    if(n.base<0.9)add('line',{x1:n.x,x2:n.x,y1:n.base>0.4?top+6:top,y2:bottom,stroke:'currentColor','stroke-width':1.3});
    if(n.base>0.4)add('circle',{cx:n.x,cy:n.base>0.9?top+9:top+3,r:3.5,fill:'none',stroke:'currentColor','stroke-width':1.3});
    if(n.dotted)add('circle',{cx:n.x+5,cy:bottom-3,r:1.8,fill:'currentColor'});
    const prev=notes[i-1],next=notes[i+1];
    const joined=o=>o&&n.beam>=0&&o.beam===n.beam;
    for(let l=0;l<n.flags;l++){
      if(joined(next)&&next.flags>l)bar(n.x,next.x,l);
      else if(!(joined(prev)&&prev.flags>l)){
        // note seule : crochet ; double croche dans un groupe : demi-ligature
        if(joined(prev))bar(n.x-7,n.x,l);
        else if(joined(next))bar(n.x,n.x+7,l);
        else add('path',{d:`M${n.x} ${top+l*5}q8 3 6 10`,fill:'none',stroke:'currentColor','stroke-width':1.6});
      }
    }
  });
  return g;
}
// Tablature seule : une image par ligne, cadrée sur la portée de tablature
function tabOnly(el,box){
  const svg=box.querySelector('svg');
  const width=svg.viewBox.baseVal.width;
  const lines=[...svg.querySelectorAll(':scope > g.abcjs-staff-wrapper')];
  const out=lines.map((line,i)=>{
    const staff=line.querySelector(':scope > .abcjs-staff.abcjs-v1');
    if(!staff)return null;
    const tab=staff.getBBox();
    let top=tab.y-33;
    // les crochets de 1re et 2e fin descendent juste au-dessus de la tablature
    // (et les crochets de triolets) passent au-dessus du rythme
    const endings=[...line.querySelectorAll(':scope > .abcjs-ending, :scope > .abcjs-triplet')];
    if(endings.length)top-=22;
    const s=svg.cloneNode(false);
    s.removeAttribute('style');s.removeAttribute('width');s.removeAttribute('height');
    s.setAttribute('viewBox',`0 ${top} ${width} ${tab.y+tab.height+8-top}`);
    s.style.cssText='display:block;width:100%;overflow:hidden;margin:6px 0 12px';
    svg.querySelectorAll(':scope > style').forEach(x=>s.appendChild(x.cloneNode(true)));
    const g=line.cloneNode(true);
    const moved=g.querySelectorAll(':scope > .abcjs-ending, :scope > .abcjs-triplet');
    endings.forEach((e,j)=>{const b=e.getBBox();moved[j].setAttribute('transform',`translate(0 ${tab.y-33-b.y-b.height})`)});
    g.querySelectorAll(':scope > *').forEach((c,j)=>{
      const o=line.children[j];
      if(o.classList.contains('abcjs-ending')||o.classList.contains('abcjs-triplet'))return;
      // les silences restent, placés sur la tablature
      if(o.classList.contains('abcjs-rest')){const r=o.getBBox();c.setAttribute('transform',`translate(0 ${tab.y+tab.height/2-r.y-r.height/2})`);return}
      const b=o.getBBox();
      if(b.y+b.height<tab.y-2)c.remove();
      else if(o.classList.contains('abcjs-note')&&!o.classList.contains('abcjs-tabNumber'))c.remove();
      else if(o.classList.contains('abcjs-beam-elem')||o.classList.contains('abcjs-staff-extra'))c.remove();
    });
    g.appendChild(rhythm(line,tab.y));
    s.appendChild(g);return s;
  }).filter(Boolean);
  if(out.length)el.replaceChildren(...out);
}
const modeBar=()=>`<div class="row modes">${[['score','Partition'],['tab','Tablature'],['both','Les deux']].map(([v,l])=>`<button data-mode="${v}" class="${db.mode===v?'p':''}">${l}</button>`).join('')}</div>`;
const bindModes=redraw=>app.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{db.mode=b.dataset.mode;save();redraw()});
function addTune(abc){
  const same=db.tunes.find(t=>t.abc===abc);
  if(same)return same;
  const t={id:uid(),title:field(abc,'T')||'Sans titre',abc};
  db.tunes.push(t);save();return t;
}
function show(view,arg){
  stop();
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
  scrollTo(0,0);
  VIEWS[view](arg);
}
// Import du tableau des sets : une ligne de titres (« Set 1 » en 1re colonne),
// puis les lignes tonalité, remarques et liens TheSession, colonne par colonne
function parseCsv(text){
  const rows=[[]];let cell='',q=false;
  const sep=(text.split('\n')[0].match(/;/g)||[]).length>(text.split('\n')[0].match(/,/g)||[]).length?';':',';
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++}else q=false}
    else if(c==='"')q=true;
    else if(c===sep){rows[rows.length-1].push(cell);cell=''}
    else if(c==='\n'){rows[rows.length-1].push(cell);cell='';rows.push([])}
    else if(c!=='\r')cell+=c;
  }
  rows[rows.length-1].push(cell);return rows;
}
// Format « une ligne par air » : Set, Titre, Type, Tonalité, Lien, Version, Remarques.
// Les colonnes sont reconnues à leur en-tête ; une case Set vide = air seul.
function parseList(rows){
  const norm=h=>h.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const head=rows[0].map(norm),col=n=>head.indexOf(n);
  if(col('titre')<0||col('lien')<0)return null;
  const sets=new Map(),urls={},all=[];
  for(const row of rows.slice(1)){
    const get=n=>col(n)<0?'':(row[col(n)]||'').trim();
    const title=get('titre');if(!title)continue;
    const url=get('lien').match(/thesession\.org\/tunes\/(\d+)(?:#setting(\d+))?/);
    const nb=get('version').match(/\d+/);
    const t={title,id:url?.[1],setting:url?.[2],notes:get('remarques')?[get('remarques')]:[],
      key:get('tonalite')?[get('type')||'Reel',get('tonalite')].join(', ')+(nb?' #'+nb[0]:''):''};
    if(t.id)urls[title]=t.id;
    const name=get('set');
    if(!sets.has(name))sets.set(name,{name,tunes:[]});
    sets.get(name).tunes.push(t);all.push(t);
  }
  all.forEach(t=>t.id=t.id||urls[t.title]);
  return [...sets.values()];
}
function parseSets(text){
  const list=parseList(parseCsv(text.replace(/^\uFEFF/,'')));
  if(list)return list;
  const sets=[],urls={};let set=null;
  for(const row of parseCsv(text.replace(/^\uFEFF/,''))){
    const cells=row.map(c=>c.trim());
    if(cells[0]){set={name:cells[0],tunes:cells.slice(1).map(title=>title?{title,key:'',notes:[]}:null)};sets.push(set);continue}
    if(!set)continue;
    cells.slice(1).forEach((c,i)=>{
      const t=set.tunes[i];if(!t||!c)return;
      const url=c.match(/thesession\.org\/tunes\/(\d+)(?:#setting(\d+))?/);
      if(url){t.id=url[1];t.setting=url[2];urls[t.title]=url[1]}
      else if(/^(reel|jig|slip jig|hornpipe|polka|slide|waltz|barndance|strathspey|march|mazurka|three-two)\b/i.test(c)){
        t.key=c;
      }else t.notes.push(c);
    });
  }
  sets.forEach(x=>{x.tunes=x.tunes.filter(Boolean);x.tunes.forEach(t=>{t.id=t.id||urls[t.title]})});
  return sets.filter(x=>x.tunes.length);
}
const PITCH={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function readKey(str){
  const m=String(str).match(/^\s*([A-G])([#b]?)\s*(mix|dor|maj|min|m)?/i);
  if(!m)return null;
  const x=(m[3]||'').toLowerCase();
  return {tonic:(PITCH[m[1].toUpperCase()]+(m[2]==='#'?1:m[2]==='b'?11:0))%12,mode:x==='m'||x==='min'?'min':x==='maj'||!x?'maj':x};
}
// Choisit la version de TheSession la plus proche de la tonalité voulue, et la transpose au besoin
function pick(tune,item){
  const want=readKey(item.key.replace(/^(slip jig|three-two|\w+)[ ,]*/i,''));
  const nb=item.key.match(/#\s*(\d+)/);
  let list=tune.settings;
  if(item.setting)list=list.filter(x=>String(x.id)===item.setting);
  else if(nb&&list[nb[1]-1])list=[list[nb[1]-1]];
  if(!list.length)list=tune.settings;
  const minor=m=>m==='min'||m==='dor';
  const same=(a,b)=>a.mode===b.mode, near=(a,b)=>same(a,b)||(minor(a.mode)&&minor(b.mode));
  let setting,steps=0,warn='';
  if(want){
    const find=test=>list.find(x=>{const k=readKey(x.key);return k&&test(k)});
    setting=find(k=>k.tonic===want.tonic&&same(k,want))||find(k=>k.tonic===want.tonic&&near(k,want));
    if(!setting){
      setting=find(k=>same(k,want))||find(k=>near(k,want));
      if(setting){
        steps=(want.tonic-readKey(setting.key).tonic+12)%12;if(steps>6)steps-=12;
        warn='transposé depuis '+setting.key;
      }else warn='pas trouvé dans votre tonalité, gardé en '+list[0].key;
    }
  }
  setting=setting||list[0];
  let abc=sessionAbc(tune,setting).replace(/^T:.*$/m,()=>'T:'+item.title);
  if(steps)abc=ABCJS.strTranspose(abc,ABCJS.renderAbc('*',abc),steps);
  const notes=[item.key.match(/\(.*\)/)?.[0],...item.notes].filter(Boolean).join(' ; ');
  if(notes)abc=abc.replace(/^K:/m,()=>'N:'+notes+'\nK:');
  return {abc,warn};
}
async function importCsv(text,log,fromSheet){
  const sets=parseSets(text),report=[],cache={};
  if(!sets.length){log('Aucun set reconnu dans ce fichier.');return}
  const total=sets.reduce((n,x)=>n+x.tunes.length,0);let done=0,ok=0;
  for(const set of sets){
    const ids=[];let failed=0;
    for(const item of set.tunes){
      log(`Import ${++done}/${total} : ${esc(item.title)}`);
      try{
        if(!item.id)throw new Error('pas de lien');
        if(!cache[item.id]){
          const r=await fetch(`https://thesession.org/tunes/${item.id}?format=json`);
          if(!r.ok)throw new Error(r.status);
          cache[item.id]=await r.json();
          await new Promise(f=>setTimeout(f,300));
        }
        const {abc,warn}=pick(cache[item.id],item);
        // un air déjà présent (même titre, lien et tonalité) est gardé, avec vos retouches
        const have=db.tunes.find(x=>['T','S','K'].every(f=>field(x.abc,f)===field(abc,f)));
        ids.push((have||addTune(abc)).id);ok++;
        if(warn)report.push(`${item.title} (${set.name||'air seul'}) : ${warn}`);
      }catch(e){failed++;report.push(`${item.title} (${set.name}) : non importé (${item.id?'TheSession ne répond pas':'pas de lien'})`)}
    }
    // un nouvel import met à jour le set du même nom au lieu de le dupliquer
    const old=db.sets.find(x=>x.name===set.name);
    // en cas d'échec partiel, un set existant n'est pas amputé
    if(set.name&&ids.length&&!(old&&failed)){
      if(old){old.ids=ids;if(fromSheet)old.sheet=true}else db.sets.push({id:uid(),name:set.name,ids,sheet:!!fromSheet});
      save();
    }
  }
  // les sets venus de la feuille et supprimés depuis disparaissent (les airs restent)
  if(fromSheet){db.sets=db.sets.filter(x=>!x.sheet||sets.some(y=>y.name===x.name));save()}
  log(`<b>${ok} airs sur ${total} importés.</b>`+(report.length?'<br>À vérifier :<br>'+report.map(esc).join('<br>'):''));
}
// Écoute : synthétiseur d'abcjs. Durée d'une mesure à 100 %, en millisecondes
const MEASURE={reel:1200,jig:1140,'slip jig':1640,slide:1850,hornpipe:1500,polka:1000,waltz:1600,mazurka:1400,barndance:1500,strathspey:1600,march:1200,'three-two':1800};
let audio=null,synth=null,run=0;
function stop(){
  run++;
  if(synth){try{synth.stop()}catch(e){}synth=null}
  const b=$('#play');if(b){b.textContent='▶ Écouter';$('#snd').textContent=''}
}
async function play(tunes){
  stop();
  const me=run,btn=$('#play'),info=$('#snd');
  btn.textContent='■ Arrêter';info.textContent='Chargement des sons…';
  try{
    // iPhone : le son doit être débloqué pendant le toucher, avant toute attente
    if(navigator.audioSession)navigator.audioSession.type='playback';
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    await audio.resume();
    const next=async i=>{
      if(me!==run)return;
      if(i>=tunes.length){if($('#loop').checked)return next(0);return stop()}
      const t=tunes[i];
      const visualObj=ABCJS.renderAbc('*',t.abc)[0];
      const one=new ABCJS.synth.CreateSynth();
      await one.init({audioContext:audio,visualObj,
        millisecondsPerMeasure:(MEASURE[field(t.abc,'R')]||1400)*100/db.speed,
        options:{program:25,onEnded:()=>{if(me===run)setTimeout(()=>next(i+1),0)}}});
      await one.prime();
      if(me!==run)return;
      synth=one;info.textContent=tunes.length>1?t.title:'';one.start();
    };
    await next(0);
  }catch(e){if(me===run){stop();$('#snd').textContent="Lecture impossible : au premier usage, les sons demandent une connexion."}}
}
const playBar=()=>`<div class="row"><button class="p" id="play">▶ Écouter</button>
  <select id="speed" style="width:auto">${[50,60,70,80,90,100,110].map(v=>`<option value="${v}" ${v===db.speed?'selected':''}>Tempo ${v} %</option>`).join('')}</select>
  <label><input type="checkbox" id="loop" style="width:auto"> En boucle</label></div><small id="snd"></small>`;
function bindPlay(tunes){
  $('#play').onclick=()=>$('#play').textContent.startsWith('■')?stop():play(tunes);
  $('#speed').onchange=e=>{db.speed=+e.target.value;save();if($('#play').textContent.startsWith('■'))play(tunes)};
}
// Synchronisation avec une Google Sheet partagée « avec le lien »
function viaScript(url){ // repli si la lecture directe est refusée par le navigateur
  return new Promise((ok,ko)=>{
    const name='gs'+uid(),tag=document.createElement('script');
    const end=()=>{delete window[name];tag.remove();clearTimeout(timer)};
    const timer=setTimeout(()=>{end();ko(new Error('délai'))},15000);
    window[name]=d=>{end();d.table?ok(d.table.rows.map(r=>r.c.map(c=>'"'+String(c?.v??'').replace(/"/g,'""')+'"').join(',')).join('\n')):ko(new Error('refus'))};
    tag.onerror=()=>{end();ko(new Error('réseau'))};
    tag.src=url+'&tqx=responseHandler:'+name;document.head.appendChild(tag);
  });
}
async function readSheet(link){
  const id=(link.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/)||[])[1];
  if(!id)throw new Error('lien');
  const gid=(link.match(/[#&?]gid=(\d+)/)||[])[1];
  const base='https://docs.google.com/spreadsheets/d/'+id,tab=gid?'&gid='+gid:'';
  try{
    const r=await fetch(base+'/export?format=csv'+tab);
    if(r.ok&&/csv/.test(r.headers.get('content-type')||''))return await r.text();
  }catch(e){}
  return viaScript(base+'/gviz/tq?headers=0'+tab);
}
async function sync(log){
  log('Lecture de la feuille…');
  let text;
  try{text=await readSheet(db.sheet)}
  catch(e){log("Feuille illisible. Vérifiez le lien, le partage « Tous les utilisateurs disposant du lien » et le réseau.");return}
  await importCsv(text,log,true);
}
const VIEWS={
  lib(){
    app.innerHTML=`<h1>Mes airs <small>version 9</small></h1><input id="q" placeholder="Titre, type, tonalité…"><ul id="l"></ul>`;
    const list=()=>{
      const q=$('#q').value.toLowerCase();
      const rows=db.tunes.filter(t=>(t.title+' '+meta(t)).toLowerCase().includes(q)).sort((a,b)=>a.title.localeCompare(b.title));
      $('#l').innerHTML=rows.map(t=>`<li><button class="t" data-id="${t.id}">${esc(t.title)}<br><small>${esc(meta(t))}</small></button></li>`).join('')||'<li><small>Aucun air. Touchez « Ajouter ».</small></li>';
      $('#l').querySelectorAll('.t').forEach(b=>b.onclick=()=>show('tune',b.dataset.id));
    };
    $('#q').oninput=list;list();
  },
  tune(id){
    const t=byId(id);
    app.innerHTML=`<h1>${esc(t.title)}</h1>${field(t.abc,'N')?`<p><small>${esc(field(t.abc,'N'))}</small></p>`:''}${playBar()}${modeBar()}<div class="sheet" id="s"></div>
    <div class="row"><select id="set"><option value="">Ajouter à une suite…</option>${db.sets.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}<option value="new">Nouvelle suite…</option></select></div>
    <details><summary>Modifier l'ABC</summary><textarea id="abc" rows="12">${esc(t.abc)}</textarea><button class="p" id="ok">Enregistrer</button></details>
    <div class="row"><button id="del">Supprimer cet air</button></div>`;
    draw($('#s'),t.abc);bindModes(()=>show('tune',id));bindPlay([t]);
    $('#set').onchange=e=>{
      let s=db.sets.find(s=>s.id===e.target.value);
      if(e.target.value==='new'){const n=prompt('Nom de la suite');if(!n){e.target.value='';return}s={id:uid(),name:n,ids:[]};db.sets.push(s)}
      if(s){s.ids.push(t.id);save();show('set',s.id)}
    };
    $('#ok').onclick=()=>{t.abc=$('#abc').value.trim();t.title=field(t.abc,'T')||'Sans titre';save();show('tune',id)};
    $('#del').onclick=()=>{if(!confirm('Supprimer « '+t.title+' » ?'))return;db.tunes=db.tunes.filter(x=>x!==t);db.sets.forEach(s=>s.ids=s.ids.filter(i=>i!==id));save();show('lib')};
  },
  sets(){
    app.innerHTML=`<h1>Mes suites</h1>${db.sheet?'<button class="p" id="sync">↻ Synchroniser</button><p id="log"></p>':'<p><small>Pour synchroniser avec votre Google Sheet, collez son lien dans « Réglages ».</small></p>'}<ul>${db.sets.map(s=>`<li><button class="t" data-id="${s.id}">${esc(s.name)}<br><small>${esc(s.ids.map(i=>byId(i)?.title).filter(Boolean).join(' / '))}</small></button></li>`).join('')||'<li><small>Ouvrez un air puis « Ajouter à une suite ».</small></li>'}</ul>`;
    app.querySelectorAll('.t').forEach(b=>b.onclick=()=>show('set',b.dataset.id));
    if(db.sheet)$('#sync').onclick=async e=>{
      const out=$('#log');e.target.disabled=true;let last='';
      await sync(m=>out.innerHTML=last=m);
      if(out.isConnected){show('sets');$('#log').innerHTML=last}
    };
  },
  set(id){
    const s=db.sets.find(x=>x.id===id);
    app.innerHTML=`<h1>${esc(s.name)}</h1>${playBar()}${modeBar()}${s.ids.map((i,n)=>`<h2>${esc(byId(i).title)}</h2><div class="sheet" data-id="${i}"></div><div class="row"><button data-up="${n}">↑ Monter</button><button data-rm="${n}">Retirer</button></div>`).join('')}
    <div class="row"><button id="ren">Renommer</button><button id="del">Supprimer la suite</button></div>`;
    app.querySelectorAll('.sheet').forEach(el=>draw(el,byId(el.dataset.id).abc));bindModes(()=>show('set',id));bindPlay(s.ids.map(byId));
    app.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const n=+b.dataset.up;if(n){[s.ids[n-1],s.ids[n]]=[s.ids[n],s.ids[n-1]];save();show('set',id)}});
    app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{s.ids.splice(+b.dataset.rm,1);save();show('set',id)});
    $('#ren').onclick=()=>{const n=prompt('Nom de la suite',s.name);if(n){s.name=n;save();show('set',id)}};
    $('#del').onclick=()=>{if(confirm('Supprimer la suite ? Les airs sont conservés.')){db.sets=db.sets.filter(x=>x!==s);save();show('sets')}};
  },
  add(){
    app.innerHTML=`<h1>Ajouter un air</h1><h2>Depuis TheSession.org</h2>
    <input id="q" placeholder="Titre ou adresse thesession.org/tunes/…"><button class="p" id="go">Chercher</button>
    <p id="msg"></p><div id="res"></div>
    <h2>Importer mes sets (CSV)</h2><input type="file" id="csv" accept=".csv,text/csv"><p id="log"></p>
    <h2>Coller de l'ABC</h2><textarea id="abc" rows="8" placeholder="Un ou plusieurs airs"></textarea><button id="paste">Enregistrer</button>`;
    const msg=m=>{const e=$('#msg');if(e)e.textContent=m};
    const get=async u=>{const r=await fetch('https://thesession.org'+u);if(!r.ok)throw new Error(r.status);return r.json()};
    const open=async tid=>{
      msg('Chargement…');
      try{
        const tune=await get('/tunes/'+tid+'?format=json');msg('');
        let n=0;
        $('#res').innerHTML=`<h2>${esc(tune.name)}</h2><select id="v">${tune.settings.map((s,i)=>`<option value="${i}">Version ${i+1} · ${esc(s.key)}</option>`).join('')}</select><div class="sheet" id="pv"></div><button class="p" id="keep">Garder cette version</button>`;
        const pv=()=>draw($('#pv'),sessionAbc(tune,tune.settings[n]));
        $('#v').onchange=e=>{n=+e.target.value;pv()};
        $('#keep').onclick=()=>show('tune',addTune(sessionAbc(tune,tune.settings[n])).id);
        pv();
      }catch(e){msg("TheSession ne répond pas. Vérifiez le réseau et réessayez.")}
    };
    $('#go').onclick=async()=>{
      const q=$('#q').value.trim();if(!q)return;
      const url=q.match(/thesession\.org\/tunes\/(\d+)/);
      if(url)return open(url[1]);
      msg('Recherche…');
      try{
        const d=await get('/tunes/search?format=json&perpage=30&q='+encodeURIComponent(q));
        msg(d.tunes.length?'':'Aucun résultat.');
        $('#res').innerHTML='<ul>'+d.tunes.map(t=>`<li><button class="t" data-id="${t.id}">${esc(t.name)}<br><small>${esc(t.type)}</small></button></li>`).join('')+'</ul>';
        $('#res').querySelectorAll('.t').forEach(b=>b.onclick=()=>open(b.dataset.id));
      }catch(e){msg("TheSession ne répond pas. Vérifiez le réseau et réessayez.")}
    };
    $('#csv').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      const out=$('#log');e.target.disabled=true;
      await importCsv(await file.text(),m=>out.innerHTML=m);
      e.target.disabled=false;
    };
    $('#paste').onclick=()=>{
      const list=splitAbc($('#abc').value);
      if(!list.length)return msg("Il faut au moins une ligne K: (tonalité).");
      list.forEach(addTune);show('lib');
    };
  },
  opt(){
    app.innerHTML=`<h1>Réglages</h1>
    <h2>Tablature GDADA</h2><select id="o"><option value="session">Usage session (sonne une octave plus bas)</option><option value="reel">Hauteur réelle écrite</option></select>
    <h2>Taille</h2><select id="z"><option value="normal">Normale</option><option value="big">Grande</option></select>
    <h2>Google Sheet</h2><input id="sheet" placeholder="Lien de partage de la feuille" value="${esc(db.sheet||'')}">
    <h2>Sauvegarde</h2><p><small>${db.tunes.length} air(s), ${db.sets.length} suite(s), enregistrés sur ce téléphone uniquement.</small></p>
    <div class="row"><button class="p" id="exp">Exporter</button></div>
    <label>Restaurer une sauvegarde<input type="file" id="imp" accept=".json,application/json"></label>`;
    $('#o').value=db.octave;$('#z').value=db.size;
    $('#o').onchange=e=>{db.octave=e.target.value;save()};
    $('#z').onchange=e=>{db.size=e.target.value;save()};
    $('#sheet').onchange=e=>{db.sheet=e.target.value.trim();save()};
    $('#exp').onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,1)],{type:'application/json'}));
      a.download='carnet-cistre.json';a.click();
    };
    $('#imp').onchange=async e=>{
      try{
        const d=JSON.parse(await e.target.files[0].text());
        if(!Array.isArray(d.tunes)||!Array.isArray(d.sets))throw 0;
        if(!confirm('Remplacer le carnet actuel par cette sauvegarde ?'))return;
        const safe=x=>/^[a-z0-9]+$/.test(x.id);
        db=Object.assign(db,{tunes:d.tunes.filter(safe),sets:d.sets.filter(safe)});save();show('lib');
      }catch(err){alert('Fichier non reconnu.')}
    };
  }
};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.v));
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
show('lib');
