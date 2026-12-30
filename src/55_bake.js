// ───────────────────────── biome lighting + baked panoramas ─────────────────────────
// The far field (sky, clouds, mountains, sea horizon, night town) is ray-marched ONCE per biome at load into a
// panorama texture with a non-linear (centre/horizon weighted) projection; at run time it is one texture fetch.
const sdir = (az, el) => { az *= Math.PI / 180; el *= Math.PI / 180; return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; };
const BIO = [
  { // golden-hour desert canyon
    sun: sdir(-24, 13), sunC: [7.2, 3.9, 1.55], ambS: [0.36, 0.42, 0.62], ambG: [0.42, 0.26, 0.15], fog: [0.0019, 0.03], exp: 0.92, shadow: [0.42, 0.40, 0.52], disc: [0.99992, 60],
    tSide: [15, 52], tAmp: [15, 26, 0.9], tSea: [-999, 0], tRip: [0.55, 0.5, 2.2], // ripple strength, ripple uv stretch, glint
    cTrack: [0.70, 0.50, 0.31], cTrack2: [0.60, 0.40, 0.23], cGnd: [0.62, 0.33, 0.16], cGnd2: [0.46, 0.22, 0.10], cRock: [0.50, 0.23, 0.12], wetH: -99, snow: 0, grass: 0, dustC: [0.75, 0.55, 0.36]
  },
  { // alpine national park
    sun: sdir(38, 46), sunC: [3.5, 3.2, 2.75], ambS: [0.32, 0.44, 0.66], ambG: [0.13, 0.19, 0.08], fog: [0.0016, 0.012], exp: 1.0, shadow: [0.38, 0.46, 0.62], disc: [0.99994, 50],
    tSide: [22, 90], tAmp: [5, 16, 1.3], tSea: [-15, 0.16], tRip: [0.5, 1, 0],
    cTrack: [0.36, 0.27, 0.17], cTrack2: [0.28, 0.20, 0.12], cGnd: [0.075, 0.165, 0.035], cGnd2: [0.15, 0.22, 0.05], cRock: [0.26, 0.26, 0.25], wetH: -99, snow: 0, grass: 1, dustC: [0.50, 0.42, 0.30]
  },
  { // tropical beach
    sun: sdir(-38, 34), sunC: [3.7, 3.2, 2.5], ambS: [0.34, 0.50, 0.78], ambG: [0.36, 0.31, 0.22], fog: [0.0011, 0.02], exp: 0.84, shadow: [0.46, 0.52, 0.66], disc: [0.99994, 50],
    tSide: [9, 42], tAmp: [2.5, 7, 0.5], tSea: [-8.5, 0.085], tRip: [0.7, 0.3, 3.0],
    cTrack: [0.47, 0.35, 0.20], cTrack2: [0.37, 0.27, 0.15], cGnd: [0.56, 0.42, 0.25], cGnd2: [0.44, 0.33, 0.19], cRock: [0.20, 0.29, 0.09], wetH: 0.28, snow: 0, grass: 0.35, dustC: [0.50, 0.45, 0.36]
  },
  { // moonlit railway through a town
    sun: sdir(22, 27), sunC: [0.66, 0.84, 1.30], ambS: [0.075, 0.10, 0.20], ambG: [0.04, 0.043, 0.06], fog: [0.0030, 0.02], exp: 1.35, shadow: [0.50, 0.52, 0.62], disc: [0.99975, 26],
    tSide: [16, 60], tAmp: [1.5, 3, 0.25], tSea: [-999, 0], tRip: [0.45, 1, 0.0],
    cTrack: [0.22, 0.20, 0.19], cTrack2: [0.15, 0.14, 0.14], cGnd: [0.10, 0.15, 0.08], cGnd2: [0.16, 0.17, 0.12], cRock: [0.20, 0.20, 0.22], wetH: -99, snow: 0, grass: 0.5, dustC: [0.45, 0.45, 0.5]
  }
];
const PANO_GLSL = `
const float PY=1.3963, KY=1.6, KP=1.8, PP0=-0.06, PP1=1.2;
vec3 panoDir(vec2 uv){ float s=uv.x*2.-1.; float yaw=PY*sinh(KY*s)/sinh(KY); float pit=PP0+(PP1-PP0)*sinh(KP*uv.y)/sinh(KP); float cp=cos(pit); return vec3(sin(yaw)*cp, sin(pit), -cos(yaw)*cp); }
vec2 panoUV(vec3 d){ float yaw=atan(d.x,-d.z); float pit=asin(clamp(d.y,-1.,1.)); float s=asinh(clamp(yaw/PY,-1.,1.)*sinh(KY))/KY; float t=asinh(clamp((pit-PP0)/(PP1-PP0),0.,1.)*sinh(KP))/KP; return vec2(s*.5+.5,t); }
`;
const BAKE_FS = PANO_GLSL + `
uniform sampler2D uN; uniform int uB; uniform vec3 uSun, uSunC, uAmbS; uniform vec2 uRes;
in vec2 vUV; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 N(vec2 p){ return texture(uN,p); }
// height lookups: explicit LOD (we are inside a march loop) + quintic-smoothed texel interpolation (no bilinear facets)
vec4 Nh(vec2 p){ p=p*512.+.5; vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uN,(i+f-.5)/512.,0.); }
// ── sky ──
vec3 skyCol(vec3 d){
  float y=max(d.y,0.), mu=max(dot(d,uSun),0.); vec3 c;
  if(uB==0){ float t=pow(1.-y,6.); c=mix(vec3(.07,.17,.46),vec3(.62,.40,.46),pow(1.-y,2.2)); c=mix(c,vec3(1.25,.62,.24),t);
    c+=vec3(1.9,.80,.22)*(.40*pow(mu,4.)+1.1*pow(mu,30.)+3.*pow(mu,400.)); }
  else if(uB==1){ float t=pow(1.-y,5.); c=mix(vec3(.045,.17,.58),vec3(.50,.72,.98),t); c+=vec3(1.,.95,.85)*(.10*pow(mu,8.)+.5*pow(mu,90.)+2.5*pow(mu,900.)); }
  else if(uB==2){ float t=pow(1.-y,6.); c=mix(vec3(.03,.20,.66),vec3(.50,.80,1.0),t); c+=vec3(1.,.9,.7)*(.14*pow(mu,7.)+.6*pow(mu,80.)+2.5*pow(mu,800.)); }
  else { float t=pow(1.-y,3.); c=mix(vec3(.004,.008,.026),vec3(.028,.040,.090),t); c+=vec3(.22,.10,.03)*pow(1.-y,12.)*1.0; // sodium glow over the town
    c+=vec3(.5,.62,.9)*(.05*pow(mu,10.)+.22*pow(mu,90.)+.8*pow(mu,1200.)); }
  return c;
}
// layered clouds on a curved shell: returns premultiplied colour + alpha
vec4 clouds(vec3 d){
  if(d.y<0.004) return vec4(0.);
  float cover, sc, sharp; vec3 lit, shd;
  if(uB==0){ cover=.515; sc=.8; sharp=.16; lit=vec3(3.2,1.45,.55); shd=vec3(.55,.28,.32); }
  else if(uB==1){ cover=.515; sc=1.7; sharp=.06; lit=vec3(2.3,2.3,2.3); shd=vec3(.50,.58,.74); }
  else if(uB==2){ cover=.53; sc=1.5; sharp=.06; lit=vec3(2.4,2.35,2.25); shd=vec3(.52,.62,.80); }
  else { cover=.50; sc=1.3; sharp=.12; lit=vec3(.16,.20,.32); shd=vec3(.008,.011,.026); }
  vec2 b=d.xz/(d.y+.16)*sc; vec2 sd=normalize(uSun.xz+1e-4)*.05;
  vec4 acc=vec4(0.); float mu=max(dot(d,uSun),0.);
  for(int i=0;i<5;i++){
    float fi=float(i); vec2 p=b*(1.+.035*fi)+vec2(.13,.37)-sd*fi*.25;
    float n=N(p*.045).a*.58+N(p*.11+.5).r*.27+N(p*.31).b*.13+N(p*.83).a*.07;
    float n2=N((p+sd)*.045).a*.58+N((p+sd)*.11+.5).r*.27+N((p+sd)*.31).b*.13;
    float c0=cover+fi*.028;
    float dn=smoothstep(c0,c0+sharp,n);
    float li=clamp((n-n2)*7.+.30+fi*.17,0.,1.);
    vec3 c=mix(shd,lit,li)+lit*pow(mu,10.)*(1.-dn*.5)*.8;
    float a=dn*(.5+.1*fi);
    acc.rgb+=(1.-acc.a)*a*c; acc.a+=(1.-acc.a)*a;
  }
  float fade=smoothstep(.0,.07,d.y);
  return acc*fade;
}
vec3 sky(vec3 d, out float vis){ vec3 c=skyCol(d); vec4 cl=clouds(d); vis=1.-cl.a; return c*(1.-cl.a)+cl.rgb; }
// ── terrain height fields (metres; camera at origin looking down -z) ──
float H0(vec2 p){
  if(uB==0){
    float xc=p.x-420.*sin(p.y/2600.);
    float m=max(smoothstep(140.,620.,abs(xc)),smoothstep(2600.,5200.,-p.y));
    float n=Nh(p/5200.+.21).r, n2=Nh(p/1400.).b;
    float s=n*.72+n2*.28;
    float mesa=smoothstep(.485,.53,s), tal=smoothstep(.36,.50,s);
    return m*(mesa*(250.+90.*n2)+tal*95.+n2*45.+mesa*Nh(p/170.).g*22.)+(Nh(p/330.).r-.5)*14.*(1.-mesa);
  } else if(uB==1){
    float m=max(smoothstep(160.,2600.,abs(p.x+250.*sin(p.y/1900.))),smoothstep(3200.,9000.,-p.y));
    float rg=Nh(p/11000.+.4).g, n=Nh(p/4200.).r, dt=Nh(p/900.).g;
    float foot=smoothstep(90.,900.,abs(p.x))*Nh(p/1700.+.3).b*300.;
    return m*(pow(rg,1.35)*3100.+n*650.+dt*170.*rg)+foot+(Nh(p/400.).r-.5)*25.;
  } else if(uB==2){
    float cz=-10.-1500.*smoothstep(500.,5200.,-p.y);
    float dl=p.x-cz;
    float n=Nh(p/3600.+.11).r, n2=Nh(p/900.).b;
    float land=min(dl*.05,6.)+smoothstep(40.,1100.,dl)*(n*900.+n2*200.-90.);
    float isl=(smoothstep(.50,.66,Nh(p/5200.+vec2(.63,.2)).r)*(320.+500.*Nh(p/1600.).b)-18.)*step(dl,-600.);
    return dl>0.?land:max(dl*.03,isl);
  }
  float n=Nh(p/3800.).r; return smoothstep(250.,2500.,abs(p.x))*n*260.+smoothstep(3000.,7000.,-p.y)*n*200.;
}
float H(vec2 p){ float h=H0(p); return h>0.?h*smoothstep(430.,1300.,length(p)):h; }
// colour every near thing dissolves into: the sky at the horizon in that direction (the run-time fog samples it back from the bottom rows)
vec3 hazeC(vec3 d){ vec3 h=normalize(vec3(d.x,0.,d.z)); vec3 fc=skyCol(normalize(vec3(h.x,.035,h.z)))*(uB==3?1.6:.92); fc+=uSunC*.05*pow(max(dot(h,normalize(vec3(uSun.x,0.,uSun.z))),0.),8.); return fc; }
vec3 nrm(vec2 p,float e){ return normalize(vec3(H(p-vec2(e,0.))-H(p+vec2(e,0.)),2.*e,H(p-vec2(0.,e))-H(p+vec2(0.,e)))); }
float shadow(vec3 p){
  float s=1., t=12.;
  for(int i=0;i<18;i++){ vec3 q=p+uSun*t; float h=q.y-H(q.xz); s=min(s,10.*h/t); if(s<0.02) break; t+=max(h*.6,t*.25); }
  return clamp(s,0.,1.);
}
vec3 fogged(vec3 c, vec3 d, float t){
  float den=uB==0?.00016:uB==1?.000055:uB==2?.00006:.00025;
  float f=1.-exp(-t*den/(1.+max(d.y,0.)*14.));
  return mix(c,hazeC(d),f);
}
vec3 shadeLand(vec3 p, vec3 d, float t){
  vec3 n=nrm(p.xz,max(1.5,t*.0015)); float sh=shadow(p+n*2.), nl=max(dot(n,uSun),0.);
  float slope=1.-n.y; vec3 al; float h=p.y;
  float g=N(p.xz/37.).r, g2=N(p.xz/9.).a;
  if(uB==0){
    float band=N(vec2(h/160.+g*.05,.37)).b*.7+.3*sin(h*.11+g*3.)*.5+.25;
    vec3 rock=mix(vec3(.50,.20,.10),vec3(.78,.42,.22),clamp(band,0.,1.)); rock=mix(rock,vec3(.80,.58,.40),smoothstep(.62,.7,band)*.6);
    vec3 sand=mix(vec3(.66,.38,.19),vec3(.50,.26,.12),g);
    al=mix(sand,rock,smoothstep(.08,.3,slope)); al=mix(al,vec3(.20,.20,.10),smoothstep(.62,.7,g2)*(1.-smoothstep(.05,.2,slope))*.6);
  } else if(uB==1){
    vec3 rock=mix(vec3(.26,.26,.28),vec3(.40,.38,.36),g);
    vec3 forest=mix(vec3(.016,.042,.020),vec3(.040,.075,.026),g2)*(.45+1.0*N(p.xz/23.).r)*(.6+.8*N(p.xz/260.).b); vec3 meadow=mix(vec3(.050,.095,.026),vec3(.085,.12,.036),g);
    float tl=smoothstep(1050.,820.,h+g*260.);
    al=mix(rock,mix(meadow,forest,clamp(smoothstep(.015,.07,slope+g2*.06-.02)+smoothstep(20.,90.,h),0.,1.)),tl*(1.-smoothstep(.45,.62,slope)));
    float snow=smoothstep(1150.,1500.,h+g*420.-slope*900.); al=mix(al,vec3(.92,.94,.98),snow);
  } else if(uB==2){
    vec3 jungle=mix(vec3(.012,.05,.014),vec3(.045,.10,.022),g2)*(.5+1.0*N(p.xz/140.).r)*(.6+.8*N(p.xz/19.).a); vec3 sand=vec3(.80,.68,.48); vec3 cliff=mix(vec3(.34,.28,.22),vec3(.52,.46,.38),g);
    al=mix(sand,jungle,smoothstep(3.,14.,h+g*6.)); al=mix(al,cliff,smoothstep(.36,.52,slope+g2*.1));
  } else { al=mix(vec3(.02,.03,.03),vec3(.04,.05,.045),g); }
  vec3 amb=mix(uAmbS,vec3(dot(uAmbS,vec3(.33))),.55)*(.25+.55*n.y)+uSunC*.05*max(dot(n,normalize(vec3(-uSun.x,.4,-uSun.z))),0.);
  vec3 c=al*(uSunC*nl*sh+amb)*(uB==1||uB==2?1.55:1.);
  return fogged(c,d,t);
}
// ── night town: perspective street rows ──
vec3 town(vec3 d, vec3 bg){
  vec3 c=bg; float ay=abs(atan(d.x,-d.z)); float side=sign(d.x);
  for(int L=2;L>=0;L--){
    float D=L==0?55.:L==1?120.:260.; float sy=max(sin(ay),.02);
    float dist=D/sy; float zp=D/tan(max(ay,.02));
    float bw=L==0?16.:L==1?22.:34.; float cell=floor(zp/bw+side*17.+float(L)*31.); float fx=fract(zp/bw+side*17.+float(L)*31.);
    float hb=(L==0?7.:L==1?11.:16.)*(.6+1.3*hash(vec2(cell,float(L)+3.)))*(hash(vec2(cell,9.))>.86?1.9:1.);
    float gap=step(.9,fx)+step(fx,.04); float roof=(1.-abs(fx-.47)*2.)*step(hash(vec2(cell,4.)),.6)*2.6;
    float y=(d.y/length(d.xz))*dist+3.; // metres above ground (camera ~3 m)
    if(y<hb+roof && gap<.5 && dist<2400.){
      vec3 wall=vec3(.010,.012,.020)*(1.+float(L)*.8)*(.6+.8*hash(vec2(cell,2.)))+vec3(.06,.032,.012)*smoothstep(7.,0.,y); // street-lamp spill at the base
      float wx=fx*bw/2.6, wy=y/3.1; vec2 wc=vec2(floor(wx),floor(wy)); vec2 wf=fract(vec2(wx,wy));
      float lit=step(.62,hash(wc+cell*7.31+float(L)*3.))*step(y,hb)*step(.5,y);
      float win=smoothstep(.2,.3,wf.x)*smoothstep(.8,.7,wf.x)*smoothstep(.25,.35,wf.y)*smoothstep(.85,.75,wf.y);
      float hw=hash(wc*1.7+cell);
      vec3 wcol=mix(vec3(1.,.62,.22),vec3(.9,.85,.7),hw)*(1.2+2.2*hash(wc+3.+cell));
      wall+=wcol*lit*win;
      float fo=1.-exp(-dist*.0011); c=mix(wall,bg+vec3(.03,.018,.006),fo);
    }
  }
  // street lamps strung along the far streets
  return c;
}
void main(){
  vec3 d=panoDir(vUV); vec3 ro=vec3(0.,uB==2?3.:4.,0.);
  float vis=1.; vec3 col=skyCol(d);
  if(uB==3){
    // stars
    vec2 sp=vec2(atan(d.x,-d.z),asin(d.y))*520.; vec2 sc=floor(sp); float hs=hash(sc);
    float st=step(.992,hs)*smoothstep(.45,.0,length(fract(sp)-.5-.3*(vec2(hash(sc+1.),hash(sc+2.))-.5)));
    col+=vec3(.8,.9,1.)*st*(.4+2.2*hash(sc+5.))*vis*smoothstep(0.,.15,d.y);
  }
  // terrain
  float t=420., lt=t, lh=1.; bool hit=false;
  float tmax=uB==1?42000.:uB==3?9000.:26000.;
  for(int i=0;i<190;i++){
    vec3 p=ro+d*t; float h=p.y-H(p.xz);
    if(h<0.){ hit=true; break; }
    lt=t; lh=h; t+=max(h*.24,t*.008)+.4; if(t>tmax||(d.y>.0&&p.y>4200.)) break;
  }
  if(hit){ float a=lt, b=t; for(int i=0;i<7;i++){ float m=(a+b)*.5; vec3 p=ro+d*m; if(p.y-H(p.xz)<0.) b=m; else a=m; } t=(a+b)*.5; }
  float tsea=(uB==2&&d.y<-.0005)?ro.y/-d.y:1e9;
  vec3 hz=hazeC(d); float mist=smoothstep(.045,.0,d.y);
  if(hit && t<tsea){ vec3 p=ro+d*t; col=shadeLand(vec3(p.x,H(p.xz),p.z),d,t); col=mix(col,hz,mist*(uB==2?.8:1.)); vis=0.; }
  else if(tsea<1e8){
    vec3 p=ro+d*tsea; float dep=-H(p.xz);
    vec2 w=p.xz; float wn=N(w/90.+.3).g-.5, wn2=N(w/23.).r-.5, wn3=N(w/6.).a-.5;
    float far=smoothstep(40.,900.,tsea);
    vec3 n=normalize(vec3((wn*.10+wn2*.07+wn3*.05)*(1.-far*.6),1.,(wn2*.10+wn*.06-wn3*.05)*(1.-far*.6)));
    vec3 r=reflect(d,n); r.y=abs(r.y)+.22; float v2; vec3 refl=sky(normalize(r),v2);
    float fr=.03+.97*pow(1.-max(dot(-d,n),0.),5.);
    vec3 shallow=vec3(.07,.62,.58), deep=vec3(.01,.16,.36);
    vec3 body=mix(shallow,deep,clamp((-10.-1500.*smoothstep(500.,5200.,-p.z)-p.x)*.011,0.,1.))*(uSunC*.26*max(uSun.y,0.)+uAmbS*.62);
    body=mix(body,vec3(.80,.74,.55)*(uSunC*.10+uAmbS*.3),smoothstep(1.4,0.,dep)*.55);
    col=mix(body,refl*vec3(.45,.72,1.),min(fr,.55)*.7);
    float gl=pow(max(dot(reflect(d,n),uSun),0.),260.)*8.+pow(max(dot(reflect(d,normalize(n+vec3(wn3,0.,wn2)*.12)),uSun),0.),60.)*.35;
    col+=uSunC*gl*.5;
    col=fogged(col,d,tsea*.25); if(H0(p.xz)>0.) col=hz; vis=0.;
  } else if(d.y<0.){ col=hz; vis=0.; } // below the horizon: pure haze (the near field covers it)
  if(uB==3){ vec3 c0=col; col=town(d,col); if(d.y<.0||col!=c0) vis=0.; }
  col+=(hash(gl_FragCoord.xy)-.5)*.004*(.1+col);
  vec3 e=sqrt(clamp(col,0.,4.)/4.);
  e+=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  o=vec4(e,vis);
}`;
const FSQ_VS = `layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
let PW = 2048, PH = 1024;
const panoTex = [null, null, null, null, null, null, null, null];
let bakeP = null, bakeFBO = null, fsqVAO = null;
const bake = { biome: 0, strip: 0, done: false, STRIPS: 8, t0: 0, ms: 0, ok: [0, 0, 0, 0, 0, 0, 0, 0], sp: [0, 0, 0, 0, 0, 0, 0, 0], progs: new Map() };
function initBake() {
  const maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE), mem = navigator.deviceMemory || 4;
  if (maxT < 2048 || mem <= 2) { PW = 1024; PH = 512; }
  bakeP = mkProg('bake', FSQ_VS, BAKE_FS);
  bakeFBO = gl.createFramebuffer();
  fsqVAO = gl.createVertexArray(); gl.bindVertexArray(fsqVAO);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  for (let i = 0; i < 4; i++) panoTex[i] = mkTex(PW, PH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE, false);
  bake.t0 = performance.now();
}
// one strip of one panorama per call (time-sliced so the page never stalls); returns true when everything is baked
function bakeStep() {
  if (bake.done) return true;
  if (bakeStrip(bake.biome)) { bake.strip = 0; if (++bake.biome >= 4) { bake.done = true; gl.finish(); bake.ms = performance.now() - bake.t0; } } else bake.strip = bake.sp[bake.biome];
  return bake.done;
}
// one strip of panorama i (0-7); true once that panorama is complete. Cup 2 (4-7) is baked on demand: panoNeed() / bakeIdle()
function bakeStrip(i) {
  if (bake.ok[i]) return true;
  const B = BIO[i]; let pr = bakeP;
  if (B.bakeFS) { pr = bake.progs.get(B.bakeFS); if (!pr) { pr = mkProg('bake.' + i, FSQ_VS, B.bakeFS); bake.progs.set(B.bakeFS, pr); } }
  if (!panoTex[i]) panoTex[i] = mkTex(PW, PH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE, false);
  const u = useP(pr);
  gl.bindFramebuffer(gl.FRAMEBUFFER, bakeFBO); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, panoTex[i], 0);
  gl.viewport(0, 0, PW, PH); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); gl.colorMask(true, true, true, true);
  const sh = Math.ceil(PH / bake.STRIPS);
  gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bake.sp[i] * sh, PW, sh);
  bindTex(0, texFbm); gl.uniform1i(u.uN, 0); if (u.uB) gl.uniform1i(u.uB, B.bakeB != null ? B.bakeB : i); gl.uniform3fv(u.uSun, B.sun); gl.uniform3fv(u.uSunC, B.sunC); gl.uniform3fv(u.uAmbS, B.ambS); gl.uniform2f(u.uRes, PW, PH);
  gl.bindVertexArray(fsqVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.SCISSOR_TEST);
  if (++bake.sp[i] >= bake.STRIPS) {
    gl.bindTexture(gl.TEXTURE_2D, panoTex[i]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    bake.ok[i] = 1;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return !!bake.ok[i];
}
function panoNeed(i) { let n = 0; while (!bakeStrip(i) && n++ < 64); }                      // finish panorama i now (a level is about to show it)
function bakeIdle(c) { for (let i = c * 4; i < c * 4 + 4; i++) if (!bake.ok[i]) { bakeStrip(i); return; } } // one strip per call for the rest of cup c
