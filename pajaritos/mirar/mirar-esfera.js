(()=>{
  "use strict";
  const M=window.PajaritosOrientation;
  const $=id=>document.getElementById(id);
  const start=$("inicio"), button=$("mirar"), message=$("mensaje");
  const viewer=$("visor"), video=$("camara"), hint=$("arrastrar");
  const sprites=[...document.querySelectorAll(".pajarito")];
  let stream=null, attempt=0, active=false, frame=0, sample=null, pose=null;
  let mode="pending", lastScreen=null, birds=[], lastFrame=0;
  let dragYaw=0,dragPitch=0,drag=null;
  let w=0,h=0,focal=1,geometryKey="";
  const rand=(min,max)=>min+Math.random()*(max-min);
  const fadeDuration=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?0:180;
  const screenAngle=()=>Number(screen.orientation?.angle??window.orientation??0)||0;
  function status(text){message.textContent=text;message.hidden=!text}
  function onOrientation(e){
    if(mode==="drag"||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
    sample={alpha:e.alpha,beta:e.beta,gamma:e.gamma};
  }
  function requestOrientation(){
    // The permission API must run synchronously inside the tap handler on iOS.
    if(!("DeviceOrientationEvent" in window))return Promise.resolve(false);
    const api=window.DeviceOrientationEvent;
    let permission;
    try {
      permission=typeof api.requestPermission==="function"
        ? api.requestPermission().then(result=>result==="granted",()=>false)
        : Promise.resolve(true);
    }catch{return Promise.resolve(false)}
    return permission;
  }
  function waitForSample(ms,id){
    return new Promise(resolve=>{
      const deadline=performance.now()+ms;
      function check(){
        if(sample||attempt!==id||performance.now()>=deadline)return resolve(Boolean(sample));
        setTimeout(check,50);
      }
      check();
    });
  }
  function sensorPose(){
    return sample&&M.fromDevice(sample.alpha,sample.beta,sample.gamma,screenAngle());
  }
  function placeBirds(){
    const initial=M.heading(pose);
    // The viewer is at the center of an imaginary sphere: six independent
    // directions, anchored for the entire session. No surface detection.
    const shuffled=[...sprites];
    for(let i=shuffled.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
    }
    const offset=rand(-10,10);
    const first=initial+M.rad(offset);
    const swap=Math.random()<.5?1:-1;
    const positions=[
      {yaw:first,elev:rand(-4,10)}, // one bird near eye level to begin
      {yaw:first+M.rad(180+rand(-12,12)),elev:rand(-9,9)},
      {yaw:first+M.rad(90+rand(-12,12)),elev:swap*rand(32,45)},
      {yaw:first+M.rad(270+rand(-12,12)),elev:-swap*rand(30,44)},
      {yaw:initial+M.rad(rand(0,360)),elev:rand(76,82)}, // ceiling
      {yaw:initial+M.rad(rand(0,360)),elev:-rand(76,82)} // floor
    ];
    birds=shuffled.map((el,i)=>{
      const {yaw,elev:degrees}=positions[i];
      const elev=M.rad(degrees);
      return {
        yaw,elev,dir:M.direction(yaw,elev),
        top:M.direction(yaw,elev+M.rad(2)),
        size:M.rad(rand(12,20)),visibleSince:null,el
      };
    });
  }
  function hideBird(bird){
    if(bird.visibleSince!==null){
      bird.el.style.opacity="0";
      bird.el.style.visibility="hidden";
      bird.visibleSince=null;
    }
  }
  function geometry(){
    w=viewer.clientWidth;h=viewer.clientHeight;
    const vw=video.videoWidth||w,vh=video.videoHeight||h;
    const key=[w,h,vw,vh].join(",");
    if(key===geometryKey)return;
    geometryKey=key;
    // Rear camera field-of-view is not exposed by getUserMedia.
    // Approximate 68 degrees along the uncropped long edge, then match object-fit:cover.
    const sourceFocal=Math.max(vw,vh)/(2*Math.tan(M.rad(68)/2));
    focal=sourceFocal*Math.max(w/vw,h/vh);
  }
  function draw(time){
    if(!active)return;
    const delta=lastFrame?Math.min(time-lastFrame,100):16;
    lastFrame=time;
    if(mode==="sensor"&&sample){
      const angle=screenAngle(),target=sensorPose();
      pose=lastScreen!==angle?target:M.slerp(pose,target,1-Math.exp(-delta/52));
      lastScreen=angle;
    }else if(mode==="drag")pose=M.fromDrag(dragYaw,dragPitch);
    geometry();
    for(const bird of birds){
      const p=M.project(pose,bird.dir,focal,w,h);
      if(!p){hideBird(bird);continue}
      const el=bird.el;
      if(!el.naturalWidth||!el.naturalHeight){hideBird(bird);continue}
      const top=M.project(pose,bird.top,focal,w,h);
      const roll=top?Math.atan2(top.x-p.x,p.y-top.y):0;
      // Size by the longest dimension, preserving the original aspect ratio.
      const extent=Math.min(focal*2*Math.tan(bird.size/2)/p.depth,Math.min(w,h)*.65);
      const ratio=el.naturalWidth/el.naturalHeight;
      const width=extent*Math.min(1,ratio),height=width/ratio;
      const c=Math.abs(Math.cos(roll)),sn=Math.abs(Math.sin(roll));
      const halfX=(width*c+height*sn)/2,halfY=(width*sn+height*c)/2;
      if(p.x+halfX<0||p.x-halfX>w||p.y+halfY<0||p.y-halfY>h){hideBird(bird);continue}
      if(bird.visibleSince===null)bird.visibleSince=time;
      const progress=fadeDuration?M.clamp((time-bird.visibleSince)/fadeDuration,0,1):1;
      // A quick eased fade when entering the view, then stay completely still.
      const opacity=1-(1-progress)*(1-progress);
      el.style.left=p.x+"px";
      el.style.top=p.y+"px";
      el.style.width=width+"px";
      el.style.transform="translate(-50%,-50%) rotate("+roll+"rad)";
      el.style.opacity=String(opacity);
      el.style.visibility="visible";
    }
    frame=requestAnimationFrame(draw);
  }
  async function enable(){
    if(button.disabled||active)return;
    const id=++attempt;
    sample=null;mode="pending";pose=null;lastScreen=null;
    button.disabled=true;status("Abriendo la cámara…");
    // Invoke motion permission before any await, while user activation is fresh.
    const motion=requestOrientation();
    // Use immersive fullscreen where the browser supports it. iPhone Safari uses the full viewport.
    if(typeof document.documentElement.requestFullscreen==="function" && typeof window.DeviceOrientationEvent?.requestPermission!=="function"){
      try{document.documentElement.requestFullscreen().catch(()=>{});}catch{}
    }
    try{
      const motionGranted=await motion;
      if(id!==attempt)return;
      if(motionGranted)window.addEventListener("deviceorientation",onOrientation,true);
      if(!navigator.mediaDevices?.getUserMedia)throw new Error("unsupported");
      const local=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}
      });
      if(id!==attempt){local.getTracks().forEach(t=>t.stop());return}
      stream=local;video.srcObject=local;
      start.hidden=true;viewer.hidden=false;
      await video.play();
      if(id!==attempt)return;
      const hasSensors=motionGranted&&await waitForSample(2300,id);
      if(id!==attempt)return;
      mode=hasSensors?"sensor":"drag";
      if(!hasSensors)window.removeEventListener("deviceorientation",onOrientation,true);
      dragYaw=0;dragPitch=0;drag=null;
      pose=hasSensors?sensorPose():M.fromDrag(0,0);
      placeBirds();
      start.hidden=true;viewer.hidden=false;
      document.documentElement.style.background="#111";
      hint.hidden=hasSensors;active=true;lastFrame=0;geometryKey="";
      stream.getVideoTracks().forEach(t=>t.addEventListener("ended",()=>{
        if(active)reset("Se cerró la cámara. Tocá Mirar para volver.");
      }));
      frame=requestAnimationFrame(draw);
    }catch(e){
      if(id!==attempt)return;
      const msg=e.name==="NotAllowedError"||e.name==="PermissionDeniedError"
        ?"Necesitamos permiso de cámara. Habilitalo y volvé a tocar Mirar."
        :e.name==="NotFoundError"?"No encontramos una cámara."
        :"No pudimos abrir la cámara. Probá desde Safari o Chrome.";
      reset(msg);
    }
  }
  function reset(text=""){
    attempt++;
    active=false;cancelAnimationFrame(frame);
    window.removeEventListener("deviceorientation",onOrientation,true);
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
    video.srcObject=null;
    sprites.forEach(el=>{el.style.visibility="hidden";el.style.opacity="0"});
    birds=[];
    viewer.hidden=true;start.hidden=false;
    document.documentElement.style.background="";
    button.disabled=false;status(text);
    if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
  }
  button.addEventListener("click",enable);
  viewer.addEventListener("pointerdown",e=>{
    if(!active||mode!=="drag"||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    viewer.setPointerCapture?.(e.pointerId);
  });
  viewer.addEventListener("pointermove",e=>{
    if(!drag||e.pointerId!==drag.id||mode!=="drag")return;
    const scale=1/Math.max(focal,100);
    dragYaw-=(e.clientX-drag.x)*scale;
    dragPitch=M.clamp(dragPitch+(e.clientY-drag.y)*scale,-M.rad(80),M.rad(80));
    drag.x=e.clientX;drag.y=e.clientY;hint.hidden=true;
  });
  for(const ev of ["pointerup","pointercancel","lostpointercapture"]){
    viewer.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null});
  }
  // Stop local camera capture when leaving this page. No recording or uploads.
  window.addEventListener("pagehide",()=>reset());
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&active)reset();
  });
})();
