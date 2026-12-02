'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const gallery=$('pj-gallery'),editor=$('pj-editor'),canvas=$('pj-canvas'),status=$('pj-status');
 const palette=[...document.querySelectorAll('.pj-color')], cards=[...document.querySelectorAll('.pj-card')];
 let active=null, svg=null, paint=palette[0].dataset.color, history=[];
 const zones=()=>[...svg.querySelectorAll('[data-zone]')];
 const announce=message=>{status.textContent=message};
 const updateUndo=()=>{$('pj-undo').disabled=!history.length};
 function chooseColor(button){
  paint=button.dataset.color;palette.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  $('pj-color-label').textContent=button.getAttribute('aria-label')+' seleccionado';
 }
 palette.forEach(button=>button.addEventListener('click',()=>chooseColor(button)));
 function colorZone(zone){
  const previous=zone.getAttribute('fill');
  if(previous.toUpperCase()===paint)return;
  history.push([{zone,previous}]);zone.setAttribute('fill',paint);updateUndo();
 }
 function open(card){
  active=card;history=[];chooseColor(palette[0]);announce('');
  svg=card.querySelector('svg').cloneNode(true);
  const filter=svg.querySelector('filter');
  if(filter){const old=filter.id;filter.id='pj-editor-ink';svg.querySelectorAll('image').forEach(img=>{if(img.getAttribute('filter')==='url(#'+old+')')img.setAttribute('filter','url(#pj-editor-ink)')})}
  svg.removeAttribute('aria-hidden');svg.setAttribute('role','group');svg.setAttribute('aria-label',card.querySelector('.pj-label').textContent);
  for(const zone of zones()){
   zone.setAttribute('fill','#FFFFFF');zone.setAttribute('tabindex','0');zone.setAttribute('role','button');zone.setAttribute('aria-label','Pintar zona '+zone.dataset.zone);
   zone.addEventListener('click',()=>colorZone(zone));
   zone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();colorZone(zone)}});
  }
  canvas.replaceChildren(svg);gallery.hidden=true;editor.hidden=false;document.body.classList.add('pj-editing');updateUndo();
  $('pj-editor-title').focus({preventScroll:true});editor.scrollIntoView({block:'start'});
 }
 cards.forEach(card=>card.addEventListener('click',()=>open(card)));
 $('pj-back').addEventListener('click',()=>{editor.hidden=true;gallery.hidden=false;document.body.classList.remove('pj-editing');canvas.replaceChildren();svg=null;history=[];if(active){active.focus({preventScroll:true});gallery.scrollIntoView({block:'start'})}});
 function randomPaint(){
  if(!svg)return;
  const targets=zones(),colors=palette.map(b=>b.dataset.color);
  if(!targets.length||!colors.length)return;
  const previous=targets.map(zone=>({zone,previous:zone.getAttribute('fill')}));
  function shuffle(values){
   for(let i=values.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]]}
   return values;
  }
  const next=shuffle([...colors]).slice(0,targets.length);
  while(next.length<targets.length)next.push(colors[Math.floor(Math.random()*colors.length)]);
  shuffle(next);
  if(next.every((color,i)=>color.toUpperCase()===previous[i].previous.toUpperCase())&&colors.length>1){
   const other=next.findIndex(color=>color!==next[0]);
   if(other>0)[next[0],next[other]]=[next[other],next[0]];
   else next[0]=colors.find(color=>color!==next[0]);
  }
  history.push(previous);
  targets.forEach((zone,i)=>zone.setAttribute('fill',next[i]));
  updateUndo();announce('¡Pajarito pintado al azar!');
 }
 $('pj-random').addEventListener('click',randomPaint);
 $('pj-undo').addEventListener('click',()=>{const action=history.pop();if(action)for(const {zone,previous} of action)zone.setAttribute('fill',previous);updateUndo();announce('Último cambio deshecho.')});
 $('pj-reset').addEventListener('click',()=>{if(!svg)return;const change=zones().filter(z=>z.getAttribute('fill').toUpperCase()!=='#FFFFFF').map(zone=>({zone,previous:zone.getAttribute('fill')}));if(change.length)history.push(change);zones().forEach(z=>z.setAttribute('fill','#FFFFFF'));updateUndo();announce('El pajarito vuelve a estar en blanco.')});
 $('pj-download').addEventListener('click',async()=>{
  if(!svg||!active)return;const button=$('pj-download');button.disabled=true;
  let url;const filename='pajarito-'+active.dataset.bird+'.png';
  try{
   const copy=svg.cloneNode(true),vb=svg.viewBox.baseVal,scale=1200/Math.max(vb.width,vb.height);
   copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width',String(Math.round(vb.width*scale)));copy.setAttribute('height',String(Math.round(vb.height*scale)));
   copy.querySelectorAll('[data-zone]').forEach(z=>{z.removeAttribute('tabindex');z.removeAttribute('role');z.removeAttribute('aria-label')});
   url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}));
   const img=new Image();img.src=url;await img.decode();
   const png=document.createElement('canvas');png.width=img.naturalWidth;png.height=img.naturalHeight;const ctx=png.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,png.width,png.height);ctx.drawImage(img,0,0);
   const blob=await new Promise(resolve=>png.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG');
   const link=document.createElement('a'),downloadUrl=URL.createObjectURL(blob);link.href=downloadUrl;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(downloadUrl),10000);announce('Tu pajarito está listo.');
  }catch(e){announce('No se pudo generar el PNG. Volvé a intentarlo.')}finally{if(url)URL.revokeObjectURL(url);button.disabled=false}
 });
})();
