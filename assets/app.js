(()=>{
'use strict';
document.documentElement.classList.add('js');
const menu=document.querySelector('.menu'),nav=document.querySelector('.nav');
if(menu&&nav){const setMenu=(open)=>{menu.setAttribute('aria-expanded',String(open));nav.dataset.open=String(open);};setMenu(false);menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus();}});matchMedia('(min-width:681px)').addEventListener('change',e=>{if(e.matches)setMenu(false);});}
const filter=document.querySelector('[data-filter]'),search=document.querySelector('[data-search]'),getItems=()=>[...document.querySelectorAll('[data-item]')],count=document.querySelector('[data-count]');
const normalize=s=>s.toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function update(){let n=0;for(const item of getItems()){const ok=(!filter||filter.value==='all'||item.dataset.item===filter.value)&&(!search||normalize(item.textContent).includes(normalize(search.value.trim())));item.hidden=!ok;if(ok)n++;}if(count)count.textContent=n+' találat'+(n===0?' – próbálj más keresést.':'');}
if(filter||search){filter?.addEventListener('change',update);search?.addEventListener('input',update);update();window.thseRefreshFilter=update;}
const form=document.querySelector('#message-form');if(form){form.querySelector('[type=submit]').disabled=false;const output=document.querySelector('#message-output'),status=document.querySelector('#message-status'),copy=document.querySelector('#copy-message');form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;const data=new FormData(form);const message=String(data.get('message')).trim();if(message.length<10){status.textContent='Legalább 10 karakteres üzenetet írj.';return;}output.value='Tisztelt Taktaharkányi Sportegyesület!\n\nTéma: '+data.get('topic')+'\n\n'+message+'\n\nÜdvözlettel';output.hidden=false;copy.hidden=false;status.textContent='Az üzenet elkészült helyben; még nincs elküldve.';output.focus();});copy.addEventListener('click',async()=>{try{if(!navigator.clipboard)throw Error('clipboard');await navigator.clipboard.writeText(output.value);status.textContent='Az üzenet a vágólapra került. Még nincs elküldve.';}catch{output.focus();output.select();status.textContent='Automatikus másolás nem érhető el. Másold ki a kijelölt szöveget.';}});}

})();

/* Kapcsolati űrlap – Netlify Forms, oldalon maradva */
(()=>{const f=document.querySelector('#contact-form');if(!f)return;const st=document.querySelector('#contact-status');
f.addEventListener('submit',async e=>{e.preventDefault();if(!f.reportValidity())return;const btn=f.querySelector('[type=submit]');btn.disabled=true;st.textContent='Küldés folyamatban…';
try{const r=await fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(f)).toString()});if(!r.ok)throw new Error(r.status);
f.reset();st.textContent='Köszönjük! Az üzenetedet megkaptuk, hamarosan válaszolunk.';}
catch(err){st.textContent='Az üzenetet most nem sikerült elküldeni. Kérjük, próbáld újra később, vagy írj nekünk a Facebook-oldalunkon.';}
finally{btn.disabled=false;}});})();
