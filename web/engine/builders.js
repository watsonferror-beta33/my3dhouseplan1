export function buildHouse(THREE, scene, groups) {
scene.background=new THREE.Color(0xDCE5EA);
scene.fog=new THREE.Fog(0xDCE5EA,140,420);
scene.add(new THREE.HemisphereLight(0xFFF4E6,0x8A7560,1.5));
scene.add(new THREE.AmbientLight(0xFFFFFF,0.55));
const sun=new THREE.DirectionalLight(0xFFF1DD,1.7);sun.position.set(70,90,60);scene.add(sun);

const G=groups || [new THREE.Group(),new THREE.Group(),new THREE.Group()],SITE=new THREE.Group();
let FM=false;const FG=[new THREE.Group(),new THREE.Group(),new THREE.Group()];G.forEach((g,i)=>g.add(FG[i]));const fp=p=>FM&&G.includes(p)?FG[G.indexOf(p)]:p;
G.forEach(g=>scene.add(g));scene.add(SITE);
const coll=[],surf=[];

/* ---------- materials & textures ---------- */
const C={wall:0xEFE7DA,terra:0xA8705A,ceil:0xF5EFE4,slat:0xD8C3A5,rust:0x8E4A2E,walnut:0x6B4A33,trim:0xF7F5F0,cream:0xF3ECE0,fabric:0xD6C7B0,stone:0xB9AFA2,quartz:0xECE7DF,steel:0xBFC3C6,black:0x262321,green:0x6E8B5A,pot:0xB0674C};
const mc={};
const M=(c,o={})=>{const k=c+JSON.stringify(o);return mc[k]||(mc[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},o)));};
const MW=M(C.wall);
const glassM=new THREE.MeshLambertMaterial({color:0xCFE3EE,transparent:true,opacity:.28,depthWrite:false});
const glowM=c=>new THREE.MeshBasicMaterial({color:c});
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;}
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const oakT=tex(512,512,(g,w,h)=>{const pw=32;for(let x=0;x<w;x+=pw){let y=-rnd()*h;while(y<h){const L=140+rnd()*220,l=56+rnd()*8;g.fillStyle=`hsl(${31+rnd()*5},${26+rnd()*8}%,${l+4}%)`;g.fillRect(x,y,pw,L);g.strokeStyle='rgba(90,60,30,.10)';for(let i=0;i<5;i++){g.beginPath();const gx=x+3+rnd()*(pw-6);g.moveTo(gx,y);g.bezierCurveTo(gx+rnd()*6-3,y+L/3,gx+rnd()*6-3,y+L*2/3,gx,y+L);g.stroke();}g.fillStyle='rgba(70,45,25,.35)';g.fillRect(x,y,pw,1.5);y+=L;}g.fillStyle='rgba(70,45,25,.3)';g.fillRect(x,0,1.5,h);}});
const tileT=tex(256,256,(g,w,h)=>{g.fillStyle='#DCD6CC';g.fillRect(0,0,w,h);for(let i=0;i<2;i++)for(let j=0;j<2;j++){g.fillStyle=`hsl(36,${10+rnd()*4}%,${82+rnd()*3}%)`;g.fillRect(i*128+2,j*128+2,124,124);}});
const paverT=tex(256,256,(g,w,h)=>{g.fillStyle='#9C6A55';g.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`hsl(${16+rnd()*6},${38+rnd()*8}%,${52+rnd()*6}%)`;g.fillRect(i*64+2,j*64+2,60,60);}});
const roofT=tex(256,256,(g,w,h)=>{g.fillStyle='#BDB5AA';g.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`hsl(30,${8+rnd()*4}%,${76+rnd()*5}%)`;g.fillRect(i*64+1,j*64+1,62,62);}});
const rugT=tex(512,512,(g,w,h)=>{g.fillStyle='#EDE4D6';g.fillRect(0,0,w,h);const cols=['#3a302a','#8a6a50','#c9b49a','#5b4a3e','#f6efe4'];for(let k=0;k<70;k++){g.strokeStyle=cols[k%5];g.lineWidth=2+rnd()*9;g.beginPath();const y0=rnd()*h*1.2-h*.1,a=12+rnd()*30,f=.008+rnd()*.01,p=rnd()*6;for(let x=0;x<=w;x+=8){const y=y0+Math.sin(x*f+p)*a+Math.sin(x*f*2.3)*a*.3;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}});
const rug2T=tex(256,256,(g,w,h)=>{g.fillStyle='#E4D7C3';g.fillRect(0,0,w,h);g.strokeStyle='#B48A6E';g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);g.lineWidth=2;g.strokeRect(26,26,w-52,h-52);});
const paintFor={};

/* ---------- geometry helpers ---------- */
function box(p,x0,y0,z0,x1,y1,z1,m){p=fp(p);const g=new THREE.BoxGeometry(Math.abs(x1-x0),Math.abs(y1-y0),Math.abs(z1-z0));const o=new THREE.Mesh(g,m);o.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);p.add(o);return o;}
function cyl(p,x,y,z,r,h,m,r2=r,s=20){p=fp(p);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r2,h,s),m);o.position.set(x,y,z);p.add(o);return o;}
function sph(p,x,y,z,r,m){p=fp(p);const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,z);p.add(o);return o;}
function rod(p,a,b,r,m){p=fp(p);const d=new THREE.Vector3().subVectors(b,a),L=d.length();const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,L,8),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);}
function solid(x0,z0,x1,z1,y0,y1){coll.push({x0,z0,x1,z1,y0,y1,fur:FM});}
function plane(p,x0,z0,x1,z1,y,t,rep){p=fp(p);const w=x1-x0,d=z1-z0,g=new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);if(t&&rep){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/rep,uv.getY(i)*d/rep);}const o=new THREE.Mesh(g,t?new THREE.MeshLambertMaterial({map:t}):M(0xffffff));o.position.set((x0+x1)/2,y,(z0+z1)/2);p.add(o);return o;}
/* wall: openings [a,b,sill,head] along long axis; sill 0 = door */
function wall(p,x0,z0,x1,z1,b,H,ops=[],m=MW){
  const ax=(x1-x0)>=(z1-z0),s1=ax?x1:z1;let cur=ax?x0:z0;
  const seg=(a,c,y0,y1,mm=m)=>{if(c-a<.01||y1-y0<.01)return;const r=ax?[a,z0,c,z1]:[x0,a,x1,c];box(p,r[0],y0,r[1],r[2],y1,r[3],mm);solid(r[0],r[1],r[2],r[3],y0,y1);};
  ops.sort((u,v)=>u[0]-v[0]);
  for(const [a,c,s,h] of ops){seg(cur,a,b,b+H);if(s>0)seg(a,c,b,b+s);seg(a,c,b+h,b+H);
    if(s>0){const mid=ax?(z0+z1)/2:(x0+x1)/2;
      if(ax){box(p,a,b+s,mid-.03,c,b+h,mid+.03,glassM);box(p,a,b+s,z0-.12,c,b+s+.12,z1+.12,M(C.trim));box(p,(a+c)/2-.06,b+s,mid-.08,(a+c)/2+.06,b+h,mid+.08,M(C.trim));}
      else{box(p,mid-.03,b+s,a,mid+.03,b+h,c,glassM);box(p,x0-.12,b+s,a,x1+.12,b+s+.12,c,M(C.trim));box(p,mid-.08,b+s,(a+c)/2-.06,mid+.08,b+h,(a+c)/2+.06,M(C.trim));}
      solid(ax?a:x0,ax?z0:a,ax?c:x1,ax?z1:c,b,b+h);}
    else{/* white door frame */const t=.18;if(ax){box(p,a,b,z0-.04,a+t,b+h,z1+.04,M(C.trim));box(p,c-t,b,z0-.04,c,b+h,z1+.04,M(C.trim));box(p,a,b+h-t,z0-.04,c,b+h,z1+.04,M(C.trim));}else{box(p,x0-.04,b,a,x1+.04,b+h,a+t,M(C.trim));box(p,x0-.04,b,c-t,x1+.04,b+h,c,M(C.trim));box(p,x0-.04,b+h-t,a,x1+.04,b+h,c,M(C.trim));}}
    cur=c;}
  seg(cur,s1,b,b+H);
}
function paint(p,x0,z0,x1,z1,y0,y1,c=C.terra){box(p,x0,y0,z0,x1,y1,z1,M(c));}
/* vertical slats on a wall face. ax 'x' = wall runs along x at z=w, dir = side the room is on */
function slats(p,ax,w,dir,a,b,y0,y1){const mB=M(0xCDB696),mS=M(C.slat);
  if(ax==='x'){box(p,a,y0,w,b,y1,w+dir*.06,mB);for(let s=a+.08;s<b-.15;s+=.34)box(p,s,y0,w+dir*.06,s+.2,y1,w+dir*.2,mS);}
  else{box(p,w,y0,a,w+dir*.06,y1,b,mB);for(let s=a+.08;s<b-.15;s+=.34)box(p,w+dir*.06,y0,s,w+dir*.2,y1,s+.2,mS);}}
function grp(p,x,y,z,rot){p=fp(p);const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;p.add(g);return g;}
/* world rect of a rotated local box footprint (rot multiple of 90deg) */
function rectOf(cx,cz,rot,w,d){const q=Math.round(rot/(Math.PI/2))&1;return q?[cx-d/2,cz-w/2,cx+d/2,cz+w/2]:[cx-w/2,cz-d/2,cx+w/2,cz+d/2];}
function slab(p,x0,z0,x1,z1,top,topT,rep){const mats=[MW,MW,M(0xA9A39A),M(C.ceil),MW,MW];const o=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.5,z1-z0),mats);o.position.set((x0+x1)/2,top-.25,(z0+z1)/2);p.add(o);surf.push({x0,z0,x1,z1,top});if(topT)plane(p,x0,z0,x1,z1,top+.03,topT,rep);}

/* ---------- furniture ---------- */
function bed(p,hx,hz,rot,W,L,b){const g=grp(p,hx,b,hz,rot),rust=M(C.rust);
  box(g,-W/2,.25,.35,W/2,1.15,L,rust);box(g,-W/2-.25,.25,0,W/2+.25,3.4,.5,rust);
  const cap=cyl(g,0,3.4,.25,.25,W+.5,rust);cap.rotation.z=Math.PI/2;
  box(g,-W/2+.15,1.15,.55,W/2-.15,1.85,L-.12,M(0xF4EFE7));
  box(g,-W/2+.05,1.3,L*.36,W/2-.05,1.97,L-.06,M(0xD8C8AE));
  box(g,-W/2+.03,1.4,L*.6,W/2-.03,2.02,L*.78,M(0xA4573A));
  box(g,-W/2+.35,1.85,.65,-.12,2.45,1.55,M(0xFBF8F2));box(g,.12,1.85,.65,W/2-.35,2.45,1.55,M(0xFBF8F2));
  box(g,-W/2+.7,1.85,1.4,-.4,2.3,1.9,M(0xE8DCCB));box(g,.4,1.85,1.4,W/2-.7,2.3,1.9,M(0xE8DCCB));
  const r=rectOf(hx+Math.sin(rot)*L/2,hz+Math.cos(rot)*L/2,rot,W+.5,L);solid(r[0],r[1],r[2],r[3],b,b+2);}
function nightstand(p,x,z,b){box(p,x-.8,b,z-.7,x+.8,b+2,z+.7,M(0xE9DFD0));for(let i=0;i<5;i++)box(p,x-.78+i*.36,b+.2,z-.72,x-.62+i*.36,b+1.9,z+.72,M(0xDCCFBC));cyl(p,x,b+2.25,z,.22,.5,M(0xB89A78),.28);cyl(p,x,b+2.85,z,.4,.65,glowM(0xFFF2DC),.5);}
function sofa(p,cx,cz,rot,len,D,b,col=C.fabric){const g=grp(p,cx,b,cz,rot),f=M(col),wl=M(C.walnut);
  box(g,-len/2,.25,-D/2,len/2,1.3,D/2,f);box(g,-len/2,1.3,-D/2,len/2,2.8,-D/2+.7,f);
  box(g,-len/2,.25,-D/2,-len/2+.55,2.0,D/2,f);box(g,len/2-.55,.25,-D/2,len/2,2.0,D/2,f);
  const n=Math.max(2,Math.round((len-1.1)/2.2));const cw=(len-1.1)/n;for(let i=0;i<n;i++){box(g,-len/2+.55+i*cw+.04,1.3,-D/2+.7,-len/2+.55+(i+1)*cw-.04,1.6,D/2-.05,M(0xE2D5C1));box(g,-len/2+.55+i*cw+.1,1.6,-D/2+.7,-len/2+.55+(i+1)*cw-.1,2.6,-D/2+1.1,M(0xE2D5C1));}
  for(const sx of[-1,1])for(const sz of[-1,1])box(g,sx*(len/2-.3)-.08,0,sz*(D/2-.3)-.08,sx*(len/2-.3)+.08,.25,sz*(D/2-.3)+.08,wl);
  const r=rectOf(cx,cz,rot,len,D);solid(r[0],r[1],r[2],r[3],b,b+1.6);}
function chair(p,cx,cz,rot,b){const g=grp(p,cx,b,cz,rot),wl=M(C.walnut);
  box(g,-.75,1.4,-.75,.75,1.55,.75,wl);box(g,-.7,1.55,-.7,.7,1.7,.7,M(0xE7DCCB));box(g,-.75,1.55,-.8,.75,3.0,-.65,wl);
  for(const sx of[-1,1])for(const sz of[-1,1])box(g,sx*.62-.06,0,sz*.62-.06,sx*.62+.06,1.4,sz*.62+.06,wl);}
function wc(p,cx,cz,rot,b){const g=grp(p,cx,b,cz,rot),w=M(0xFAFAF8);box(g,-.75,1.2,-1.0,.75,2.8,-.6,w);cyl(g,0,.7,.1,.6,1.4,w,.42);box(g,-.4,0,-.6,.4,1.2,0,w);cyl(g,0,1.42,.1,.62,.06,M(0xEDEDEA));}
function vanity(p,x0,z0,x1,z1,b){box(p,x0,b+.4,z0,x1,b+2.6,z1,M(C.walnut));box(p,x0-.05,b+2.6,z0-.05,x1+.05,b+2.75,z1+.05,M(C.quartz));cyl(p,(x0+x1)/2,b+2.95,(z0+z1)/2,.6,.4,M(0xFFFFFF),.45);solid(x0,z0,x1,z1,b,b+2.8);}
function mirror(p,x0,z0,x1,z1,y0,y1){box(p,x0,y0,z0,x1,y1,z1,M(0xB9C9D1));}
function counter(p,x0,z0,x1,z1,b,h=2.85){box(p,x0,b,z0,x1,b+.3,z1,M(0x3C2E24));box(p,x0,b+.3,z0,x1,b+h-.12,z1,M(C.walnut));box(p,x0-.05,b+h-.12,z0-.05,x1+.05,b+h,z1+.05,M(C.quartz));solid(x0,z0,x1,z1,b,b+h);}
function wardrobe(p,x0,z0,x1,z1,b,h=8,c=0xE6DBCB){box(p,x0,b,z0,x1,b+h,z1,M(c));const ax=(x1-x0)>(z1-z0),n=Math.max(2,Math.round((ax?x1-x0:z1-z0)/2));for(let i=1;i<n;i++){const t=(ax?x0:z0)+i*(ax?x1-x0:z1-z0)/n;ax?box(p,t-.02,b+.1,z0-.02,t+.02,b+h-.1,z1+.02,M(0xB8A890)):box(p,x0-.02,b+.1,t-.02,x1+.02,b+h-.1,t+.02,M(0xB8A890));}solid(x0,z0,x1,z1,b,b+h);}
function plant(p,x,z,b,s=1){cyl(p,x,b+.8*s,z,.55*s,1.6*s,M(C.pot),.4*s);sph(p,x,b+2.3*s,z,.9*s,M(C.green));sph(p,x+.4*s,b+2.9*s,z-.2*s,.6*s,M(0x7E9A66));sph(p,x-.35*s,b+2.8*s,z+.3*s,.55*s,M(0x5F7C4E));}
function pendant(p,x,z,y){rod(p,new THREE.Vector3(x,y,z),new THREE.Vector3(x,y-1.3,z),.02,M(0x888888));const m=glowM(0xFFF6E8);[[0,0,0,.5],[.4,.1,.2,.38],[-.35,.05,.25,.36],[.1,-.1,-.4,.38],[-.2,.25,-.25,.32],[.3,.3,-.15,.3]].forEach(([a,b2,c,r])=>sph(p,x+a,y-1.8+b2,z+c,r,m));}
function car(p,x0,z0,x1,z1,col){const w=x1-x0,cx=(x0+x1)/2;box(p,x0+.2,.7,z0+.3,x1-.2,2.5,z1-.3,M(col));box(p,x0+.6,2.5,z0+3.6,x1-.6,4.0,z1-4.2,M(0x3E4A52));for(const zz of[z0+2.8,z1-2.8])for(const xx of[x0+.35,x1-.35]){const t=cyl(p,xx,1.05,zz,1.05,.6,M(0x1d1d1d));t.rotation.z=Math.PI/2;}solid(x0,z0,x1,z1,0,4);}

/* ---------- stairs (dog-leg, 9 + 9 risers per floor) ---------- */
const RISE=10/18,XS=16.4,XE=23.75,T=(XE-XS)/8;
function stairs(p,b,isGround){const wh=M(0xF8F6F2),wd=M(0x8E5B35),str=M(0xF2EFEA),rail=M(C.walnut),post=M(0x4a3a2e),lamp=glowM(0xFFE6BC);
  /* flight A: white risers, walnut treads */
  for(let i=1;i<=8;i++){const x0=XE-i*T,x1=XE-(i-1)*T,top=b+i*RISE;box(p,x0,isGround?b:top-1.5,20.1,x1,top-.13,23.5,wh);box(p,x0,top-.13,20.1,x1+.1,top,23.5,wd);surf.push({x0,z0:20.1,x1,z1:23.5,top});
    box(p,(x0+x1)/2-.18,top+.55,23.42,(x0+x1)/2+.18,top+.73,23.47,lamp);}
  /* landing */
  box(p,12.75,isGround?b:b+5-.9,16.75,XS,b+5-.13,23.5,wh);box(p,12.75,b+5-.13,16.75,XS+.1,b+5,23.5,wd);surf.push({x0:12.75,z0:16.75,x1:XS,z1:23.5,top:b+5});
  /* flight B: open risers, walnut treads on white stringers */
  for(let i=1;i<=8;i++){const x0=XS+(i-1)*T,x1=XS+i*T,top=b+5+i*RISE;box(p,x0-.06,top-.15,17.0,x1+.02,top,19.95,wd);surf.push({x0,z0:16.75,x1,z1:20.1,top});solid(x0,16.75,x1,20.1,top-.15,top);
    box(p,(x0+x1)/2-.18,top+.55,16.77,(x0+x1)/2+.18,top+.73,16.83,lamp);}
  const sl=Math.atan2(5,XE-XS),sL=Math.hypot(XE-XS,5)+.6;for(const z of[16.8,19.95]){const o=box(p,-sL/2,-.45,z,sL/2,.45,z+.2,str);o.position.set((XS+XE)/2,b+7.5-.5,z+.1);o.rotation.z=sl;}
  /* handrails on the walls */
  rod(p,new THREE.Vector3(XE+.3,b+3,23.38),new THREE.Vector3(XS,b+8,23.38),.08,rail);rod(p,new THREE.Vector3(XE+.3,b,23.38),new THREE.Vector3(XE+.3,b+3,23.38),.08,rail);
  rod(p,new THREE.Vector3(12.88,b+8,23.38),new THREE.Vector3(12.88,b+8,16.88),.08,rail);rod(p,new THREE.Vector3(XS,b+8,16.88),new THREE.Vector3(XE,b+13,16.88),.08,rail);
  paint(p,12.75,23.46,XE,23.5,b,b+10,0xF6F3EE);paint(p,12.75,16.75,XE,16.79,b,b+10,0xF6F3EE);
  if(isGround){/* stepped display platform under the upper flight */
    for(let k=1;k<=4;k++){const x0=XE-2*k*T,x1=XE-2*(k-1)*T,top=b+2*k*RISE;box(p,x0,b,16.75,x1,top-.13,20.1,wh);box(p,x0,top-.13,16.75,x1+.1,top,20.2,wd);surf.push({x0,z0:16.75,x1,z1:20.1,top});}
    const t1=b+2*RISE,t2=b+4*RISE,t3=b+6*RISE,cr=M(0xF1EBE0);
    cyl(p,23.2,t1+.55,17.6,.3,1.1,cr,.22);sph(p,22.6,t1+.4,18.5,.42,cr);cyl(p,23.1,t1+.8,19.4,.25,1.6,cr,.2);
    for(const z of[17.7,19.2]){cyl(p,21.0,t2+.7,z,.38,1.4,M(0xC9A55C),.38);cyl(p,21.0,t2+.6,z,.3,1.0,lamp,.3);}
    cyl(p,19.2,t3+.3,18.4,.9,.5,M(0x8A5A36),.5);cyl(p,17.3,b+8*RISE+.15,18.4,.8,.25,M(0x2b2522),.6);}
  else{solid(XS,20.0,XE,20.2,b,b+11);
    for(let i=0;i<=8;i++){const x=XE-i*T-T/2*(i?1:0);const y=b+i*RISE;box(p,x-.04,y,20.07,x+.04,y+3,20.13,post);}
    rod(p,new THREE.Vector3(XE,b+3,20.1),new THREE.Vector3(XS,b+8,20.1),.07,rail);}}
function louvres(p,x,z0,z1,y0,y1){const m=M(0x3a2c22);box(p,x-.08,y0,z0,x+.02,y1,z0+.12,m);box(p,x-.08,y0,z1-.12,x+.02,y1,z1,m);for(let y=y0+.15;y<y1-.1;y+=.32)box(p,x-.1,y,z0,x+.04,y+.13,z1,m);}

/* ================= SITE ================= */
const L0=1.5,L1=11.5,L2=21.5,H=10;
{const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(42,0);sh.lineTo(42,40);sh.lineTo(8.58,40);sh.lineTo(0,0);
 const g=new THREE.ShapeGeometry(sh);g.rotateX(Math.PI/2);const o=new THREE.Mesh(g,M(0xCBC2B4,{side:THREE.DoubleSide}));o.position.y=.02;SITE.add(o);}
plane(SITE,-200,-200,250,250,-.02,null).material=M(0xA3B486);
box(SITE,-200,-.01,-16,250,.03,-2,M(0x55575a));box(SITE,-200,-.01,-2,250,.2,0,M(0xBDB8B0));
box(SITE,2,0,0,17.5,.06,16.5,M(0xA9A399));
box(SITE,23,0,-.4,42.4,4,0,M(C.wall));box(SITE,0,0,-.4,1.5,4,0,M(C.wall));solid(23,-.4,42.4,0,0,4);
box(SITE,42,0,0,42.4,4,40.4,M(C.wall));solid(42,0,42.4,40.4,0,4);
box(SITE,8.58,0,40,42.4,4,40.4,M(C.wall));solid(8.58,40,42.4,40.4,0,4);
{const L=Math.hypot(8.58,40),o=box(SITE,-.2,0,0,.2,4,L,M(C.wall));o.position.set(4.29,2,20);o.rotation.y=Math.atan2(8.58,40);for(let i=0;i<10;i++){const z=i*4+2,x=8.58*z/40;solid(x-.6,z-2,x+.1,z+2,0,4);}}
car(SITE,3,3,8.6,17,0xE9E9E6);car(SITE,10,3,15.6,17,0x8E969C);
plant(SITE,40.6,1.4,0,1.2);plant(SITE,1.2,1.4,0,1);

/* ================= GROUND FLOOR ================= */
const g0=G[0];
[[10.75,16,39.5,38],[23,2.5,39.5,16],[17.5,10,23,16]].forEach(([a,c,d,e])=>{box(g0,a,0,c,d,L0,e,M(C.stone));surf.push({x0:a,z0:c,x1:d,z1:e,top:L0});plane(g0,a,c,d,e,L0+.03,oakT,8);});
/* entrance landing & steps */
box(g0,17.5,0,4,23,L0,10,M(C.stone));surf.push({x0:17.5,z0:4,x1:23,z1:10,top:L0});plane(g0,17.5,4,23,10,L0+.03,paverT,6);
[[3.25,4,1.125],[2.5,3.25,.75],[1.75,2.5,.375]].forEach(([a,c,t])=>{box(g0,17.5,0,a,23,t,c,M(C.stone));surf.push({x0:17.5,z0:a,x1:23,z1:c,top:t});});
[[38,39,1.0],[39,40,.5]].forEach(([a,c,t])=>{box(g0,31.5,0,a,34.4,t,c,M(C.stone));surf.push({x0:31.5,z0:a,x1:34.4,z1:c,top:t});});
plane(g0,24.25,27.5,28.9,36.25,L0+.06,tileT,4);plane(g0,29.4,34.25,38.75,37.25,L0+.06,tileT,4);
/* walls */
wall(g0,23,2.5,39.5,3.25,L0,H,[[34.4,37.8,3,8]]);
wall(g0,38.75,3.25,39.5,38,L0,H,[[6,10,3,8],[14.7,19.9,3,8],[30.8,33.3,4,7]]);
wall(g0,23,3.25,23.75,10.75,L0,H);
wall(g0,17.5,10,23,10.75,L0,H,[[18.25,21.6,0,7.5]]);
wall(g0,17.5,10.75,18.25,16,L0,H);
wall(g0,11.25,16,23.75,16.75,L0,H);
wall(g0,11.25,16.75,12,23.5,L0,H,[[17.5,22,6.2,9.6]]);louvres(g0,12.05,17.5,22,L0+6.2,L0+9.6);
wall(g0,10.75,23.5,23.75,24.25,L0,H);
wall(g0,10.75,24.25,11.5,37,L0,H,[[26,29.3,3,7.5]]);
wall(g0,11.5,36.25,28.9,37,L0,H,[[16.25,20.25,3,7.5],[25.5,27.4,5.2,7.2]]);
wall(g0,23.75,27,24.25,36.25,L0,H,[[27.5,30,0,7]]);
wall(g0,24.25,27,28.9,27.5,L0,H);
wall(g0,28.9,27,29.4,37.25,L0,H);
wall(g0,29.4,33.75,38.75,34.25,L0,H,[[31.75,35,0,7]]);
wall(g0,28.9,37.25,38.75,38,L0,H,[[31.5,34.4,0,7]]);
box(g0,12,0,4.5,12.75,L1,5.25,MW);solid(12,4.5,12.75,5.25,0,L1);box(g0,17.5,0,4.5,18.25,L1,5.25,MW);solid(17.5,4.5,18.25,5.25,0,L1);
/* paint */
paint(g0,23.75,3.25,34.4,3.29,L0,L1-.5);
paint(g0,18.25,10.75,18.29,16,L0,L1-.5);
/* main door leaf, open */
box(g0,18.32,L0,10.8,18.47,L0+7.4,14.1,M(C.walnut));
/* stairs + wash basin */
stairs(g0,L0,true);

FM=true;
/* living */
box(g0,25.8,L0,3.25,34.5,L0+1.6,4.4,M(C.walnut));for(let x=27;x<34;x+=2.2)box(g0,x,L0+.3,4.41,x+1.9,L0+1.4,4.44,M(0x5a3d2a));solid(25.8,3.25,34.5,4.4,L0,L0+1.6);
box(g0,27.6,L0+3.7,3.3,32.7,L0+6.6,3.45,M(0x111111));
plane(g0,26.8,6,35.6,14.6,L0+.08,rugT,0);
sofa(g0,31.25,12.6,Math.PI,7.6,2.8,L0);
sofa(g0,37.25,7.7,-Math.PI/2,5.8,2.6,L0);
cyl(g0,31.3,L0+1.15,8.6,1.6,.15,M(C.walnut),1.6,32);cyl(g0,31.3,L0+.55,8.6,.25,1.1,M(C.walnut));
rod(g0,new THREE.Vector3(35.9,L0,13.9),new THREE.Vector3(35.9,L0+5,13.9),.05,M(0x2b2b2b));cyl(g0,35.9,L0+5.4,13.9,.55,1,glowM(0xFFF4E2),.7);
plant(g0,24.7,4.4,L0,1);plant(g0,38,15,L0,.9);
/* dining */
box(g0,29.2,L0+2.35,17.2,34,L0+2.55,19.4,M(C.walnut));for(const[x,z]of[[29.6,17.6],[33.6,17.6],[29.6,19],[33.6,19]])box(g0,x-.12,L0,z-.12,x+.12,L0+2.35,z+.12,M(C.walnut));solid(29.2,17.2,34,19.4,L0,L0+2.5);
for(const x of[30,31.6,33.2]){chair(g0,x,16.4,0,L0);chair(g0,x,20.2,Math.PI,L0);}

/* kitchen */
box(g0,29.45,L0,27.1,31.2,L0+6.6,29.8,M(C.steel));box(g0,31.2,L0+3.6,27.3,31.24,L0+5.8,27.45,M(0x888888));solid(29.4,27.1,31.2,29.8,L0,L0+6.6);
counter(g0,29.4,29.8,31.2,33.75,L0);
counter(g0,37,24.7,38.75,33.75,L0);
box(g0,37.2,L0+2.86,26.2,38.5,L0+2.9,28.6,M(0x1a1a1a));box(g0,37.6,L0+5.4,26,38.75,L0+7,28.8,M(0x9a9a9a));
box(g0,37.3,L0+2.6,31.1,38.4,L0+2.87,32.9,M(0x9EA3A6));
box(g0,38.1,L0+5,24.7,38.75,L0+7.8,26,M(C.walnut));box(g0,38.1,L0+5,28.8,38.75,L0+7.8,30.6,M(C.walnut));
counter(g0,35.75,22.25,38.75,23.75,L0,3.0);
for(const x of[36.5,37.9]){cyl(g0,x,L0+1.3,21.5,.1,2.6,M(0x2b2b2b));cyl(g0,x,L0+2.65,21.5,.55,.15,M(0xC9A27A));}
pendant(g0,37.2,23,L1-.5);
/* utility */
counter(g0,29.5,34.4,32.25,37.2,L0,2.9);box(g0,29.8,L0+.6,34.38,31.9,L0+2.4,34.4,M(0xEEEEEE));
counter(g0,37,34.4,38.75,36.4,L0);
/* GF toilet */
vanity(g0,26.6,27.55,28.85,29.3,L0);mirror(g0,28.85,27.7,28.9,29.2,L0+3.6,L0+6.2);
wc(g0,28.1,31,-Math.PI/2,L0);
box(g0,24.25,L0,33.45,26.5,L0+7,33.55,glassM);cyl(g0,28.3,L0+6.8,35.3,.35,.08,M(0xAAAAAA));
/* GF bedroom */
wardrobe(g0,11.5,24.25,20.25,26,L0);
slats(g0,'z',11.5,1,27.6,34.6,L0,L1-.5);
bed(g0,11.7,31.1,Math.PI/2,5.25,6.4,L0);
nightstand(g0,12.6,27.4,L0);nightstand(g0,12.6,34.8,L0);
plane(g0,15,27.8,21.5,34.4,L0+.08,rugT,0);


FM=false;
/* ================= FIRST FLOOR ================= */
const g1=G[1];
slab(g1,11.25,4.5,39.5,16,L1,oakT,8);slab(g1,11.25,16,12.75,16.75,L1);
slab(g1,23.75,16,39.5,23.5,L1,oakT,8);slab(g1,12,16,23.75,16.75,L1);
slab(g1,22.3,23.5,39.5,38,L1,oakT,8);
slab(g1,10.75,23.5,22.3,37,L1,paverT,6);
slab(g1,22.9,1.5,39.5,4.5,L1,paverT,6);slab(g1,39.5,1.5,41.9,7.2,L1,paverT,6);
plane(g1,12.75,10.25,22.75,16.25,L1+.06,tileT,4);plane(g1,23,27.4,28.1,36.5,L1+.06,tileT,4);
wall(g1,23.25,4.5,39.5,5.25,L1,H,[[23.5,25.9,0,7.5],[33.5,36.6,3,8]]);
wall(g1,12,4.5,23.25,5.25,L1,H);
wall(g1,12,5.25,12.75,24.25,L1,H,[[12.2,14.2,4.8,7.2],[17.5,22,6.2,9.6]]);louvres(g1,12.8,17.5,22,L1+6.2,L1+9.6);
wall(g1,22.75,5.25,23.25,16.25,L1,H,[[7,10,0,7.5]]);
wall(g1,12.75,9.75,22.75,10.25,L1,H,[[16.5,19,0,7]]);
wall(g1,18.75,10.25,19,12.2,L1,7);
wall(g1,12.75,16.25,23.25,16.75,L1,H);
wall(g1,23.25,16.6,38.75,17,L1,H,[[25,27.5,0,7]]);
wall(g1,38.75,5.25,39.5,38,L1,H,[[9,12.5,1.8,8],[18.25,22,3,8],[27.2,31.75,3,8]]);
wall(g1,12.75,23.5,38.75,24,L1,H,[[25,27.5,0,7],[28.6,31.4,0,7]]);
wall(g1,28.1,24,28.5,37.25,L1,H,[[28,30.2,0,7]]);
wall(g1,22.3,27,28.1,27.4,L1,H);
wall(g1,22.3,27.4,23,36.5,L1,H);
wall(g1,22.3,36.5,28.1,37.25,L1,H,[[24.4,26.4,5.2,7.2]]);
wall(g1,28.1,37.25,39.5,38,L1,H);
/* parapets: open terrace + balcony */
const PM=M(0xE7DFD2);
wall(g1,10.75,24.25,11.25,37,L1,3.2,[],PM);wall(g1,11.25,36.5,22.3,37,L1,3.2,[],PM);
wall(g1,22.9,1.5,41.9,1.85,L1,3.4,[],PM);wall(g1,41.55,1.85,41.9,7.2,L1,3.4,[],PM);wall(g1,39.5,6.85,41.55,7.2,L1,3.4,[],PM);wall(g1,22.9,1.85,23.25,4.5,L1,3.4,[],PM);
/* paint: master headboard wall */
paint(g1,27.5,16.56,38.75,16.6,L1,L2-.5);
stairs(g1,L1,false);
FM=true;
/* master bedroom */
bed(g1,32.1,16.5,Math.PI,5.25,6.3,L1);
slats(g1,'x',16.56,-1,29,35.2,L1,L2-.5);
nightstand(g1,28.2,15.7,L1);nightstand(g1,36,15.7,L1);
wardrobe(g1,37,5.25,38.75,9,L1);wardrobe(g1,37,12.5,38.75,16.6,L1);
box(g1,36.7,L1,9.1,38.75,L1+1.5,12.6,M(0xE6DBCB));box(g1,36.75,L1+1.5,9.15,38.7,L1+2.1,12.55,M(C.terra));box(g1,38.2,L1+2.1,9.4,38.6,L1+3.2,10.6,M(0xF3ECE0));box(g1,38.2,L1+2.1,11.1,38.6,L1+3,12.2,M(0xD8C8AE));for(const z of[8.6,13.1])box(g1,38.3,L1+.5,z-.6,38.65,L1+9,z+.6,M(0xF1EADF));for(const x of[32.9,37.2])box(g1,x-.6,L1+.5,5.3,x+.6,L1+9,5.62,M(0xF1EADF));for(const[z0,z1]of[[5.25,9.1],[12.6,16.6]]){for(const z of[(z0+z1)/2-.2,(z0+z1)/2+.2])box(g1,36.62,L1+3.5,z-.03,36.7,L1+5,z+.03,M(0x8a7a66));}box(g1,25.0,L1,14.15,25.15,L1+7,16.6,M(C.walnut));box(g1,23.4,L1,2.2,23.55,L1+7.4,4.5,M(C.walnut));box(g1,23.42,L1+1,2.5,23.53,L1+6.6,4.2,glassM);for(const x of[27,31,35])plant(g1,x,3.4,L1,.55);box(g1,22.9,L1+3.4,1.4,41.9,L1+3.55,1.95,M(C.walnut));box(g1,41.45,L1+3.4,1.4,42,L1+3.55,7.2,M(C.walnut));chair(g1,40.7,5.3,-Math.PI/2,L1);plant(g1,24.8,15.3,L1,.8);
plane(g1,28.4,8.6,36,15.2,L1+.08,rug2T,0);pendant(g1,31.5,11,L2-.5);
/* dresser */
wardrobe(g1,15,5.25,22.75,6.75,L1);wardrobe(g1,12.75,5.25,15,9.75,L1);
mirror(g1,19.6,9.6,22.2,9.66,L1+.6,L1+7);box(g1,19.45,L1+.5,9.66,22.35,L1+7.15,9.75,M(C.walnut));cyl(g1,20.9,L1+.7,8.4,.7,1.4,M(0xD6C7B0));box(g1,14.7,L1+3.6,6.7,15,L1+3.75,9.7,M(0xB8A890));
/* master toilet */
box(g1,12.75,L1,15.4,16.25,L1+3,16.25,M(0xEFEAE2));box(g1,12.7,L1+3,15.35,16.25,L1+3.15,16.25,M(C.quartz));solid(12.75,15.4,16.25,16.25,L1,L1+3);wc(g1,14.5,14.4,Math.PI,L1);box(g1,14.2,L1+3.3,16.2,14.8,L1+3.6,16.25,M(0xDDDDDD));vanity(g1,16.25,14.2,19.25,16.25,L1);mirror(g1,16.5,16.2,19,16.25,L1+3.6,L1+6.6);cyl(g1,17.75,L1+3.25,15.95,.06,.5,M(0xBBBBBB));box(g1,18.55,L1,10.3,18.72,L1+7,12.15,M(C.walnut));
box(g1,19.0,L1,10.25,22.75,L1+1.9,16.25,M(0xEFEAE2));box(g1,19.6,L1+1.9,10.5,22.3,L1+2.05,15.85,M(0xFFFFFF));box(g1,19.85,L1+1.95,10.75,22.05,L1+2.07,15.6,M(0xD3E2E7));cyl(g1,20.95,L1+2.08,14.95,.12,.02,M(0x999999));box(g1,20.8,L1+2.05,15.85,21.1,L1+2.6,16.2,M(0xBBBBBB));box(g1,20.8,L1+2.45,15.6,21.1,L1+2.6,16.2,M(0xBBBBBB));cyl(g1,20.95,L1+7,15.8,.4,.06,M(0xAAAAAA));solid(19.0,10.25,22.75,16.25,L1,L1+1.9);
/* upper hall + store */
wardrobe(g1,37,17,38.75,23.5,L1,8,0xDCCFBC);
/* back bedroom */
wardrobe(g1,31.4,24,38.75,25.75,L1);
bed(g1,34.1,37.15,Math.PI,5.25,6.2,L1);
slats(g1,'x',37.25,-1,30.7,37.5,L1,L2-.5);
nightstand(g1,30.3,36.3,L1);nightstand(g1,37.9,36.3,L1);
plane(g1,30.8,29.6,37.4,35.4,L1+.08,rugT,0);pendant(g1,34,31,L2-.5);
/* back toilet */
vanity(g1,23,27.6,24.8,29.6,L1);mirror(g1,23,27.7,23.04,29.5,L1+3.6,L1+6.2);
wc(g1,23.8,31.8,Math.PI/2,L1);box(g1,23,L1,33.75,25.5,L1+7,33.85,glassM);cyl(g1,23.4,L1+6.8,35.4,.35,.08,M(0xAAAAAA));
FM=false;
/* terraces */
plant(g1,12,25.5,L1,1);plant(g1,12,35.6,L1,1.1);plant(g1,21.4,35.6,L1,.9);
for(const z of[29.5,32.5]){box(g1,16,L1+1.4,z-.8,17.6,L1+1.6,z+.8,M(0xC9A27A));box(g1,16,L1,z-.8,16.2,L1+1.4,z+.8,M(0x3a3a3a));}
cyl(g1,18.6,L1+1.25,31,.9,.1,M(0xC9A27A));cyl(g1,18.6,L1+.6,31,.1,1.2,M(0x3a3a3a));
plant(g1,40.8,6.2,L1,.7);

/* ================= ROOF / TERRACE ================= */
const g2=G[2];
slab(g2,12,4.5,39.5,16,L2,roofT,6);slab(g2,23.75,16,39.5,23.5,L2,roofT,6);slab(g2,22.3,23.5,39.5,38,L2,roofT,6);
const RP=M(0xE7DFD2);
wall(g2,12,4.5,39.5,5,L2,3.5,[],RP);wall(g2,39,5,39.5,38,L2,3.5,[],RP);wall(g2,22.3,37.5,39,38,L2,3.5,[],RP);
wall(g2,12,5,12.5,16,L2,3.5,[],RP);wall(g2,22.3,24.25,22.8,37.5,L2,3.5,[],RP);
wall(g2,12,16,28.25,16.75,L2,9);wall(g2,12,23.5,28.25,24.25,L2,9);
wall(g2,12,16.75,12.75,23.5,L2,9,[[17.5,21,3.5,7]]);wall(g2,27.5,16.75,28.25,23.5,L2,9,[[17,20,0,7]]);
slab(g2,11.8,15.8,28.5,24.5,L2+9.5);
plant(g2,37.8,6.4,L2,1);plant(g2,37.8,36.4,L2,1);
/* ceiling light near the stair */
pendant(g2,18,20,L2+9);

/* ================= ELECTRICAL LAYER: ground floor, from the electrical layout dated 07.12.26 ================= */
const EL=new THREE.Group(),WI=new THREE.Group(),LB=new THREE.Group(),HA=new THREE.Group();G[0].add(EL);EL.add(WI,LB,HA);
const CC={light:0xE8A33A,fan:0x2F6FD6,power:0xD23B3B,feed:0x2E9E5B};
const CEIL=L1-.5,WY=CEIL-.18,EB=L0;
const FACE={s:0,e:Math.PI/2,n:Math.PI,w:-Math.PI/2},NRM={s:[0,1],e:[1,0],n:[0,-1],w:[-1,0]};
/* [id, type, x, z, height above floor (ft), wall face, label] ; ceiling items take no face */
const PTS=[
 ['porchL','cl',20.3,7.5,0,null,'Porch ceiling light'],['porchS','sw',23,7.6,4,'w','Porch switch board'],['bell','bell',22.4,10,5,'n','Calling bell'],
 ['panel','panel',17.5,11.2,4.5,'w','Electric panel (meter)'],['parkL','xl',15,16,7,'n','Parking wall light'],['extN','xl',28.7,2.5,8,'n','Exterior wall light'],
 ['foyL','cl',21,13.4,0,null,'Foyer ceiling light'],['foyS','sw',23.75,10.2,4,'e','Foyer / living switch board'],
 ['liv1','cl',25.6,5.2,0,null,'Living light'],['liv2','cl',36.7,5.2,0,null,'Living light'],['liv3','cl',25.6,12.9,0,null,'Living light'],['liv4','cl',36.7,12.9,0,null,'Living light'],
 ['livF','fan',31.2,9.2,0,null,'Living ceiling fan'],['livW1','wl',23.75,7,6.5,'e','Living wall light'],['livW2','wl',38.75,11.6,6.5,'w','Living wall light'],
 ['tv','so',28.8,3.25,1.6,'s','TV unit sockets'],['livS','sw',38.75,14,4,'w','Living & dining switch board'],['extE','xl',39.5,14.3,8,'e','Exterior wall light'],
 ['din1','cl',27.3,18.6,0,null,'Dining light'],['din2','cl',35.3,18.6,0,null,'Dining light'],['dinF','fan',31.2,18.3,0,null,'Dining ceiling fan'],['dinW','wl',38.75,21,6.5,'w','Dining wall light'],
 ['db','db',18.4,16.75,5,'s','Distribution board (DB)'],['stS','sw',20.7,16.75,4,'s','Staircase switch board'],['stL','tgt',20.5,23.45,3,'n','Step lights'],['inv','so',14.4,23.5,6.2,'n','Inverter point'],
 ['bed1','cl',13.5,28.2,0,null,'Bedroom light'],['bed2','cl',21.4,28.2,0,null,'Bedroom light'],['bed3','cl',13.5,34,0,null,'Bedroom light'],['bed4','cl',21.4,34,0,null,'Bedroom light'],
 ['bedF','fan',16,31,0,null,'Bedroom ceiling fan'],['bedS1','sw',23.75,30.7,4,'w','Bedroom switch board'],['bedS2','sw',23.75,35.2,4,'w','AC switch board'],['bedS3','sw',11.75,34.6,2.5,'e','Bedside switch board'],
 ['bedW','wl',11.75,31.1,6.8,'e','Headboard wall light'],['ac','ac',17.2,36.25,8,'n','Bedroom AC'],['extW','xl',10.75,32.2,8,'w','Exterior wall light'],['extS','xl',22.3,37,8,'s','Exterior wall light'],
 ['tS1','sw',25,27,4,'n','Toilet switch board (outside)'],['tS2','sw',27.6,27.5,4,'s','Toilet switch board (inside)'],['tW','wl',28.9,28.4,6.6,'w','Mirror light'],
 ['exh','ex',24.9,36.25,7.5,'n','Exhaust fan'],['wh','wh',28.9,34.6,6,'w','Water heater'],
 ['kit1','cl',27.4,25.7,0,null,'Passage light'],['kit2','cl',34.3,25.7,0,null,'Kitchen light'],['kit3','cl',34.3,31.7,0,null,'Kitchen light'],
 ['kitS','sw',38.75,24.2,4,'w','Kitchen switch board'],['fridge','so',29.4,28.6,5,'e','Fridge socket'],['micro','so',29.4,32.4,4.4,'e','Microwave socket'],['aqua','so',38.75,30.3,5,'w','Aquaguard socket'],
 ['kitW','wl',33.85,33.75,7.6,'n','Kitchen tube light'],
 ['utS','sw',35.8,34.25,4,'s','Utility switch board'],['dw','so',29.4,35.8,3.6,'e','D/W socket'],['utL','cl',33.9,35.6,0,null,'Utility light'],['extU','xl',37.2,38,8,'s','Exterior wall light']];
const LINKS=[['porchS',['porchL','extN','parkL'],'light'],['foyS',['foyL','livW1','liv1','liv3'],'light'],
 ['livS',['liv2','liv4','livW2','extE','din1','din2','dinW'],'light'],['livS',['livF','dinF'],'fan'],['stS',['stL'],'light'],
 ['bedS1',['bed1','bed2','bed3','bed4','extS'],'light'],['bedS1',['bedF'],'fan'],['bedS2',['ac'],'power'],['bedS3',['bedW','extW'],'light'],
 ['tS1',['tW'],'light'],['tS1',['exh'],'fan'],['tS2',['wh'],'power'],['kitS',['kit1','kit2','kit3','kitW'],'light'],['utS',['utL','extU'],'light'],
 ['db',['porchS','foyS','livS','stS','bedS1','bedS2','bedS3','tS1','tS2','kitS','utS','bell'],'feed'],
 ['db',['tv','inv','fridge','micro','aqua','dw'],'power'],['panel',['db'],'feed']];
const P2={};const wM=c=>new THREE.MeshBasicMaterial({color:c});
const plateM=M(0xFAF8F4),keyM=M(0xE9E4DB),brass=M(0xB8935A),greyM=M(0x8A8F94),darkM=M(0x2A2725),glowW=glowM(0xFFF1D6);
function ringTex(){return tex(128,128,(g)=>{g.strokeStyle='#fff';g.lineWidth=10;g.beginPath();g.arc(64,64,50,0,7);g.stroke();});}
const RT=ringTex();
function label(text,x,y,z){const c=document.createElement('canvas'),g=c.getContext('2d');g.font='600 40px Hanken Grotesk, sans-serif';const w=Math.ceil(g.measureText(text).width)+36;c.width=w;c.height=64;
 g.font='600 40px Hanken Grotesk, sans-serif';g.fillStyle='rgba(43,36,32,.86)';g.beginPath();g.roundRect(0,0,w,64,18);g.fill();g.fillStyle='#fff';g.textBaseline='middle';g.fillText(text,18,34);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(w/64*.42,.42,1);s.position.set(x,y,z);s.renderOrder=10;s.userData.at=[x,z];LB.add(s);}
const fans=[],halos=[];
for(const [id,t,x,z,h,f,name] of PTS){
 const n=f?NRM[f]:[0,0],px=x+n[0]*.03,pz=z+n[1]*.03,py=f?EB+h:CEIL;
 const top=f?new THREE.Vector3(x+n[0]*.07,WY,z+n[1]*.07):new THREE.Vector3(x,WY,z);
 P2[id]={p:new THREE.Vector3(px,py,pz),top,f,t};
 const g=f?grp(EL,px,py,pz,FACE[f]):null;let col=CC.light;
 if(t==='sw'){box(g,-.3,-.42,0,.3,.42,.05,plateM);for(let i=0;i<4;i++){const xx=-.18+i*.12;box(g,xx-.045,-.05,.05,xx+.045,.2,.08,keyM);}box(g,-.2,-.32,.05,.2,-.14,.07,keyM);box(g,-.3,-.44,-.005,.3,-.42,.06,brass);col=CC.feed;}
 else if(t==='so'){box(g,-.38,-.22,0,.38,.22,.05,plateM);for(const xx of[-.18,.18]){box(g,xx-.05,-.02,.05,xx+.05,.12,.07,darkM);box(g,xx-.09,-.13,.05,xx-.04,-.06,.07,darkM);box(g,xx+.04,-.13,.05,xx+.09,-.06,.07,darkM);}col=CC.power;}
 else if(t==='cl'){cyl(EL,x,CEIL-.03,z,.42,.06,brass);cyl(EL,x,CEIL-.08,z,.34,.06,glowW);}
 else if(t==='fan'){rod(EL,new THREE.Vector3(x,CEIL,z),new THREE.Vector3(x,CEIL-1.1,z),.06,brass);cyl(EL,x,CEIL-.06,z,.28,.12,brass);cyl(EL,x,CEIL-1.2,z,.36,.32,M(0x3A2C22));cyl(EL,x,CEIL-1.42,z,.22,.1,glowW);
   const r=new THREE.Group();r.position.set(x,CEIL-1.22,z);EL.add(r);for(let k=0;k<3;k++){const b=new THREE.Group();b.rotation.y=k*2*Math.PI/3;r.add(b);box(b,.3,-.03,-.24,2.15,.02,.24,M(C.walnut));box(b,.25,-.06,-.08,.55,.04,.08,brass);}fans.push(r);col=CC.fan;}
 else if(t==='wl'){box(g,-.9,-.13,0,.9,.13,.07,brass);box(g,-.82,-.08,.07,.82,.08,.14,glowW);}
 else if(t==='xl'){box(g,-.2,-.3,0,.2,.3,.25,darkM);box(g,-.14,-.22,.25,.14,.22,.27,glowW);}
 else if(t==='ac'){box(g,-1.45,-.48,0,1.45,.48,.72,M(0xF7F7F5));box(g,-1.3,-.46,.72,1.3,-.38,.74,M(0x555555));box(g,1.0,.25,.72,1.15,.3,.74,glowM(0x6fd3ff));col=CC.power;}
 else if(t==='ex'){box(g,-.5,-.5,0,.5,.5,.14,M(0xEDEDEA));for(let k=-3;k<=3;k++)box(g,-.42,k*.12-.025,.14,.42,k*.12+.025,.17,M(0xBDBDBD));col=CC.fan;}
 else if(t==='wh'){const c=cyl(g,0,0,.62,.55,1.7,M(0xF7F7F5));c.rotation.z=Math.PI/2;box(g,.3,-.25,1.1,.5,-.05,1.18,glowM(0xff6b4a));col=CC.power;}
 else if(t==='bell'){box(g,-.15,-.22,0,.15,.22,.05,plateM);cyl(g,0,0,.07,.07,.05,brass).rotation.x=Math.PI/2;col=CC.feed;}
 else if(t==='panel'){box(g,-.6,-.9,0,.6,.9,.35,greyM);box(g,-.45,.1,.35,.45,.7,.37,M(0x1c2a33));col=CC.feed;}
 else if(t==='db'){box(g,-.55,-.7,0,.55,.7,.28,greyM);box(g,-.45,-.55,.28,.45,.55,.3,M(0xd9d9d6));col=CC.feed;}
 if(t!=='tgt'){label(name+(f&&t!=='xl'&&t!=='wl'?` · ${h} ft`:''),px+n[0]*.5,(f?py:CEIL-(t==='fan'?1.9:.5))+.75,pz+n[1]*.5);
   const s=new THREE.Sprite(new THREE.SpriteMaterial({map:RT,color:col,transparent:true,opacity:.85,depthWrite:false}));s.position.set(px+n[0]*.12,f?py:CEIL-(t==='fan'?1.25:.12),pz+n[1]*.12);const sc=t==='fan'?2.4:t==='ac'?2.6:1.2;s.scale.set(sc,sc,1);s.userData.s=sc;HA.add(s);halos.push(s);}
}
for(const [a,list,c] of LINKS){const A=P2[a],m=wM(CC[c]);for(const b of list){const B=P2[b];const pts=[A.p,A.top,B.top];if(B.f)pts.push(B.p);
 for(let i=0;i<pts.length-1;i++)if(pts[i].distanceTo(pts[i+1])>.02)rod(WI,pts[i],pts[i+1],c==='feed'?.055:.045,m);}}
const ECOUNT={sw:0,so:0,cl:0,fan:0,wl:0,xl:0,ac:0,ex:0,wh:0};PTS.forEach(p=>{if(p[1] in ECOUNT)ECOUNT[p[1]]++;});
WI.visible=LB.visible=HA.visible=false;

/* ---------- lights inside ---------- */
[[31,9.5,12],[33,9.5,26],[17,9.5,30],[31,19.5,11],[33,19.5,30],[30,19.5,20],[18,8,20]].forEach(([x,y,z])=>{const l=new THREE.PointLight(0xFFE7C8,16,30,2);l.position.set(x,y-1.5,z);scene.add(l);});

/* ---------- rooms (from the plan) ---------- */
const ROOMS=[
 [0,'Car parking','16\'-3" deep',[2,2.5,17.5,16.5]],[0,'Entrance steps','5\'-6" wide',[17.5,1.75,23,10]],
 [0,'Foyer','5\'-6" × 5\'-6"',[18.25,10.75,23.75,16]],[0,'Living & dining','15\'-0" × 19\'-0"',[23.75,3.25,38.75,22.25]],
 [0,'Staircase','3\'-6" wide flights',[12,16.75,23.75,23.5]],[0,'Kitchen','9\'-6" × 11\'-6"',[29.4,22.25,38.75,33.75]],
 [0,'Passage','to bedroom and kitchen',[23.75,22.25,29.4,27]],[0,'Bedroom','12\'-0" × 12\'-0"',[11.5,24.25,23.75,36.25]],
 [0,'Toilet','5\'-0" × 8\'-8"',[24.25,27.5,28.9,36.25]],[0,'Utility','10\'-3" × 3\'-3"',[29.4,34.25,38.75,37.25]],
 [1,'Balcony','20\'-0" × 3\'-0"',[22.9,1.5,41.9,4.5]],[1,'Balcony','20\'-0" × 3\'-0"',[39.5,4.5,41.9,7.2]],
 [1,'Bedroom','15\'-6" × 11\'-4½"',[23.25,5.25,38.75,16.6]],[1,'Dresser','10\'-0" × 4\'-6"',[12.75,5.25,22.75,9.75]],
 [1,'Toilet','10\'-0" × 6\'-0"',[12.75,10.25,22.75,16.25]],[1,'Staircase','3\'-6" wide flights',[12.75,16.75,23.75,23.5]],
 [1,'Upper hall','with store (S/T)',[23.75,17,38.75,23.5]],[1,'Terrace lobby','to open terrace',[22.3,24,28.1,27]],
 [1,'Bedroom','10\'-3" × 13\'-4½"',[28.5,24,38.75,37.25]],[1,'Toilet','5\'-0" × 8\'-3"',[23,27.4,28.1,36.5]],
 [1,'Open terrace','11\'-7" × 13\'-2"',[10.75,24.25,22.3,37]],
 [2,'Stair room','headroom',[12.75,16.75,27.5,23.5]],[2,'Roof terrace','open terrace',[12,4.5,39.5,38]]];
const FL=['Ground floor','First floor','Terrace'];
const GOTO=[['Front door',20.25,.5,0,Math.PI],['Living & dining',25,21,L0,-Math.PI/4],['Kitchen',33.5,27.5,L0,Math.PI],['Ground floor bedroom',20.5,30.5,L0,Math.PI/2],['Staircase',25.5,21.8,L0,Math.PI/2],['Front bedroom bathroom',17.6,12.4,L1,Math.PI+.4],['Front bedroom balcony',25,3.2,L1,-Math.PI/2],
 ['First floor front bedroom',27,10.5,L1,-Math.PI/2],['First floor back bedroom',31,28.5,L1,Math.PI+.5],['Open terrace',16.5,30,L1,Math.PI],['Roof terrace',32,10,L2,Math.PI]];

return { G, SITE, FG, coll, surf, C, ROOMS, GOTO, PTS, LINKS, EL, WI, LB, HA, fans, halos,
  builders: { box, cyl, sph, rod, plane, wall, slab, paint, slats, louvres, grp, bed, nightstand, sofa, chair, wc, vanity, mirror, counter, wardrobe, plant, pendant, car, stairs, solid, tex, label },
  textures: { oakT, tileT, paverT, roofT, rugT, rug2T }, materials: { M, MW, glassM, glowM } };
}

export function createBuilders(THREE, scene, data) {
const G=[new THREE.Group(),new THREE.Group(),new THREE.Group()],SITE=new THREE.Group();
let FM=false;const FG=[new THREE.Group(),new THREE.Group(),new THREE.Group()];G.forEach((g,i)=>g.add(FG[i]));const fp=p=>FM&&G.includes(p)?FG[G.indexOf(p)]:p;
G.forEach(g=>scene.add(g));scene.add(SITE);
const coll=[],surf=[];

/* ---------- materials & textures ---------- */
const C=Object.fromEntries(Object.entries(data.palette).map(([key,hex])=>[key,Number.parseInt(hex.slice(1),16)]));
const mc={};
const M=(c,o={})=>{const k=c+JSON.stringify(o);return mc[k]||(mc[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},o)));};
const MW=M(C.wall);
const glassM=new THREE.MeshLambertMaterial({color:0xCFE3EE,transparent:true,opacity:.28,depthWrite:false});
const glowM=c=>new THREE.MeshBasicMaterial({color:c});
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;}
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const oakT=tex(512,512,(g,w,h)=>{const pw=32;for(let x=0;x<w;x+=pw){let y=-rnd()*h;while(y<h){const L=140+rnd()*220,l=56+rnd()*8;g.fillStyle=`hsl(${31+rnd()*5},${26+rnd()*8}%,${l+4}%)`;g.fillRect(x,y,pw,L);g.strokeStyle='rgba(90,60,30,.10)';for(let i=0;i<5;i++){g.beginPath();const gx=x+3+rnd()*(pw-6);g.moveTo(gx,y);g.bezierCurveTo(gx+rnd()*6-3,y+L/3,gx+rnd()*6-3,y+L*2/3,gx,y+L);g.stroke();}g.fillStyle='rgba(70,45,25,.35)';g.fillRect(x,y,pw,1.5);y+=L;}g.fillStyle='rgba(70,45,25,.3)';g.fillRect(x,0,1.5,h);}});
const tileT=tex(256,256,(g,w,h)=>{g.fillStyle='#DCD6CC';g.fillRect(0,0,w,h);for(let i=0;i<2;i++)for(let j=0;j<2;j++){g.fillStyle=`hsl(36,${10+rnd()*4}%,${82+rnd()*3}%)`;g.fillRect(i*128+2,j*128+2,124,124);}});
const paverT=tex(256,256,(g,w,h)=>{g.fillStyle='#9C6A55';g.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`hsl(${16+rnd()*6},${38+rnd()*8}%,${52+rnd()*6}%)`;g.fillRect(i*64+2,j*64+2,60,60);}});
const roofT=tex(256,256,(g,w,h)=>{g.fillStyle='#BDB5AA';g.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){g.fillStyle=`hsl(30,${8+rnd()*4}%,${76+rnd()*5}%)`;g.fillRect(i*64+1,j*64+1,62,62);}});
const rugT=tex(512,512,(g,w,h)=>{g.fillStyle='#EDE4D6';g.fillRect(0,0,w,h);const cols=['#3a302a','#8a6a50','#c9b49a','#5b4a3e','#f6efe4'];for(let k=0;k<70;k++){g.strokeStyle=cols[k%5];g.lineWidth=2+rnd()*9;g.beginPath();const y0=rnd()*h*1.2-h*.1,a=12+rnd()*30,f=.008+rnd()*.01,p=rnd()*6;for(let x=0;x<=w;x+=8){const y=y0+Math.sin(x*f+p)*a+Math.sin(x*f*2.3)*a*.3;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}});
const rug2T=tex(256,256,(g,w,h)=>{g.fillStyle='#E4D7C3';g.fillRect(0,0,w,h);g.strokeStyle='#B48A6E';g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);g.lineWidth=2;g.strokeRect(26,26,w-52,h-52);});
const paintFor={};

/* ---------- geometry helpers ---------- */
function box(p,x0,y0,z0,x1,y1,z1,m){p=fp(p);const g=new THREE.BoxGeometry(Math.abs(x1-x0),Math.abs(y1-y0),Math.abs(z1-z0));const o=new THREE.Mesh(g,m);o.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);p.add(o);return o;}
function cyl(p,x,y,z,r,h,m,r2=r,s=20){p=fp(p);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r2,h,s),m);o.position.set(x,y,z);p.add(o);return o;}
function sph(p,x,y,z,r,m){p=fp(p);const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,z);p.add(o);return o;}
function rod(p,a,b,r,m){p=fp(p);const d=new THREE.Vector3().subVectors(b,a),L=d.length();const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,L,8),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());p.add(o);}
function solid(x0,z0,x1,z1,y0,y1){coll.push({x0,z0,x1,z1,y0,y1,fur:FM});}
function plane(p,x0,z0,x1,z1,y,t,rep){p=fp(p);const w=x1-x0,d=z1-z0,g=new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);if(t&&rep){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/rep,uv.getY(i)*d/rep);}const o=new THREE.Mesh(g,t?new THREE.MeshLambertMaterial({map:t}):M(0xffffff));o.position.set((x0+x1)/2,y,(z0+z1)/2);p.add(o);return o;}
/* wall: openings [a,b,sill,head] along long axis; sill 0 = door */
function wall(p,x0,z0,x1,z1,b,H,ops=[],m=MW){
  const ax=(x1-x0)>=(z1-z0),s1=ax?x1:z1;let cur=ax?x0:z0;
  const seg=(a,c,y0,y1,mm=m)=>{if(c-a<.01||y1-y0<.01)return;const r=ax?[a,z0,c,z1]:[x0,a,x1,c];box(p,r[0],y0,r[1],r[2],y1,r[3],mm);solid(r[0],r[1],r[2],r[3],y0,y1);};
  ops.sort((u,v)=>u[0]-v[0]);
  for(const [a,c,s,h] of ops){seg(cur,a,b,b+H);if(s>0)seg(a,c,b,b+s);seg(a,c,b+h,b+H);
    if(s>0){const mid=ax?(z0+z1)/2:(x0+x1)/2;
      if(ax){box(p,a,b+s,mid-.03,c,b+h,mid+.03,glassM);box(p,a,b+s,z0-.12,c,b+s+.12,z1+.12,M(C.trim));box(p,(a+c)/2-.06,b+s,mid-.08,(a+c)/2+.06,b+h,mid+.08,M(C.trim));}
      else{box(p,mid-.03,b+s,a,mid+.03,b+h,c,glassM);box(p,x0-.12,b+s,a,x1+.12,b+s+.12,c,M(C.trim));box(p,mid-.08,b+s,(a+c)/2-.06,mid+.08,b+h,(a+c)/2+.06,M(C.trim));}
      solid(ax?a:x0,ax?z0:a,ax?c:x1,ax?z1:c,b,b+h);}
    else{/* white door frame */const t=.18;if(ax){box(p,a,b,z0-.04,a+t,b+h,z1+.04,M(C.trim));box(p,c-t,b,z0-.04,c,b+h,z1+.04,M(C.trim));box(p,a,b+h-t,z0-.04,c,b+h,z1+.04,M(C.trim));}else{box(p,x0-.04,b,a,x1+.04,b+h,a+t,M(C.trim));box(p,x0-.04,b,c-t,x1+.04,b+h,c,M(C.trim));box(p,x0-.04,b+h-t,a,x1+.04,b+h,c,M(C.trim));}}
    cur=c;}
  seg(cur,s1,b,b+H);
}
function paint(p,x0,z0,x1,z1,y0,y1,c=C.terra){box(p,x0,y0,z0,x1,y1,z1,M(c));}
/* vertical slats on a wall face. ax 'x' = wall runs along x at z=w, dir = side the room is on */
function slats(p,ax,w,dir,a,b,y0,y1){const mB=M(0xCDB696),mS=M(C.slat);
  if(ax==='x'){box(p,a,y0,w,b,y1,w+dir*.06,mB);for(let s=a+.08;s<b-.15;s+=.34)box(p,s,y0,w+dir*.06,s+.2,y1,w+dir*.2,mS);}
  else{box(p,w,y0,a,w+dir*.06,y1,b,mB);for(let s=a+.08;s<b-.15;s+=.34)box(p,w+dir*.06,y0,s,w+dir*.2,y1,s+.2,mS);}}
function grp(p,x,y,z,rot){p=fp(p);const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;p.add(g);return g;}
/* world rect of a rotated local box footprint (rot multiple of 90deg) */
function rectOf(cx,cz,rot,w,d){const q=Math.round(rot/(Math.PI/2))&1;return q?[cx-d/2,cz-w/2,cx+d/2,cz+w/2]:[cx-w/2,cz-d/2,cx+w/2,cz+d/2];}
function slab(p,x0,z0,x1,z1,top,topT,rep){const mats=[MW,MW,M(0xA9A39A),M(C.ceil),MW,MW];const o=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.5,z1-z0),mats);o.position.set((x0+x1)/2,top-.25,(z0+z1)/2);p.add(o);surf.push({x0,z0,x1,z1,top});if(topT)plane(p,x0,z0,x1,z1,top+.03,topT,rep);}

/* ---------- furniture ---------- */
function bed(p,hx,hz,rot,W,L,b){const g=grp(p,hx,b,hz,rot),rust=M(C.rust);
  box(g,-W/2,.25,.35,W/2,1.15,L,rust);box(g,-W/2-.25,.25,0,W/2+.25,3.4,.5,rust);
  const cap=cyl(g,0,3.4,.25,.25,W+.5,rust);cap.rotation.z=Math.PI/2;
  box(g,-W/2+.15,1.15,.55,W/2-.15,1.85,L-.12,M(0xF4EFE7));
  box(g,-W/2+.05,1.3,L*.36,W/2-.05,1.97,L-.06,M(0xD8C8AE));
  box(g,-W/2+.03,1.4,L*.6,W/2-.03,2.02,L*.78,M(0xA4573A));
  box(g,-W/2+.35,1.85,.65,-.12,2.45,1.55,M(0xFBF8F2));box(g,.12,1.85,.65,W/2-.35,2.45,1.55,M(0xFBF8F2));
  box(g,-W/2+.7,1.85,1.4,-.4,2.3,1.9,M(0xE8DCCB));box(g,.4,1.85,1.4,W/2-.7,2.3,1.9,M(0xE8DCCB));
  const r=rectOf(hx+Math.sin(rot)*L/2,hz+Math.cos(rot)*L/2,rot,W+.5,L);solid(r[0],r[1],r[2],r[3],b,b+2);}
function nightstand(p,x,z,b){box(p,x-.8,b,z-.7,x+.8,b+2,z+.7,M(0xE9DFD0));for(let i=0;i<5;i++)box(p,x-.78+i*.36,b+.2,z-.72,x-.62+i*.36,b+1.9,z+.72,M(0xDCCFBC));cyl(p,x,b+2.25,z,.22,.5,M(0xB89A78),.28);cyl(p,x,b+2.85,z,.4,.65,glowM(0xFFF2DC),.5);}
function sofa(p,cx,cz,rot,len,D,b,col=C.fabric){const g=grp(p,cx,b,cz,rot),f=M(col),wl=M(C.walnut);
  box(g,-len/2,.25,-D/2,len/2,1.3,D/2,f);box(g,-len/2,1.3,-D/2,len/2,2.8,-D/2+.7,f);
  box(g,-len/2,.25,-D/2,-len/2+.55,2.0,D/2,f);box(g,len/2-.55,.25,-D/2,len/2,2.0,D/2,f);
  const n=Math.max(2,Math.round((len-1.1)/2.2));const cw=(len-1.1)/n;for(let i=0;i<n;i++){box(g,-len/2+.55+i*cw+.04,1.3,-D/2+.7,-len/2+.55+(i+1)*cw-.04,1.6,D/2-.05,M(0xE2D5C1));box(g,-len/2+.55+i*cw+.1,1.6,-D/2+.7,-len/2+.55+(i+1)*cw-.1,2.6,-D/2+1.1,M(0xE2D5C1));}
  for(const sx of[-1,1])for(const sz of[-1,1])box(g,sx*(len/2-.3)-.08,0,sz*(D/2-.3)-.08,sx*(len/2-.3)+.08,.25,sz*(D/2-.3)+.08,wl);
  const r=rectOf(cx,cz,rot,len,D);solid(r[0],r[1],r[2],r[3],b,b+1.6);}
function chair(p,cx,cz,rot,b){const g=grp(p,cx,b,cz,rot),wl=M(C.walnut);
  box(g,-.75,1.4,-.75,.75,1.55,.75,wl);box(g,-.7,1.55,-.7,.7,1.7,.7,M(0xE7DCCB));box(g,-.75,1.55,-.8,.75,3.0,-.65,wl);
  for(const sx of[-1,1])for(const sz of[-1,1])box(g,sx*.62-.06,0,sz*.62-.06,sx*.62+.06,1.4,sz*.62+.06,wl);}
function wc(p,cx,cz,rot,b){const g=grp(p,cx,b,cz,rot),w=M(0xFAFAF8);box(g,-.75,1.2,-1.0,.75,2.8,-.6,w);cyl(g,0,.7,.1,.6,1.4,w,.42);box(g,-.4,0,-.6,.4,1.2,0,w);cyl(g,0,1.42,.1,.62,.06,M(0xEDEDEA));}
function vanity(p,x0,z0,x1,z1,b){box(p,x0,b+.4,z0,x1,b+2.6,z1,M(C.walnut));box(p,x0-.05,b+2.6,z0-.05,x1+.05,b+2.75,z1+.05,M(C.quartz));cyl(p,(x0+x1)/2,b+2.95,(z0+z1)/2,.6,.4,M(0xFFFFFF),.45);solid(x0,z0,x1,z1,b,b+2.8);}
function mirror(p,x0,z0,x1,z1,y0,y1){box(p,x0,y0,z0,x1,y1,z1,M(0xB9C9D1));}
function counter(p,x0,z0,x1,z1,b,h=2.85){box(p,x0,b,z0,x1,b+.3,z1,M(0x3C2E24));box(p,x0,b+.3,z0,x1,b+h-.12,z1,M(C.walnut));box(p,x0-.05,b+h-.12,z0-.05,x1+.05,b+h,z1+.05,M(C.quartz));solid(x0,z0,x1,z1,b,b+h);}
function wardrobe(p,x0,z0,x1,z1,b,h=8,c=0xE6DBCB){box(p,x0,b,z0,x1,b+h,z1,M(c));const ax=(x1-x0)>(z1-z0),n=Math.max(2,Math.round((ax?x1-x0:z1-z0)/2));for(let i=1;i<n;i++){const t=(ax?x0:z0)+i*(ax?x1-x0:z1-z0)/n;ax?box(p,t-.02,b+.1,z0-.02,t+.02,b+h-.1,z1+.02,M(0xB8A890)):box(p,x0-.02,b+.1,t-.02,x1+.02,b+h-.1,t+.02,M(0xB8A890));}solid(x0,z0,x1,z1,b,b+h);}
function plant(p,x,z,b,s=1){cyl(p,x,b+.8*s,z,.55*s,1.6*s,M(C.pot),.4*s);sph(p,x,b+2.3*s,z,.9*s,M(C.green));sph(p,x+.4*s,b+2.9*s,z-.2*s,.6*s,M(0x7E9A66));sph(p,x-.35*s,b+2.8*s,z+.3*s,.55*s,M(0x5F7C4E));}
function pendant(p,x,z,y){rod(p,new THREE.Vector3(x,y,z),new THREE.Vector3(x,y-1.3,z),.02,M(0x888888));const m=glowM(0xFFF6E8);[[0,0,0,.5],[.4,.1,.2,.38],[-.35,.05,.25,.36],[.1,-.1,-.4,.38],[-.2,.25,-.25,.32],[.3,.3,-.15,.3]].forEach(([a,b2,c,r])=>sph(p,x+a,y-1.8+b2,z+c,r,m));}
function car(p,x0,z0,x1,z1,col){const w=x1-x0,cx=(x0+x1)/2;box(p,x0+.2,.7,z0+.3,x1-.2,2.5,z1-.3,M(col));box(p,x0+.6,2.5,z0+3.6,x1-.6,4.0,z1-4.2,M(0x3E4A52));for(const zz of[z0+2.8,z1-2.8])for(const xx of[x0+.35,x1-.35]){const t=cyl(p,xx,1.05,zz,1.05,.6,M(0x1d1d1d));t.rotation.z=Math.PI/2;}solid(x0,z0,x1,z1,0,4);}

/* ---------- stairs (dog-leg, 9 + 9 risers per floor) ---------- */
const RISE=10/18,XS=16.4,XE=23.75,T=(XE-XS)/8;
function stairs(p,b,isGround){const wh=M(0xF8F6F2),wd=M(0x8E5B35),str=M(0xF2EFEA),rail=M(C.walnut),post=M(0x4a3a2e),lamp=glowM(0xFFE6BC);
  /* flight A: white risers, walnut treads */
  for(let i=1;i<=8;i++){const x0=XE-i*T,x1=XE-(i-1)*T,top=b+i*RISE;box(p,x0,isGround?b:top-1.5,20.1,x1,top-.13,23.5,wh);box(p,x0,top-.13,20.1,x1+.1,top,23.5,wd);surf.push({x0,z0:20.1,x1,z1:23.5,top});
    box(p,(x0+x1)/2-.18,top+.55,23.42,(x0+x1)/2+.18,top+.73,23.47,lamp);}
  /* landing */
  box(p,12.75,isGround?b:b+5-.9,16.75,XS,b+5-.13,23.5,wh);box(p,12.75,b+5-.13,16.75,XS+.1,b+5,23.5,wd);surf.push({x0:12.75,z0:16.75,x1:XS,z1:23.5,top:b+5});
  /* flight B: open risers, walnut treads on white stringers */
  for(let i=1;i<=8;i++){const x0=XS+(i-1)*T,x1=XS+i*T,top=b+5+i*RISE;box(p,x0-.06,top-.15,17.0,x1+.02,top,19.95,wd);surf.push({x0,z0:16.75,x1,z1:20.1,top});solid(x0,16.75,x1,20.1,top-.15,top);
    box(p,(x0+x1)/2-.18,top+.55,16.77,(x0+x1)/2+.18,top+.73,16.83,lamp);}
  const sl=Math.atan2(5,XE-XS),sL=Math.hypot(XE-XS,5)+.6;for(const z of[16.8,19.95]){const o=box(p,-sL/2,-.45,z,sL/2,.45,z+.2,str);o.position.set((XS+XE)/2,b+7.5-.5,z+.1);o.rotation.z=sl;}
  /* handrails on the walls */
  rod(p,new THREE.Vector3(XE+.3,b+3,23.38),new THREE.Vector3(XS,b+8,23.38),.08,rail);rod(p,new THREE.Vector3(XE+.3,b,23.38),new THREE.Vector3(XE+.3,b+3,23.38),.08,rail);
  rod(p,new THREE.Vector3(12.88,b+8,23.38),new THREE.Vector3(12.88,b+8,16.88),.08,rail);rod(p,new THREE.Vector3(XS,b+8,16.88),new THREE.Vector3(XE,b+13,16.88),.08,rail);
  paint(p,12.75,23.46,XE,23.5,b,b+10,0xF6F3EE);paint(p,12.75,16.75,XE,16.79,b,b+10,0xF6F3EE);
  if(isGround){/* stepped display platform under the upper flight */
    for(let k=1;k<=4;k++){const x0=XE-2*k*T,x1=XE-2*(k-1)*T,top=b+2*k*RISE;box(p,x0,b,16.75,x1,top-.13,20.1,wh);box(p,x0,top-.13,16.75,x1+.1,top,20.2,wd);surf.push({x0,z0:16.75,x1,z1:20.1,top});}
    const t1=b+2*RISE,t2=b+4*RISE,t3=b+6*RISE,cr=M(0xF1EBE0);
    cyl(p,23.2,t1+.55,17.6,.3,1.1,cr,.22);sph(p,22.6,t1+.4,18.5,.42,cr);cyl(p,23.1,t1+.8,19.4,.25,1.6,cr,.2);
    for(const z of[17.7,19.2]){cyl(p,21.0,t2+.7,z,.38,1.4,M(0xC9A55C),.38);cyl(p,21.0,t2+.6,z,.3,1.0,lamp,.3);}
    cyl(p,19.2,t3+.3,18.4,.9,.5,M(0x8A5A36),.5);cyl(p,17.3,b+8*RISE+.15,18.4,.8,.25,M(0x2b2522),.6);}
  else{solid(XS,20.0,XE,20.2,b,b+11);
    for(let i=0;i<=8;i++){const x=XE-i*T-T/2*(i?1:0);const y=b+i*RISE;box(p,x-.04,y,20.07,x+.04,y+3,20.13,post);}
    rod(p,new THREE.Vector3(XE,b+3,20.1),new THREE.Vector3(XS,b+8,20.1),.07,rail);}}
function louvres(p,x,z0,z1,y0,y1){const m=M(0x3a2c22);box(p,x-.08,y0,z0,x+.02,y1,z0+.12,m);box(p,x-.08,y0,z1-.12,x+.02,y1,z1,m);for(let y=y0+.15;y<y1-.1;y+=.32)box(p,x-.1,y,z0,x+.04,y+.13,z1,m);}


const {L0,L1,L2,H}=data.levels;
function buildElectrical() {
const EL=new THREE.Group(),WI=new THREE.Group(),LB=new THREE.Group(),HA=new THREE.Group();G[0].add(EL);EL.add(WI,LB,HA);
const CC={light:0xE8A33A,fan:0x2F6FD6,power:0xD23B3B,feed:0x2E9E5B};
const CEIL=L1-.5,WY=CEIL-.18,EB=L0;
const FACE={s:0,e:Math.PI/2,n:Math.PI,w:-Math.PI/2},NRM={s:[0,1],e:[1,0],n:[0,-1],w:[-1,0]};

const PTS=data.electrical.points.map(p=>[p.id,p.type,p.x,p.z,p.height,p.face,p.label]);
const LINKS=data.electrical.links.map(l=>[l.from,l.to,l.circuit]);
const P2={};const wM=c=>new THREE.MeshBasicMaterial({color:c});
const plateM=M(0xFAF8F4),keyM=M(0xE9E4DB),brass=M(0xB8935A),greyM=M(0x8A8F94),darkM=M(0x2A2725),glowW=glowM(0xFFF1D6);
function ringTex(){return tex(128,128,(g)=>{g.strokeStyle='#fff';g.lineWidth=10;g.beginPath();g.arc(64,64,50,0,7);g.stroke();});}
const RT=ringTex();
function label(text,x,y,z){const c=document.createElement('canvas'),g=c.getContext('2d');g.font='600 40px Hanken Grotesk, sans-serif';const w=Math.ceil(g.measureText(text).width)+36;c.width=w;c.height=64;
 g.font='600 40px Hanken Grotesk, sans-serif';g.fillStyle='rgba(43,36,32,.86)';g.beginPath();g.roundRect(0,0,w,64,18);g.fill();g.fillStyle='#fff';g.textBaseline='middle';g.fillText(text,18,34);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(w/64*.42,.42,1);s.position.set(x,y,z);s.renderOrder=10;s.userData.at=[x,z];LB.add(s);}
const fans=[],halos=[];
for(const [id,t,x,z,h,f,name] of PTS){
 const n=f?NRM[f]:[0,0],px=x+n[0]*.03,pz=z+n[1]*.03,py=f?EB+h:CEIL;
 const top=f?new THREE.Vector3(x+n[0]*.07,WY,z+n[1]*.07):new THREE.Vector3(x,WY,z);
 P2[id]={p:new THREE.Vector3(px,py,pz),top,f,t};
 const g=f?grp(EL,px,py,pz,FACE[f]):null;let col=CC.light;
 if(t==='sw'){box(g,-.3,-.42,0,.3,.42,.05,plateM);for(let i=0;i<4;i++){const xx=-.18+i*.12;box(g,xx-.045,-.05,.05,xx+.045,.2,.08,keyM);}box(g,-.2,-.32,.05,.2,-.14,.07,keyM);box(g,-.3,-.44,-.005,.3,-.42,.06,brass);col=CC.feed;}
 else if(t==='so'){box(g,-.38,-.22,0,.38,.22,.05,plateM);for(const xx of[-.18,.18]){box(g,xx-.05,-.02,.05,xx+.05,.12,.07,darkM);box(g,xx-.09,-.13,.05,xx-.04,-.06,.07,darkM);box(g,xx+.04,-.13,.05,xx+.09,-.06,.07,darkM);}col=CC.power;}
 else if(t==='cl'){cyl(EL,x,CEIL-.03,z,.42,.06,brass);cyl(EL,x,CEIL-.08,z,.34,.06,glowW);}
 else if(t==='fan'){rod(EL,new THREE.Vector3(x,CEIL,z),new THREE.Vector3(x,CEIL-1.1,z),.06,brass);cyl(EL,x,CEIL-.06,z,.28,.12,brass);cyl(EL,x,CEIL-1.2,z,.36,.32,M(0x3A2C22));cyl(EL,x,CEIL-1.42,z,.22,.1,glowW);
   const r=new THREE.Group();r.position.set(x,CEIL-1.22,z);EL.add(r);for(let k=0;k<3;k++){const b=new THREE.Group();b.rotation.y=k*2*Math.PI/3;r.add(b);box(b,.3,-.03,-.24,2.15,.02,.24,M(C.walnut));box(b,.25,-.06,-.08,.55,.04,.08,brass);}fans.push(r);col=CC.fan;}
 else if(t==='wl'){box(g,-.9,-.13,0,.9,.13,.07,brass);box(g,-.82,-.08,.07,.82,.08,.14,glowW);}
 else if(t==='xl'){box(g,-.2,-.3,0,.2,.3,.25,darkM);box(g,-.14,-.22,.25,.14,.22,.27,glowW);}
 else if(t==='ac'){box(g,-1.45,-.48,0,1.45,.48,.72,M(0xF7F7F5));box(g,-1.3,-.46,.72,1.3,-.38,.74,M(0x555555));box(g,1.0,.25,.72,1.15,.3,.74,glowM(0x6fd3ff));col=CC.power;}
 else if(t==='ex'){box(g,-.5,-.5,0,.5,.5,.14,M(0xEDEDEA));for(let k=-3;k<=3;k++)box(g,-.42,k*.12-.025,.14,.42,k*.12+.025,.17,M(0xBDBDBD));col=CC.fan;}
 else if(t==='wh'){const c=cyl(g,0,0,.62,.55,1.7,M(0xF7F7F5));c.rotation.z=Math.PI/2;box(g,.3,-.25,1.1,.5,-.05,1.18,glowM(0xff6b4a));col=CC.power;}
 else if(t==='bell'){box(g,-.15,-.22,0,.15,.22,.05,plateM);cyl(g,0,0,.07,.07,.05,brass).rotation.x=Math.PI/2;col=CC.feed;}
 else if(t==='panel'){box(g,-.6,-.9,0,.6,.9,.35,greyM);box(g,-.45,.1,.35,.45,.7,.37,M(0x1c2a33));col=CC.feed;}
 else if(t==='db'){box(g,-.55,-.7,0,.55,.7,.28,greyM);box(g,-.45,-.55,.28,.45,.55,.3,M(0xd9d9d6));col=CC.feed;}
 if(t!=='tgt'){label(name+(f&&t!=='xl'&&t!=='wl'?` · ${h} ft`:''),px+n[0]*.5,(f?py:CEIL-(t==='fan'?1.9:.5))+.75,pz+n[1]*.5);
   const s=new THREE.Sprite(new THREE.SpriteMaterial({map:RT,color:col,transparent:true,opacity:.85,depthWrite:false}));s.position.set(px+n[0]*.12,f?py:CEIL-(t==='fan'?1.25:.12),pz+n[1]*.12);const sc=t==='fan'?2.4:t==='ac'?2.6:1.2;s.scale.set(sc,sc,1);s.userData.s=sc;HA.add(s);halos.push(s);}
}
for(const [a,list,c] of LINKS){const A=P2[a],m=wM(CC[c]);for(const b of list){const B=P2[b];const pts=[A.p,A.top,B.top];if(B.f)pts.push(B.p);
 for(let i=0;i<pts.length-1;i++)if(pts[i].distanceTo(pts[i+1])>.02)rod(WI,pts[i],pts[i+1],c==='feed'?.055:.045,m);}}
const ECOUNT={sw:0,so:0,cl:0,fan:0,wl:0,xl:0,ac:0,ex:0,wh:0};PTS.forEach(p=>{if(p[1] in ECOUNT)ECOUNT[p[1]]++;});
WI.visible=LB.visible=HA.visible=false;


return {EL,WI,LB,HA,fans,halos,ECOUNT};
}
return {G,SITE,FG,coll,surf,C,buildElectrical,
  builders: { box, cyl, sph, rod, plane, wall, slab, paint, slats, louvres, grp, bed, nightstand, sofa, chair, wc, vanity, mirror, counter, wardrobe, plant, pendant, car, stairs, solid },
  textures: { oakT, tileT, paverT, roofT, rugT, rug2T }, materials: {M,MW,glassM,glowM},
  allMaterials:()=>Object.values(mc)};
}
