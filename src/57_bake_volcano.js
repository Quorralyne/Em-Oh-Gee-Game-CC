// ───────────────────────── stage "volcano" (race 2, stage 3): lighting, backdrop bake, lava shaders ─────────────────────────
// Black lava fields at dusk: a smoking cone on the horizon lights the ash clouds from below, lava runs down its flank,
// a lava river follows the course on the left, glowing cracks vein the ground, embers and ash drift in the air.
// Everything here is data + GLSL strings + two small functions; nothing runs at load until the integrator registers it
// (see the wiring notes at the bottom of this file).
const BIO_VOLCANO = {
  id: 'volcano', icon: '🌋',
  // a blood-orange sun low through the ash, ahead-left; cold violet sky fill, hot orange bounce from the ground
  sun: sdir(-34, 8), sunC: [1.55, 0.52, 0.21], ambS: [0.085, 0.095, 0.175], ambG: [0.150, 0.052, 0.026], fog: [0.0058, 0.045], exp: 1.32, shadow: [0.50, 0.44, 0.50], disc: [0.99986, 9],
  tSide: [27, 96], tAmp: [5, 15, 1.2], tSea: [-16, 0.14], tRip: [0.9, 1, 2.6],
  // packed grey ash track through black, glassy basalt
  cTrack: [0.170, 0.168, 0.176], cTrack2: [0.108, 0.106, 0.114], cGnd: [0.040, 0.036, 0.040], cGnd2: [0.082, 0.068, 0.062], cRock: [0.058, 0.052, 0.056], wetH: -99, snow: 0, grass: 0, dustC: [0.34, 0.30, 0.29],
  // live clouds (70_render SKY_FS): cover, scale, softness · lit / shaded colour — a thin drifting ash veil over the baked deck
  cl: [0.50, 1.1, 0.17, 0], clL: [0.17, 0.055, 0.036], clS: [0.022, 0.017, 0.024],
  // the "water" plane of this stage is molten: river in the trench left of the course, fissures across the track for the gap obstacle
  seaOpen: 0, waterY: -0.55, wShal: [1.0, 0.085, 0.009], wDeep: [0.55, 0.030, 0.004],
  // ── new, optional fields (ignored by code that does not know them) ──
  lava: 1,                       // draw the water plane with LAVA_FS and add lavaCracks() to the terrain
  lamp: [2.6, 24, -7.7, 2.5],    // fire braziers: intensity, spacing along z, x, height (same roles as the railway lamps' uLamp)
  railTint: [0.13, 0.11, 0.11],  // tint for the shared 'rail' fence posts
  ambient: (dt) => volcanoAmbientFx(dt)
};
// HUD-side table entry (same shape as BI[] in 10_core.js)
const BI_VOLCANO = { icon: '🌋', skyT: [38, 22, 44], skyB: [226, 92, 40], far: [36, 26, 34], far2: [70, 40, 40], haze: [150, 70, 48],
  track: [112, 100, 96], ground: [46, 40, 44], dark: [28, 24, 28], dust: '#8f8580', cloud: 0.6,
  mid: ['🌋', '🪨', '🌋', '🔥', '🪨', '🌋'], near: ['🪨', '🔥', '🪨', '♨️', '🪨'], fg: ['🪨', '🔥', '🪨', '♨️', '🪨', '🔥'] };

// ── backdrop: a complete, self-contained panorama bake shader (same uniforms, projection and output encoding as BAKE_FS) ──
const BAKE_FS_VOLCANO = PANO_GLSL + `
uniform sampler2D uN; uniform vec3 uSun, uSunC, uAmbS; uniform vec2 uRes;
in vec2 vUV; out vec4 o;
const vec2 VC=vec2(1500.,-6600.); const float VH=1880.;   // the cone: centre (x,z) and summit height, metres
const vec3 LAVA=vec3(4.,1.15,.10), EMBER=vec3(2.6,.34,.03);
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 N(vec2 p){ return texture(uN,p); }
vec4 Nh(vec2 p){ p=p*512.+.5; vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uN,(i+f-.5)/512.,0.); }
vec3 craterDir(){ return normalize(vec3(VC.x,VH+250.,VC.y)); }
vec3 skyCol(vec3 d){
  float y=max(d.y,0.), mu=max(dot(d,uSun),0.), mv=max(dot(d,craterDir()),0.);
  vec3 c=mix(vec3(.010,.012,.034),vec3(.060,.040,.075),pow(1.-y,2.5)); c=mix(c,vec3(.095,.044,.046),pow(1.-y,7.));
  c+=vec3(1.9,.50,.13)*(.035*pow(mu,3.)+.20*pow(mu,14.)+.9*pow(mu,160.))*pow(1.-y,2.);   // what is left of the sunset
  c+=vec3(1.5,.36,.06)*(.025*pow(mv,5.)+.16*pow(mv,36.)+.45*pow(mv,300.));               // the crater's glow in the haze
  return c;
}
vec3 hazeC(vec3 d){ vec3 h=normalize(vec3(d.x,0.,d.z)); return skyCol(normalize(vec3(h.x,.03,h.z)))*.86+vec3(.012,.006,.004); }
// ── terrain (metres; camera at the origin looking down -z) ──
float H0(vec2 p){
  vec2 q=p-VC; float r=length(q);
  float gul=(Nh(p/2300.+.17).g-.45)*.30+(Nh(p/640.).b-.5)*.10;
  float cone=VH*pow(max(1.-r/5400.,0.),2.4)*(1.+gul*smoothstep(150.,1800.,r)); cone-=150.*smoothstep(330.,90.,r);
  vec2 q2=p-vec2(-3300.,-5200.); float c2=520.*pow(max(1.-length(q2)/1500.,0.),1.6)-70.*smoothstep(170.,60.,length(q2)); // an old cinder cone
  float m=smoothstep(380.,1700.,abs(p.x-260.*sin(p.y/2100.)));
  float rg=Nh(p/4100.+.31).g, n2=Nh(p/880.).b;
  float ridges=m*(pow(rg,1.5)*560.+n2*110.*rg)+smoothstep(5000.,13000.,-p.y)*Nh(p/9000.+.6).g*650.;
  return max(max(cone,c2),ridges)+(Nh(p/420.).r-.5)*26.;
}
float H(vec2 p){ float h=H0(p); return h>0.?h*smoothstep(430.,1300.,length(p)):h; }
vec3 nrm(vec2 p,float e){ return normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),2.*e,H(p-vec2(0.,e))-H(p+vec2(0.,e)))); }
float shadow(vec3 p){
  float s=1., t=14.;
  for(int i=0;i<14;i++){ vec3 q=p+uSun*t; float h=q.y-H(q.xz); s=min(s,10.*h/t); if(s<0.02) break; t+=max(h*.6,t*.3); }
  return clamp(s,0.,1.);
}
// molten rock on the ground: xyz emitted light
vec3 lavaAt(vec3 p){
  vec2 q=p.xz-VC; float r=length(q), a=atan(q.x,q.y);
  float crust=.35+1.1*N(p.xz/95.).a*N(p.xz/31.+.4).r*2.;
  float heat=0., halo=0.;
  for(int i=0;i<4;i++){
    float fi=float(i);
    float a0=-.62+fi*.37+.10*sin(fi*7.3);                    // streams fan out over the flank that faces the course
    float da=a-a0-.10*sin(r/(360.+70.*fi)+fi*2.1)-.16*(Nh(p.xz/1700.+fi*.13).r-.5);
    float rm=2300.+1500.*fract(fi*.618+.3);                   // how far down each one has run
    float w=(22.+70.*smoothstep(200.,3000.,r)*(.6+.8*fract(fi*.37)))/max(r,120.);
    float along=smoothstep(rm,rm*.55,r)*smoothstep(120.,260.,r);
    heat=max(heat,smoothstep(w,w*.25,abs(da))*along*mix(1.,.42,r/rm));
    halo=max(halo,smoothstep(w*5.,w,abs(da))*along);
  }
  heat=max(heat,smoothstep(300.,170.,r)*.9);                  // the crater's lake and rim
  vec3 c=mix(EMBER,LAVA,smoothstep(.25,.9,heat*crust))*heat*crust+EMBER*halo*.07;
  // scattered skylights and dribbles on the old flows of the side ridges
  float sp=smoothstep(.68,.80,N(p.xz/760.+.23).a)*smoothstep(.52,.74,N(p.xz/83.).r)*smoothstep(700.,1500.,abs(p.x));
  c+=mix(EMBER,LAVA,.35)*sp*.75;
  return c;
}
vec3 shadeLand(vec3 p, vec3 d, float t){
  vec3 n=nrm(p.xz,max(1.5,t*.0015)); float sh=shadow(p+n*2.5), nl=max(dot(n,uSun),0.);
  float slope=1.-n.y, g=N(p.xz/41.).r, g2=N(p.xz/11.).a;
  vec3 al=mix(vec3(.030,.027,.030),vec3(.062,.052,.050),g); al=mix(al,vec3(.085,.075,.072),smoothstep(.10,.02,slope)*g2);   // ash settles on the flats
  al*=.75+.5*smoothstep(.3,.7,fract(p.y*.021+g*.6));                                                                         // old flow terraces
  vec3 Lc=vec3(VC.x,VH+320.,VC.y)-p; float dc=length(Lc); Lc/=dc;
  vec3 glow=vec3(3.4,.80,.12)*max(dot(n,Lc),0.)/(1.+dc*dc*8e-7);
  vec3 amb=uAmbS*(.35+.65*n.y)+vec3(.30,.09,.03)*(.25+.35*(1.-n.y));
  vec3 c=al*(uSunC*nl*sh*.9+amb+glow)+lavaAt(p);
  float f=1.-exp(-t*.00007*(1.+7.*exp(-p.y/300.))/(1.+max(d.y,0.)*4.));   // ground haze: the cone rises out of it
  return mix(c,hazeC(d),f);
}
// the eruption column: a billowing sheet in the vertical plane through the crater, leaning down-wind (to the left)
vec4 plume(vec3 ro, vec3 d){
  if(d.z>-.05) return vec4(0.);
  float tp=(VC.y-ro.z)/d.z; vec3 P=ro+d*tp;
  float v=P.y-(VH-120.), u=P.x-VC.x;
  if(v<0.||v>9000.) return vec4(0.);
  float cx=-.30*v-.00013*v*v, w=240.+.55*v+.00005*v*v;
  vec2 q=vec2(u-cx,v);
  float b=N(q/vec2(2600.,3400.)+vec2(.2,0.)).a*.55+N(q/vec2(900.,1100.)+.4).a*.30+N(q/330.).r*.15;
  float b2=N((q+vec2(0.,-240.))/vec2(2600.,3400.)+vec2(.2,0.)).a*.55+N((q+vec2(0.,-240.))/vec2(900.,1100.)+.4).a*.30+.075;
  float x=abs(u-cx)/w+(b-.5)*1.1;
  float dn=smoothstep(1.05,.45,x)*smoothstep(0.,160.,v)*smoothstep(9000.,4200.,v);
  float under=clamp((b-b2)*5.+.5,0.,1.);                       // billows seen from below
  float g=exp(-v/420.)+.16*exp(-v/1700.);
  vec3 c=vec3(.026,.021,.026)*(.6+.8*b)+vec3(3.2,.70,.09)*g*(.2+.8*under*under);
  c+=vec3(.30,.09,.045)*smoothstep(.1,.9,x)*step(u-cx,0.)*.5*exp(-v/5200.);   // last sun on the down-wind edge
  float f=1.-exp(-tp*.00009/(1.+max(d.y,0.)*12.));
  return vec4(mix(c,hazeC(d),f*.7),dn);
}
// a static ash deck, lit from below around the cone (the live cloud layer drifts over what this leaves visible)
vec4 ashDeck(vec3 d){
  if(d.y<.004) return vec4(0.);
  vec2 b=d.xz/(d.y+.13); vec3 Pc=d*(3400./(d.y+.13));
  float n=N(b*.052+.31).a*.58+N(b*.13+.5).r*.28+N(b*.37).b*.14;
  float n2=N(b*.052+.31+normalize(VC-Pc.xz)*.012).a*.58+N(b*.13+.5).r*.28+.07;
  float dn=smoothstep(.455,.60,n)*smoothstep(.0,.07,d.y);
  float gd=length(Pc.xz-VC), g=exp(-gd/2100.)+.035*exp(-gd/8000.);
  float under=clamp((n-n2)*6.+.5,0.,1.), mu=max(dot(d,uSun),0.);
  vec3 c=vec3(.020,.017,.026)+vec3(1.7,.36,.05)*g*(.12+.88*under)+vec3(.34,.085,.03)*pow(mu,5.)*pow(1.-d.y,3.)*(.2+.8*under);
  return vec4(c,dn);
}
void main(){
  vec3 d=panoDir(vUV), ro=vec3(0.,4.,0.);
  float vis=1.; vec3 col=skyCol(d);
  vec4 ad=ashDeck(d); col=mix(col,ad.rgb,ad.a*.94); vis*=1.-ad.a*.72;
  float t=420., lt=t; bool hit=false;
  for(int i=0;i<150;i++){
    vec3 p=ro+d*t; float h=p.y-H(p.xz);
    if(h<0.){ hit=true; break; }
    lt=t; t+=max(h*.30,t*.011)+.4; if(t>30000.||(d.y>0.&&p.y>2300.)) break;
  }
  if(hit){ float a=lt, b=t; for(int i=0;i<7;i++){ float m=(a+b)*.5; vec3 p=ro+d*m; if(p.y-H(p.xz)<0.) b=m; else a=m; } t=(a+b)*.5; }
  vec4 pl=plume(ro,d); float tpl=d.z<-.05?(VC.y-ro.z)/d.z:1e9;
  if(!hit||t>tpl){ col=mix(col,pl.rgb,pl.a); vis*=1.-pl.a; }
  vec3 hz=hazeC(d); float mist=smoothstep(.11,.0,d.y);
  if(hit){ vec3 p=ro+d*t; col=shadeLand(vec3(p.x,H(p.xz),p.z),d,t); col=mix(col,hz,mist); vis=0.; }
  else if(d.y<0.){ col=hz; vis=0.; }
  else col=mix(col,hz,mist*.8);
  col+=(hash(gl_FragCoord.xy)-.5)*.004*(.1+col);
  vec3 e=sqrt(clamp(col,0.,4.)/4.);
  e+=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  o=vec4(e,vis);
}`;

// ── molten "water": drop-in fragment shader for the water plane: mkProg('lava', WATER_VS, lavaFS()); same uniforms as WATER_FS ──
// river mode (uEdge.w<.5): crust plates drifting down-stream, bright where they tear; fissure mode (uEdge.w>.5): a jagged-edged (discard) pool across the track, drawn UNBLENDED with alpha (= bloom weight) writes on
const LAVA_FS_BODY = `in vec3 vP; in vec4 vFog; uniform sampler2D uDet; uniform vec3 uCam, uShal, uDeep, uSand; uniform vec4 uEdge, uShore; uniform float uTime; out vec4 o;
void main(){
  bool fis=uEdge.w>.5;
  vec2 fl=fis?vec2(uTime*.16,0.):vec2(0.,uTime*.5);                  // the river runs towards the camera, a fissure wells sideways
  vec2 uv=vP.xz+fl;
  float a=texture(uDet,uv*.045).a, b=texture(uDet,uv*.13+vec2(.31,.17)+fl*.02).a, g=texture(uDet,uv*.61).r, st=texture(uDet,vP.xz*.21).a;
  float plates=abs(a-b);                                             // isolines between two drifting fields = tears in the crust
  float tear=smoothstep(.070,.0,plates)+.30*smoothstep(.20,.0,plates);
  float heat=clamp(tear*(.6+.7*g)+.20*a+.04*sin(uTime*1.3+a*19.),0.,1.3);
  float edge=1.;
  if(fis){ float ed=uEdge.y-abs(vP.z-uEdge.x)+(st-.5)*1.5+(g-.5)*.25; if(ed<0.) discard; edge=smoothstep(.0,uEdge.z*.9,ed); heat=heat*.9+.12*edge; }
  else { float sh=uShore.x-vP.x; edge=smoothstep(-.6,3.2,sh+(b-.5)*2.5)*smoothstep(-.5,3.,17.5-sh+(a-.5)*2.5); heat+=.16*smoothstep(3.,8.,sh)*smoothstep(16.,11.,sh); }   // the middle of the channel runs fastest and hottest
  heat*=.2+.8*edge;
  vec3 crust=(fis?uSand*.55:uSand*1.1)*(.5+.9*g)*(.35+.65*edge);
  vec3 hot=mix(uDeep*1.2,uShal*2.0,smoothstep(.18,.80,heat)); hot=mix(hot,vec3(3.4,.85,.10),smoothstep(.80,1.2,heat));
  vec3 c=mix(crust,hot,smoothstep(.20,.46,heat));
  c+=uDeep*.5*(1.-edge)*smoothstep(.0,.25,edge);                     // the rim glows where the melt meets it
  c=mix(c,vFog.rgb,vFog.a*.55);
  o=vec4(tonemap(c),bloomW(c)*.8);
}`;
const lavaFS = () => G_TONE + LAVA_FS_BODY; // G_TONE lives in 70_render.js: build the source when the programs are made

// ── glowing cracks in the lava field: one function for TERR_FS (uses its uDet + uTime; call before the fog mix) ──
// P world position, tm track mask (1 on the course), k strength (BIO.lava of the blended biomes, 0 elsewhere)
const VOLC_TERR_GLSL = `
vec3 lavaCracks(vec3 P, float tm, float k){
  if(k<.01) return vec3(0.);
  float a=texture(uDet,P.xz*.0190).a, b=texture(uDet,P.xz*.0530+vec2(.37,.11)).a, m=texture(uDet,P.xz*.0061+vec2(.5,.2)).a, g=texture(uDet,P.xz*.33).r;
  float v=abs(a-b)+(g-.5)*.012;
  float zone=smoothstep(.40,.62,m)*(1.-tm*.93)*smoothstep(4.6,7.4,abs(P.x+.75))*smoothstep(7.,2.,P.y);
  float line=smoothstep(.030,.004,v), halo=smoothstep(.16,.0,v);
  float pulse=.72+.28*sin(uTime*.9+a*23.+P.z*.05);
  vec3 c=(mix(vec3(2.8,.34,.03),vec3(7.,2.6,.45),line*line)*line+vec3(.55,.07,.01)*halo*halo)*zone*pulse;
  c+=vec3(.55,.075,.008)*smoothstep(-.1,-1.3,P.y)*(.35+.65*g);        // the trench walls above the river glow
  return c*k;
}
`;

// ── ash, embers, steam (uses the shared particle pool; call once per frame while this stage is on screen) ──
const VOLC_VENTS = []; // [x, y, z] of steam vents / hornitos, filled by propsVolcano(), sorted by z descending
let volcFxT = 0, volcVentI = 0;
const VOLC_EMBER = [[1, 0.34, 0.05], [1, 0.50, 0.10], [0.9, 0.20, 0.03]], VOLC_ASH = [0.30, 0.27, 0.27], VOLC_STEAM = [0.62, 0.56, 0.54];
function volcanoAmbientFx(dt) {
  if (state === 'paused' || dt <= 0) return;
  volcFxT += dt; let n = 0;
  while (volcFxT > 0.034 && n < 4) {
    volcFxT -= 0.034; n++;
    const q = Math.random(), x = cam.x + (Math.random() - 0.5) * 30, z = cam.z - 7 - Math.random() * 60;
    if (q < 0.62) part3(1, x, 0.1 + Math.random() * 5.5, z, -0.8 - Math.random() * 1.6, 0.5 + Math.random() * 1.6, (Math.random() - 0.5) * 1.2, 1.3 + Math.random() * 1.6, 0.018 + Math.random() * 0.030, VOLC_EMBER[(Math.random() * 3) | 0], 0.9, -0.25, 0); // embers rise on the heat
    else part3(3, x, 2.5 + Math.random() * 6, z, -1.2 - Math.random() * 1.2, -0.5 - Math.random() * 0.7, (Math.random() - 0.5) * 0.8, 2.6, 0.022 + Math.random() * 0.03, VOLC_ASH, 0.75, 0.05, 0);                                                         // ash sifts down
  }
  if (volcFxT > 0.2) volcFxT = 0;
  // steam from the nearest vents ahead
  const V = VOLC_VENTS; if (!V.length) return;
  while (volcVentI < V.length && V[volcVentI][2] > cam.z - 6) volcVentI++;
  while (volcVentI > 0 && V[volcVentI - 1][2] <= cam.z - 6) volcVentI--;
  for (let i = volcVentI; i < V.length && i < volcVentI + 5; i++) {
    const v = V[i]; if (v[2] < cam.z - 110) break;
    if (Math.random() < dt * 5) part3(0, v[0] + (Math.random() - 0.5) * 0.4, v[1], v[2], -0.9 - Math.random() * 0.8, 2.2 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6, 2.6 + Math.random() * 1.2, 0.55 + Math.random() * 0.4, VOLC_STEAM, 0.26, -0.9, 1.5);
  }
}

// ───────────────────────── wiring (for the integrator; nothing above runs until these are done) ─────────────────────────
// build.sh      : add src/57_bake_volcano.js after src/55_bake.js and src/61_mesh_volcano.js after src/60_mesh.js.
// BIO / BI      : push BIO_VOLCANO into BIO (it already carries cl/clL/clS, seaOpen/waterY/wShal/wDeep, so skip the Object.assign
//                 blocks at the top of 70_render.js for it) and BI_VOLCANO into BI (then fill cTrack/cGround/... like the loop in 10_core.js).
// bake          : the stage has its own program: mkProg('bake.volcano', FSQ_VS, BAKE_FS_VOLCANO); same uniforms as BAKE_FS minus uB.
//                 In bakeStep(): useP(B === BIO_VOLCANO ? thatProgram : bakeP). One more panoTex entry.
// terrain       : in TERR_FS add VOLC_TERR_GLSL before main(), and before the final fog mix:
//                 vec3 lvc=lavaCracks(vP,tm,X.w); c+=lvc;   and add  +lvc*(1.-vFog.a)  inside the bloomW(...) of the output.
//                 In setTerrainUniforms(): 4th component of uXA / uXB = A.lava||0 / B.lava||0.
// lava plane    : PR.lava = mkProg('lava', WATER_VS, lavaFS()). River loop: u = useP(B.lava ? PR.lava : PR.water); setCommon(u); per biome.
//                 Gap loop: same program switch per gap, and for B.lava draw UNBLENDED with alpha writes on
//                 (gl.disable(gl.BLEND); gl.colorMask(true,true,true,true)), restoring blend + colorMask(…,false) afterwards.
// lamps         : LT.lamp / uLamp are hard-wired to stage 3: generalise to B.lamp = [intensity, spacing, x, height].
// ambient fx    : once per frame (where the rivals' dust is spawned): const ab = BIO[stageAt(R.p.x)]; if (ab.ambient) ab.ambient(dt);
// meshes/props  : see the end of 61_mesh_volcano.js.
