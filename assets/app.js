(()=>{
'use strict';
document.documentElement.classList.add('js');
/* a képernyőmagasság egyszer rögzítve (csak szélességváltáskor/elforgatáskor frissül), hogy a mobilos címsor eltűnésekor ne méreteződjön át a nyitórész */
(()=>{const r=document.documentElement;let w=innerWidth;const set=()=>r.style.setProperty('--vu',(innerHeight/100)+'px');set();addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;set();}});addEventListener('orientationchange',()=>setTimeout(()=>{w=innerWidth;set();},300));})();
const head=document.querySelector('.sitehead');if(head){const wide=matchMedia('(min-width:1101px)');let on=false,tick=false;const set=v=>{if(v!==on){on=v;head.classList.toggle('scrolled',v);}};const onScroll=()=>{if(tick)return;tick=true;requestAnimationFrame(()=>{tick=false;if(!wide.matches){set(false);return;}const y=scrollY;if(!on&&y>80)set(true);else if(on&&y<8)set(false);});};addEventListener('scroll',onScroll,{passive:true});wide.addEventListener('change',onScroll);onScroll();}
const menu=document.querySelector('.menu'),nav=document.querySelector('.nav');
if(menu&&nav){const setMenu=(open)=>{menu.setAttribute('aria-expanded',String(open));nav.dataset.open=String(open);};setMenu(false);menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus();}});matchMedia('(min-width:1101px)').addEventListener('change',e=>{if(e.matches)setMenu(false);});}
const filter=document.querySelector('[data-filter]'),search=document.querySelector('[data-search]'),getItems=()=>[...document.querySelectorAll('[data-item]')],count=document.querySelector('[data-count]');
const normalize=s=>s.toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function update(){let n=0;for(const item of getItems()){const ok=(!filter||filter.value==='all'||item.dataset.item===filter.value)&&(!search||normalize(item.textContent).includes(normalize(search.value.trim())));item.hidden=!ok;if(ok)n++;}if(count)count.textContent=n+' találat'+(n===0?' – próbálj más keresést.':'');}
if(filter||search){filter?.addEventListener('change',update);search?.addEventListener('input',update);update();window.thseRefreshFilter=update;}
const form=document.querySelector('#message-form');if(form){form.querySelector('[type=submit]').disabled=false;const output=document.querySelector('#message-output'),status=document.querySelector('#message-status'),copy=document.querySelector('#copy-message');form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;const data=new FormData(form);const message=String(data.get('message')).trim();if(message.length<10){status.textContent='Legalább 10 karakteres üzenetet írj.';return;}output.value='Tisztelt Taktaharkányi Sportegyesület!\n\nTéma: '+data.get('topic')+'\n\n'+message+'\n\nÜdvözlettel';output.hidden=false;copy.hidden=false;status.textContent='Az üzenet elkészült helyben; még nincs elküldve.';output.focus();});copy.addEventListener('click',async()=>{try{if(!navigator.clipboard)throw Error('clipboard');await navigator.clipboard.writeText(output.value);status.textContent='Az üzenet a vágólapra került. Még nincs elküldve.';}catch{output.focus();output.select();status.textContent='Automatikus másolás nem érhető el. Másold ki a kijelölt szöveget.';}});}

})();

/* Kapcsolati űrlap – Web3Forms (a hozzáférési kulcs a data/beallitasok.json-ban, a Pages CMS „Beállítások” részén) */
(()=>{const f=document.querySelector('#contact-form');if(!f)return;const st=document.querySelector('#contact-status');
const keyP=fetch('data/beallitasok.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>(d&&d.web3forms_access_key||'').trim()).catch(()=>'');
f.addEventListener('submit',async e=>{e.preventDefault();if(!f.reportValidity())return;const btn=f.querySelector('[type=submit]');
const fd=new FormData(f);if(fd.get('botcheck'))return;
btn.disabled=true;st.textContent='Küldés folyamatban…';
try{const key=await keyP;if(!key)throw new Error('nokey');
const body={access_key:key,subject:'Új üzenet a weboldalról – '+fd.get('tema'),from_name:'Taktaharkányi SE weboldal',
'Téma':fd.get('tema'),'Név':fd.get('nev'),'Elérhetőség':fd.get('elerhetoseg'),'Üzenet':fd.get('uzenet')};
const r=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body)});
const j=await r.json().catch(()=>({}));if(!r.ok||!j.success)throw new Error(j.message||r.status);
f.reset();st.textContent='Köszönjük! Az üzenetedet megkaptuk, hamarosan válaszolunk.';}
catch(err){st.textContent='Az üzenetet most nem sikerült elküldeni. Kérjük, próbáld újra később, vagy írj nekünk a Facebook-oldalunkon.';}
finally{btn.disabled=false;}});})();
