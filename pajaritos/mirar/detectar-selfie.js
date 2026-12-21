(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const home=$('inicio'),viewer=$('visor'),video=$('camara'),canvas=$('foto'),ctx=canvas.getContext('2d'),activate=$('activar'),capture=$('capturar'),controls=$('controles'),scan=$('escaneo'),result=$('resultado'),download=$('descargar'),share=$('compartir'),switchCamera=$('cambiar');
  const images=Array.from({length:6},(_,i)=>{const image=new Image();image.src=`assets/pajarito-${i+1}-mini.png`;return image;});
  const rand=(a,b)=>a+(b-a)*Math.random();
  let stream=null,sequence=0,state='home',lastBird=-1,url=null,file=null,facing='user';
  function stop(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;}
  function clearPhoto(){if(url)URL.revokeObjectURL(url);url=null;file=null;download.removeAttribute('href');canvas.width=1;canvas.height=1;}
  function goHome(message=''){
    sequence++;state='home';facing='user';stop();clearPhoto();viewer.hidden=true;home.hidden=false;activate.disabled=false;activate.textContent='Activar cámara de detección de pajaritos';$('error').textContent=message;$('error').hidden=!message;
  }
  async function start(requested=facing,switching=false){
    if(state==='opening')return;
    const previous=facing;const ticket=++sequence;state='opening';stop();clearPhoto();activate.disabled=true;activate.textContent='Abriendo cámara…';$('error').hidden=true;capture.disabled=true;switchCamera.disabled=true;switchCamera.hidden=false;video.hidden=false;canvas.hidden=true;controls.hidden=false;scan.hidden=true;result.hidden=true;$('marco').hidden=false;$('titulo-visor').textContent='Abriendo cámara…';
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('La cámara no está disponible.');
      const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:switching?{exact:requested}:{ideal:requested},width:{ideal:1920},height:{ideal:1080}},audio:false});
      if(ticket!==sequence){s.getTracks().forEach(t=>t.stop());return;}
      stream=s;const actual=s.getVideoTracks?.()[0]?.getSettings?.().facingMode;facing=actual==='user'||actual==='environment'?actual:requested;video.classList.toggle('selfie',facing==='user');video.srcObject=s;viewer.hidden=false;home.hidden=true;
      await video.play();if(ticket!==sequence)return;
      if(!video.videoWidth){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Sin imagen')),5000);video.addEventListener('loadeddata',()=>{clearTimeout(timer);resolve()},{once:true});});}
      if(ticket!==sequence)return;
      if(!video.videoWidth||!video.videoHeight)throw Error('Sin imagen');
      state='live';capture.disabled=false;switchCamera.disabled=false;$('titulo-visor').textContent=facing==='user'?'SELFIE':'Cámara trasera';switchCamera.textContent=facing==='user'?'Cámara trasera':'SELFIE';
    }catch(error){if(ticket!==sequence)return;if(switching){state='retry';await start(previous);if(state==='live')$('titulo-visor').textContent=(facing==='user'?'SELFIE':'Cámara trasera')+' · no pudimos cambiar';return;}goHome(error.name==='NotAllowedError'?'Permití el acceso a la cámara e intentá de nuevo.':'No pudimos abrir la cámara. Intentá de nuevo.');}
  }
  // Crop the source by the same centered cover geometry as the live preview.
  function snap(){
    const sw=video.videoWidth,sh=video.videoHeight,rect=video.getBoundingClientRect(),aspect=rect.width/rect.height;
    if(!(sw&&sh&&aspect>0))throw Error('Sin imagen');
    const cw=Math.min(sw,sh*aspect),ch=cw/aspect;const factor=Math.min(1,1920/Math.max(cw,ch));
    canvas.width=Math.max(1,Math.round(cw*factor));canvas.height=Math.max(1,Math.round(ch*factor));
    ctx.save();if(facing==='user'){ctx.translate(canvas.width,0);ctx.scale(-1,1);}ctx.drawImage(video,(sw-cw)/2,(sh-ch)/2,cw,ch,0,0,canvas.width,canvas.height);ctx.restore();
  }
  async function pickBird(){
    const available=images.map((im,i)=>({im,i}));
    await Promise.allSettled(available.map(({im})=>im.decode()));
    const loaded=available.filter(({im})=>im.naturalWidth&&im.naturalHeight);
    const choices=loaded.filter(({i})=>i!==lastBird);const pool=choices.length?choices:loaded;
    if(!pool.length)throw Error('No cargaron los pajaritos');
    const {im,i}=pool[Math.floor(Math.random()*pool.length)];lastBird=i;return im;
  }
  function placeBird(im){
    const w=canvas.width,h=canvas.height,ratio=im.naturalWidth/im.naturalHeight;
    // Keep the top 5% and bottom 20% of the photo clear of the artwork.
    const top=h*.05,bottom=h*.80;
    const bw=Math.min(w*rand(.76,.84),(bottom-top)*ratio),bh=bw/ratio;
    const centerX=w*rand(.32,.68),feetY=h*rand(.31,.43);
    const x=Math.max(w*.02,Math.min(w*.98-bw,centerX-bw/2));
    const y=Math.max(top,Math.min(bottom-bh,feetY-bh));
    ctx.drawImage(im,x,y,bw,bh);
  }
  function makeBlob(){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('No se pudo preparar la foto')),'image/jpeg',.93));}
  async function take(){
    if(state!=='live')return;const ticket=++sequence;state='processing';capture.disabled=true;switchCamera.hidden=true;switchCamera.disabled=true;
    try{
      snap();canvas.hidden=false;video.hidden=true;controls.hidden=true;$('marco').hidden=true;scan.hidden=false;stop();$('titulo-visor').textContent='Revelando foto';
      const [im]=await Promise.all([pickBird(),new Promise(r=>setTimeout(r,950))]);if(ticket!==sequence)return;
      placeBird(im);const blob=await makeBlob();if(ticket!==sequence)return;
      file=new File([blob],`pajarito-${Date.now()}.jpg`,{type:'image/jpeg'});url=URL.createObjectURL(file);download.href=url;download.download=file.name;
      try{share.hidden=!(navigator.share&&navigator.canShare?.({files:[file]}));}catch{share.hidden=true;}
      $('estado').textContent='¡Encontramos uno!';scan.hidden=true;result.hidden=false;state='result';$('titulo-visor').textContent='Cámara de detección';
    }catch{if(ticket===sequence)goHome('No pudimos revelar la foto. Intentá de nuevo.');}
  }
  activate.addEventListener('click',()=>start('user'));capture.addEventListener('click',take);$('salir').addEventListener('click',()=>goHome());$('otra').addEventListener('click',()=>start(facing));switchCamera.addEventListener('click',()=>{if(state==='live')return start(facing==='user'?'environment':'user',true);});
  share.addEventListener('click',async()=>{if(!file)return;try{await navigator.share({files:[file],title:'¡Encontramos un pajarito!'});}catch(e){if(e.name!=='AbortError')$('estado').textContent='Podés descargar la foto y compartirla desde tu galería.';}});
  window.addEventListener('pagehide',()=>{goHome();});
})();
