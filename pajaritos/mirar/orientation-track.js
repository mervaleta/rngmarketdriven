/* Earth coordinates: X east, Y north, Z up.
   Device coordinates: X right, Y top, Z toward viewer.
   Camera is the local -Z direction. W3C orientation uses intrinsic Z-X'-Y''. */
(function(root){
  "use strict";
  const PI=Math.PI, rad=deg=>deg*PI/180;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mul=(a,b)=>[
    a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
    a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
    a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]
  ];
  const conj=q=>[-q[0],-q[1],-q[2],q[3]];
  const normalized=q=>{const n=Math.hypot(...q);return q.map(x=>x/n)};
  const axis=(i,r)=>{const q=[0,0,0,Math.cos(r/2)];q[i]=Math.sin(r/2);return q};
  const rotate=(q,v)=>mul(mul(q,[...v,0]),conj(q)).slice(0,3);
  const fromDevice=(alpha,beta,gamma,screenAngle=0)=>normalized(
    mul(mul(mul(axis(2,rad(alpha)),axis(0,rad(beta))),axis(1,rad(gamma))),axis(2,rad(-screenAngle)))
  );
  const fromQuaternion=(q,screenAngle=0)=>normalized(mul(normalized(q),axis(2,rad(-screenAngle))));
  const angularDistance=(a,b)=>2*Math.acos(clamp(Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0)),-1,1));
  const fromDrag=(yaw,pitch)=>mul(axis(2,-yaw),axis(0,PI/2+pitch));
  function slerp(a,b,t){
    let dot=a.reduce((s,v,i)=>s+v*b[i],0);
    if(dot<0){b=b.map(v=>-v);dot=-dot}
    dot=clamp(dot,-1,1);
    if(dot>.9995)return normalized(a.map((v,i)=>v+(b[i]-v)*t));
    const theta=Math.acos(dot);
    return a.map((v,i)=>(v*Math.sin((1-t)*theta)+b[i]*Math.sin(t*theta))/Math.sin(theta));
  }
  function heading(q){
    const f=rotate(q,[0,0,-1]);
    if(Math.hypot(f[0],f[1])>.15)return Math.atan2(f[0],f[1]);
    const r=rotate(q,[1,0,0]);return Math.atan2(-r[1],r[0]);
  }
  const direction=(yaw,elev)=>[Math.sin(yaw)*Math.cos(elev),Math.cos(yaw)*Math.cos(elev),Math.sin(elev)];
  function project(q,world,focal,w,h){
    const [x,y,z]=rotate(conj(q),world);
    if(z>=-.03)return null;
    return {x:w/2+focal*x/-z,y:h/2-focal*y/-z,depth:-z};
  }
  const api={rad,clamp,fromDevice,fromQuaternion,angularDistance,fromDrag,slerp,rotate,conj,heading,direction,project};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.PajaritosOrientation=api;
})(typeof window==="undefined"?globalThis:window);
