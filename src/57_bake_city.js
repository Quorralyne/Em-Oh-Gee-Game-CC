// ───────────────────────── second race, stage 4: CITY AT NIGHT — lighting + baked panorama ─────────────────────────
// Self-contained: one BIO-shaped settings object (CITY_BIO) and one complete panorama fragment shader (CITY_BAKE_FS)
// that takes the same uniforms and writes the same encoding as BAKE_FS (rgb = sqrt(linear/4), a = open-sky visibility),
// so it can be baked by bakeStep() into a panoTex slot with its own program.
// The far field is a waterfront at night: a moon behind broken cloud lit from below by the city, a far shore of lit
// towers across the bay, a suspension bridge strung with lights receding towards a downtown cluster of glass towers,
// and all of it mirrored in the bay as rippled streaks.
const CITY_BIO = {
  name: 'city',
  // the "sun" is the moon, low and ahead over the bridge: back-lights the obstacles and lays a glint path on the wet paving
  sun: sdir(-9, 22), sunC: [0.40, 0.50, 0.80], ambS: [0.075, 0.075, 0.135], ambG: [0.060, 0.042, 0.040], fog: [0.0015, 0.016], exp: 1.32, shadow: [0.56, 0.57, 0.66], disc: [0.99972, 30],
  tSide: [40, 120], tAmp: [0, 0, 0], tSea: [-11.4, 1.1], tRip: [0.13, 1, 1.0],
  // wet asphalt racing line, granite pavement either side, stone revetment down to the water
  cTrack: [0.060, 0.062, 0.070], cTrack2: [0.036, 0.038, 0.046], cGnd: [0.115, 0.108, 0.104], cGnd2: [0.075, 0.074, 0.078], cRock: [0.085, 0.085, 0.095],
  wetH: 30, snow: 0, grass: 0, dustC: [0.11, 0.12, 0.16],
  // water (the fields 70_render.js adds with Object.assign): open bay on the left
  seaOpen: 1, waterY: -1.25, wShal: [0.030, 0.070, 0.095], wDeep: [0.006, 0.014, 0.030],
  // extras the integrator needs to honour (see wiring notes)
  // drifting cloud deck drawn by the live sky shader: [cover, scale, softness, -], moonlit colour, underside colour (street glow)
  cl: [0.495, 1.25, 0.13, 0], clL: [0.17, 0.22, 0.36], clS: [0.085, 0.040, 0.045],
  lamp: 1,          // street-lamp row (uLamp) is on in this biome
  wetLamp: 1,       // optional: mirror the lamp row in the wet paving (CITY_WETLAMP_GLSL)
  bakeFS: null      // set below
};
const CITY_BAKE_FS = PANO_GLSL + `
uniform sampler2D uN; uniform int uB; uniform vec3 uSun, uSunC, uAmbS; uniform vec2 uRes;
in vec2 vUV; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 N(vec2 p){ return texture(uN,p); }
float gRefl=0.;
// direction of the downtown cluster (radians of azimuth, + is right of the course)
const float DT=.07;
vec3 glowC(float az){ return mix(vec3(.36,.17,.085),vec3(.30,.13,.16),.5+.5*sin(az*1.7+.6)); }
vec3 skyCol(vec3 d){
  float y=max(d.y,0.), az=atan(d.x,-d.z), mu=max(dot(d,uSun),0.);
  vec3 c=mix(vec3(.006,.010,.030),vec3(.030,.030,.075),pow(1.-y,3.));
  float dir=.50+.50*exp(-(az-DT)*(az-DT)*1.6);
  c+=glowC(az)*(.62*pow(1.-y,16.)+.085*pow(1.-y,5.))*dir;            // light dome over the city
  c+=vec3(.42,.52,.80)*(.030*pow(mu,10.)+.075*pow(mu,90.)+.30*pow(mu,1500.)); // moon halo
  return c;
}
// broken cloud deck, moonlit rims above, sodium / neon glow from the streets below
vec4 clouds(vec3 d){
  if(d.y<0.004) return vec4(0.);
  vec2 b=d.xz/(d.y+.13)*1.25; vec2 sd=normalize(uSun.xz+1e-4)*.05; float az=atan(d.x,-d.z);
  vec4 acc=vec4(0.); float mu=max(dot(d,uSun),0.);
  float near=1./(1.+dot(b,b)*.02);                                  // overhead (0) → horizon (1)
  vec3 under=glowC(az)*(.10+.75*(1.-near))*(.55+.45*exp(-(az-DT)*(az-DT)*1.2));
  for(int i=0;i<4;i++){
    float fi=float(i); vec2 p=b*(1.+.04*fi)+vec2(.71,.19)-sd*fi*.3;
    float n=N(p*.043).a*.58+N(p*.11+.5).r*.27+N(p*.31).b*.13+N(p*.83).a*.07;
    float n2=N((p+sd)*.043).a*.58+N((p+sd)*.11+.5).r*.27+N((p+sd)*.31).b*.13;
    float c0=.50+fi*.03; float dn=smoothstep(c0,c0+.13,n);
    float li=clamp((n-n2)*8.+.22+fi*.2,0.,1.);
    vec3 c=mix(under,vec3(.20,.25,.40)*(.35+1.6*pow(mu,6.)),li*li)+vec3(.55,.66,1.)*pow(mu,24.)*(1.-dn*.6)*.7;
    float a=dn*(.5+.12*fi);
    acc.rgb+=(1.-acc.a)*a*c; acc.a+=(1.-acc.a)*a;
  }
  return acc*smoothstep(0.,.06,d.y);
}
// one ring of buildings at radius D: returns colour + coverage. px = panorama pixel footprint in metres at that radius
vec4 ring(float az, float t, float D, float wM, float hMin, float hMax, float seed, float dens, float px){
  float x=az*D/wM+seed*37.3; float c=floor(x), fx=fract(x);
  float r0=hash(vec2(c,seed)), r1=hash(vec2(c,seed+1.7)), r2=hash(vec2(c,seed+4.1)), r3=hash(vec2(c,seed+9.3));
  if(r0>dens) return vec4(0.);
  float wf=.52+.44*r1, ex=abs(fx-.5)*2./wf; if(ex>1.) return vec4(0.);
  float hb=mix(hMin,hMax,r2*r2);
  float sb=step(.5,r3)*step(.60,ex); float top=hb*(1.-sb*(.14+.22*r1));
  float y=t*D+2.5;
  float mast=step(.70,r3)*step(ex,(.5+px)/(wM*wf))*step(y,hb*1.17);
  if(y>top && mast<.5) return vec4(0.);
  vec3 accent=r1<.25?vec3(.10,.85,.95):r1<.5?vec3(.95,.20,.55):r1<.75?vec3(.25,.45,1.):vec3(1.,.62,.20);
  vec3 col;
  if(y>top){ col=vec3(.012,.012,.02)+vec3(4.,.22,.10)*step(hb*1.145,y); }
  else {
    float fh=3.9, ww=r1<.5?3.6:2.1; float xm=(fx-.5)*wM;
    vec2 wq=vec2(xm/ww,y/fh), wc=floor(wq), wf2=fract(wq);
    float lf=mix(.12,.55,hash(vec2(c,seed+13.)));                    // how busy this building is tonight
    float flo=step(.86,hash(vec2(wc.y,c+seed*3.)));                  // whole floors left on
    float lit=max(step(1.-lf,hash(wc+c*7.31+seed)),flo);
    float sx=clamp(ww/px*.5,0.,1.), sy=clamp(fh/px*.5,0.,1.);        // windows dissolve into an even shimmer when sub-pixel
    float win=mix(.42,smoothstep(.10,.20,wf2.x)*smoothstep(.90,.80,wf2.x),sx)*mix(.5,smoothstep(.22,.32,wf2.y)*smoothstep(.86,.76,wf2.y),sy);
    float tmp=hash(vec2(c,seed+21.)); vec3 wcol=tmp<.45?vec3(1.,.66,.30):tmp<.8?vec3(1.,.90,.70):vec3(.60,.82,1.);
    wcol=mix(wcol,vec3(1.,.8,.55),.35*hash(wc+3.+c))*(.30+1.5*hash(wc*1.7+c+seed));
    col=vec3(.008,.011,.020)*(.6+r1)+glowC(az)*.10*exp(-y/30.);
    col+=skyCol(normalize(vec3(sin(az),.25+.5*y/hMax,-cos(az))))*.22*(.4+.6*r3);    // glass picks up the sky
    col+=wcol*lit*win*step(4.,y);
    col+=vec3(1.,.75,.45)*1.6*step(y,4.)*step(.3,hash(vec2(floor(xm/7.),c+seed)))*mix(.5,1.,sy); // street-level frontages
    if(r3>.38){ col+=accent*(2.6*smoothstep(top-max(2.5,px),top-.5,y)+.9*step(.94,ex)*step(.6,r0/dens)); } // crown lights, edge strips
  }
  float f=1.-exp(-D*.00021);
  col=mix(col,glowC(az)*.42+vec3(.02,.02,.05),f);
  return vec4(col,1.);
}
// suspension bridge in its own vertical plane, strung with lights
void bridge(vec3 ro, vec3 d, inout vec3 col, inout float vis, float pa){
  vec2 A=vec2(-238.,-1227.), u=normalize(vec2(165.,-852.)); vec2 nrm=vec2(-u.y,u.x);
  float den=dot(d.xz,nrm); if(abs(den)<1e-5) return;
  float th=dot(A-ro.xz,nrm)/den; if(th<=0.||th>2700.) return;
  vec3 p=ro+d*th; float s=dot(p.xz-A,u), y=p.y; float px=th*pa*1.2;
  const float SP=868., TH=215., DK=58., SS=360.;
  if(s<-1700.||s>SP+SS+500.) return;
  vec3 fogc=glowC(atan(d.x,-d.z))*.42+vec3(.02,.02,.05); float f=1.-exp(-th*.00021);
  // main cable + side spans
  float q=(s-SP*.5)/(SP*.5); float yc=s<0.?mix(TH,DK+1.,pow(clamp(-s/SS,0.,1.),.82)):s>SP?mix(TH,DK+1.,pow(clamp((s-SP)/SS,0.,1.),.82)):DK+9.+(TH-DK-9.)*q*q;
  float inC=step(-SS,s)*step(s,SP+SS);
  float cw=max(.9,px); float ca=inC*smoothstep(cw,cw*.3,abs(y-yc))*min(1.,.9/px+.25);
  // string lights on the cable: a bead every 13 m
  float bead=smoothstep(.5,.0,abs(fract(s/13.)-.5)*13./max(2.2,px*1.3))*inC*smoothstep(max(2.4,px*1.6),0.,abs(y-yc));
  // suspenders
  float sw=max(.25,px); float sus=inC*step(DK,y)*step(y,yc)*smoothstep(sw,0.,abs(fract(s/19.)-.5)*19.)*min(1.,.25/px)*.8;
  // towers (two legs read as one slab at this angle; portal openings)
  float tw=max(11.,px*1.2); float d0=abs(s), d1=abs(s-SP); float td=min(d0,d1);
  float tow=step(td,tw)*step(y,TH+6.);
  float portal=step(td,tw*.55)*(step(DK+8.,y)*step(y,DK+52.)+step(DK+64.,y)*step(y,TH-22.));
  // deck
  float dk=step(DK-3.2,y)*step(y,DK+1.6);
  float pier=(step(abs(s+SS),7.)+step(abs(s-SP-SS),7.)+step(s,-SS-60.)*step(abs(fract(s/110.)-.5)*110.,max(3.5,px)))*step(y,DK);
  vec3 c=col; float a=0.;
  if(tow>.5){ vec3 tc=vec3(.035,.032,.034)+vec3(1.,.55,.26)*(.24*exp(-max(y-DK,0.)/70.)+.07)+vec3(.55,.75,1.)*.06*smoothstep(TH-40.,TH,y); if(portal>.5) tc*=.25; if(y>TH) tc=vec3(5.,.25,.12);
    c=tc; a=1.; }
  else if(dk>.5||pier>.5){ c=vec3(.016,.016,.022);
    if(dk>.5){ float lampI=smoothstep(.5,0.,abs(fract(s/28.)-.5)*28./max(2.,px))*step(DK+.2,y);
      float car=hash(vec2(floor(s/9.),3.)); c+=vec3(1.,.72,.40)*2.6*lampI+ (car>.55?vec3(1.,.95,.85):vec3(1.,.08,.04))*step(.3,car)*1.4*step(DK-.6,y)*step(y,DK+.6)*smoothstep(.5,0.,abs(fract(s/9.)-.5)*9./max(1.5,px));
      c+=vec3(.20,.55,1.)*.55*step(y,DK-2.2); }                         // blue wash under the deck
    a=1.; }
  c=mix(c,fogc,f*.85);
  col=mix(col,c,a); vis*=1.-a;
  vec3 cab=mix(vec3(.05,.05,.06),fogc,f);
  col=mix(col,cab,max(ca,sus)*(1.-a)); vis*=1.-max(ca,sus)*(1.-a);
  col+=vec3(.80,.92,1.)*4.2*bead*(1.-f*.5)*(1.-a);
}
// everything above the horizon for a direction given as azimuth + tangent of elevation
vec3 scene(float az, float t, float pa, out float vis){
  vec3 d=normalize(vec3(sin(az),t,-cos(az))); vec3 ro=vec3(0.,3.,0.);
  vec3 col=skyCol(d); vis=1.;
  if(gRefl>.5){ vec4 cl=clouds(d); vis=1.-cl.a; col=col*(1.-cl.a)+cl.rgb; }   // the live sky shader draws the drifting clouds; only the mirror image keeps baked ones
  // a few stars survive the glow
  vec2 sp=vec2(az,asin(d.y))*480.; vec2 sc=floor(sp); float hs=hash(sc);
  col+=vec3(.8,.9,1.)*step(.9972,hs)*smoothstep(.45,0.,length(fract(sp)-.5))*(.10+.8*hash(sc+5.))*vis*smoothstep(.08,.45,d.y);
  float k0=.45+.55*N(vec2(az*.9,.3)).r;
  vec4 r=ring(az,t,4300.,46.,16.,230.*k0*k0+30.,1.,.95,4300.*pa); col=mix(col,r.rgb,r.a); vis*=1.-r.a;       // far shore
  float dtw=exp(-(az-DT)*(az-DT)*9.);                                                                // downtown hump
  float land=smoothstep(-.085,-.03,az);
  r=ring(az,t,2500.,58.,40.+190.*dtw,150.+430.*dtw,2.,.94*land,2500.*pa); col=mix(col,r.rgb,r.a); vis*=1.-r.a;
  bridge(ro,d,col,vis,pa);
  r=ring(az,t,1250.,52.,30.,100.+250.*exp(-(az-.30)*(az-.30)*7.),3.,.90*smoothstep(.09,.15,az),1250.*pa); col=mix(col,r.rgb,r.a); vis*=1.-r.a;
  r=ring(az,t,560.,40.,22.,60.+80.*N(vec2(az*2.,.7)).b,4.,.85*smoothstep(.30,.38,az),560.*pa); col=mix(col,r.rgb,r.a); vis*=1.-r.a;
  // low quay line / tree line under the far shore
  float q=t*4300.+2.5; if(q<9.+5.*N(vec2(az*60.,.1)).r){ col=mix(col,vec3(.008,.010,.014)+glowC(az)*.20,.9); vis=0.; }
  return col;
}
void main(){
  vec3 d=panoDir(vUV); float az=atan(d.x,-d.z), t=d.y/max(length(d.xz),1e-4);
  float pa=max(abs(dFdx(az)),1e-5);
  float vis; vec3 col;
  if(t>=0.) col=scene(az,t,pa,vis);
  else {
    // the bay: mirrored city, stretched into streaks by the ripples
    vec3 ro=vec3(0.,3.,0.); float tw=ro.y/max(-d.y,1e-4); vec2 w=(ro+d*tw).xz;
    float n1=N(w/160.+.3).g-.5, n2=N(w/37.).r-.5, n3=N(w/9.).a-.5; float far=smoothstep(60.,1600.,tw);
    vec3 acc=vec3(0.); float v2; gRefl=1.;
    for(int i=0;i<4;i++){ float fi=float(i);
      float tt=-t*(1.+.55*(fi/3.-.5)+ (n2*.9+n3*.6)*(1.-far*.5))+ .0015*fi + abs(n1)*.004;
      float aa=az+(n1*.010+n2*.006)*(1.-far)*(1.+fi*.3);
      acc+=scene(aa,max(tt,0.0002),pa*2.,v2); }
    acc*=.25;
    float fr=.035+.965*pow(1.-clamp(-d.y*(1.+n3*.5),0.,1.),5.);
    col=vec3(.004,.008,.016)+acc*vec3(.62,.72,.86)*min(fr+.25,.9)*(.72+.5*n2);
    // moon glitter path
    float mu=max(dot(normalize(vec3(d.x,-d.y*(1.+n2*1.5+n3),d.z)),uSun),0.); col+=uSunC*(pow(mu,300.)*5.+pow(mu,40.)*.12)*(.4+1.2*smoothstep(.0,.3,n3+n2));
    // land (dark, wet, a few street lights) on the city side
    float land=smoothstep(.05,.16,az);
    vec3 gnd=vec3(.010,.011,.014)+glowC(az)*.16*exp(t*18.)+acc*.10;
    col=mix(col,gnd,land); vis=0.;
  }
  col+=(hash(gl_FragCoord.xy)-.5)*.004*(.1+col);
  vec3 e=sqrt(clamp(col,0.,4.)/4.);
  e+=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  o=vec4(e,vis);
}`;
CITY_BIO.bakeFS = CITY_BAKE_FS;
// Optional two-line upgrade for the terrain shader: the lamp row mirrored in the wet paving as long streaks.
// Add this function next to localLight() (it uses the same uLamp uniform) and, in TERR_FS after the wet-sand line, add:
//   c+=cityWetLamp(vP,n,V,d1.r,uCam)*wet;
const CITY_WETLAMP_GLSL = `
vec3 cityWetLamp(vec3 P, vec3 n, vec3 V, float grain, vec3 cam){
  if(uLamp.x<=0.) return vec3(0.);
  vec3 dv=-V; vec2 hv=normalize(dv.xz); vec3 c=vec3(0.);
  float z0=(floor(cam.z/uLamp.y)+.5)*uLamp.y; float wob=(n.x*.9+(grain-.5)*.05);
  for(int i=-1;i<5;i++){
    vec3 Lm=vec3(uLamp.z,-uLamp.w,z0-float(i)*uLamp.y)-cam; float dl=length(Lm); vec3 ld=Lm/dl; vec2 hl=normalize(ld.xz);
    float sa=hv.x*hl.y-hv.y*hl.x+wob*.06; float fwd=step(0.,dot(hv,hl));
    float e=dv.y-ld.y;                                             // + : nearer the horizon than the mirror image, − : towards the rider
    float w=.008+.028*abs(e);
    c+=vec3(1.,.60,.26)*fwd*exp(-sa*sa/(w*w))*exp(-e*e/(e>0.?.003:.022))*(1.25/(1.+dl*.045))*(1.-.75*smoothstep(.22,.55,-ld.y));
  }
  return c*uLamp.x*(.15+1.5*grain*grain);
}
`;
// Optional upgrade for the water shader (helps every stage with open water): mirror the panorama instead of a flat sky tint.
// WATER_FS: prepend PANO_GLSL and declare "uniform sampler2D uPanoA;" (setCommon already binds it), then after the skyR line add:
//   skyR=cityWaterMirror(uPanoA,Rr,skyR);
const CITY_WATERMIRROR_GLSL = `
vec3 cityWaterMirror(sampler2D pano, vec3 Rr, vec3 skyR){ vec3 pm=texture(pano,panoUV(normalize(vec3(Rr.x,max(Rr.y,.012),Rr.z)))).rgb; return max(skyR,pm*pm*2.0); }
`;
