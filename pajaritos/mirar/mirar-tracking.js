(()=>{
  "use strict";
  const M=window.PajaritosOrientation;
  const $=id=>document.getElementById(id);
  const start=$("inicio"), button=$("mirar"), message=$("mensaje");
  const viewer=$("visor"), video=$("camara"), hint=$("arrastrar");
  const sprites=[...document.querySelectorAll(".pajarito")];
  let stream=null, attempt=0, active=false, frame=0, pose=null;
  const samples=new Map(), sensors=[], pointers=new Map();
  let sensorSource=null, waitingSince=0, fallbackReady=false, manualCenter=null;
  let mode="pending", lastScreen=null, birds=[], lastFrame=0;
  let dragYaw=0,dragPitch=0;
  let w=0,h=0,focal=1,geometryKey="";
  const rand=(min,max)=>min+Math.random()*(max-min);
  const fadeDuration=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?0:180;
  const screenAngle=()=>Number(screen.orientation?.angle??window.orientation??0)||0;
  function status(text){message.textContent=text;message.hidden=!text}
  function showHint(text){
    hint.textContent=text;hint.hidden=!text;
  }
  function record(source,q){
    if(!q||q.length!==4||!Array.from(q).every(Number.isFinite)||Math.hypot(...q)<.5)return;
    const raw=M.fromQuaternion(Array.from(q),0);
    const item=samples.get(source)||{first:raw,moved:false};
    // Require an actual change before calling this a tracked camera.
    if(M.angularDistance(item.first,raw)>M.rad(1.2))item.moved=true;
    item.raw=raw;samples.set(source,item);
  }
  function onOrientation(e){
    if(![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
    record(e.type==="deviceorientationabsolute"?"absolute-event":"event",
      M.fromDevice(e.alpha,e.beta,e.gamma,0));
  }
  function requestOrientation(){
    // Invoke iOS permission synchronously inside the Mirar tap.
    try{
      const api=window.DeviceOrientationEvent;
      return typeof api?.requestPermission==="function"
        ?api.requestPermission().then(value=>value==="granted",()=>false)
        :Promise.resolve(true);
    }catch{return Promise.resolve(false)}
  }
  function startGenericSensors(){
    // Android Chrome can supply a fused quaternion even when legacy events
    // are absent. A relative frame needs no compass and is stable per session.
    for(const [source,api] of [["relative",window.RelativeOrientationSensor],["absolute",window.AbsoluteOrientationSensor]]){
      if(typeof api!=="function")continue;
      try{
        const sensor=new api({frequency:30,referenceFrame:"device"});
        sensors.push(sensor);
        sensor.addEventListener("reading",()=>record(source,sensor.quaternion));
        sensor.addEventListener("error",()=>{try{sensor.stop()}catch{}});
        sensor.start();
      }catch{}
    }
  }
  function selectSource(){
    return ["relative","absolute","event","absolute-event"].find(key=>samples.get(key)?.moved)||null;
  }
  function sensorPose(){
    const latest=samples.get(sensorSource);
    return latest?M.fromQuaternion(latest.raw,screenAngle()):null;
  }
  function beginTracking(source){
    sensorSource=source;mode="sensor";
    pose=sensorPose();lastScreen=screenAngle();
    placeBirds();showHint("");
  }
  function beginManual(){
    mode="manual";dragYaw=0;dragPitch=0;
    pose=M.fromDrag(dragYaw,dragPitch);placeBirds();
    showHint("Sin sensores: recorré la esfera con dos dedos.");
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
        size:M.rad(rand(12,20)),visibleSince:null,dismissed:false,el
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
    geometry();
    if(mode==="waiting"){
      const selected=selectSource();
      if(selected)beginTracking(selected);
      else{
        if(!fallbackReady&&time-waitingSince>3000){
          fallbackReady=true;
          showHint("No llega el movimiento. Habilitá los sensores de movimiento de Chrome o recorré con dos dedos.");
        }
        frame=requestAnimationFrame(draw);return;
      }
    }
    if(mode==="sensor"){
      const angle=screenAngle(),target=sensorPose();
      if(target){
        pose=lastScreen!==angle?target:M.slerp(pose,target,1-Math.exp(-delta/52));
        lastScreen=angle;
      }
    }else if(mode==="manual")pose=M.fromDrag(dragYaw,dragPitch);
    for(const bird of birds){
      if(bird.dismissed)continue;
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
    samples.clear();sensorSource=null;mode="pending";pose=null;lastScreen=null;
    fallbackReady=false;pointers.clear();manualCenter=null;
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
      if(motionGranted){
        window.addEventListener("deviceorientation",onOrientation,true);
        window.addEventListener("deviceorientationabsolute",onOrientation,true);
        startGenericSensors();
      }
      if(!navigator.mediaDevices?.getUserMedia)throw new Error("unsupported");
      const local=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}
      });
      if(id!==attempt){local.getTracks().forEach(t=>t.stop());return}
      stream=local;video.srcObject=local;
      start.hidden=true;viewer.hidden=false;
      await video.play();
      if(id!==attempt)return;
      mode="waiting";waitingSince=performance.now();fallbackReady=false;
      dragYaw=0;dragPitch=0;manualCenter=null;
      document.documentElement.style.background="#111";
      showHint("Mové un poquito el celular.");
      active=true;lastFrame=0;geometryKey="";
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
    window.removeEventListener("deviceorientationabsolute",onOrientation,true);
    for(const sensor of sensors){try{sensor.stop()}catch{}}
    sensors.length=0;samples.clear();pointers.clear();manualCenter=null;showHint("");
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
  function dismissBird(el){
    const bird=birds.find(b=>b.el===el&&!b.dismissed);
    if(!bird||bird.visibleSince===null)return;
    bird.dismissed=true;hideBird(bird);
  }
  function touchCenter(){
    const touch=[...pointers.values()].filter(p=>p.type==="touch");
    if(touch.length!==2)return null;
    return {x:(touch[0].x+touch[1].x)/2,y:(touch[0].y+touch[1].y)/2};
  }
  viewer.addEventListener("pointerdown",e=>{
    if(!active)return;
    const target=sprites.includes(e.target)?e.target:null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,type:e.pointerType,target,tap:true});
    if(pointers.size>1)for(const p of pointers.values())p.tap=false;
    manualCenter=touchCenter();
    try{viewer.setPointerCapture?.(e.pointerId)}catch{}
  });
  viewer.addEventListener("pointermove",e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    p.x=e.clientX;p.y=e.clientY;
    if(Math.hypot(p.x-p.startX,p.y-p.startY)>10)p.tap=false;
    // A touch can NEVER rotate the view during actual sensor tracking.
    // Only two-finger movement, deliberately used with no working sensors,
    // can activate the explicit manual fallback.
    const center=touchCenter();
    if(!center){manualCenter=null;return}
    if(manualCenter&&(mode==="manual"||(mode==="waiting"&&fallbackReady))){
      const dx=center.x-manualCenter.x,dy=center.y-manualCenter.y;
      if(mode==="waiting"&&Math.hypot(dx,dy)>1)beginManual();
      if(mode==="manual"){
        const scale=1/Math.max(focal,100);
        dragYaw-=dx*scale;
        dragPitch=M.clamp(dragPitch+dy*scale,-M.rad(84),M.rad(84));
      }
    }
    manualCenter=center;
  });
  viewer.addEventListener("pointerup",e=>{
    const p=pointers.get(e.pointerId);
    if(p&&p.tap&&p.target&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<=10)dismissBird(p.target);
    pointers.delete(e.pointerId);manualCenter=touchCenter();
  });
  for(const ev of ["pointercancel","lostpointercapture"]){
    viewer.addEventListener(ev,e=>{pointers.delete(e.pointerId);manualCenter=touchCenter()});
  }
  // Stop local camera capture when leaving this page. No recording or uploads.
  window.addEventListener("pagehide",()=>reset());
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&active)reset();
  });
})();
