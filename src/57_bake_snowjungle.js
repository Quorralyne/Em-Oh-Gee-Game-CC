// ───────────────────────── second race, stages 1-2: SNOW PASS + JUNGLE RIVER (lighting, ground, baked panoramas) ─────────────────────────
// Same data shape as BIO[] (55_bake.js + the Object.assign block at the top of 70_render.js), so an entry can be pushed straight into BIO.
// cl/clL/clS are the run-time cloud settings (cover threshold, scale, softness, - / lit colour / shade colour) read by SKY_FS.
// Extra fields (ignored by the existing code until wired): key, bakeFS ('sj' → BAKE_FS_SJ), bakeB (the uB value inside BAKE_FS_SJ),
// railT (tint of the track-side rail), lamp (0: no street-lamp light), amb (ambient weather id for sjAmbient in 61_mesh_snowjungle.js).
const SJ_BIO = [
  { // SNOW PASS: high mountain pass at dawn. Low pink sun in the notch ahead-right, blue snow shadows, alpenglow on the peaks.
    key: 'snow', bakeFS: 'sj', bakeB: 0, lamp: 0, amb: 'snow', railT: [0.20, 0.15, 0.12],
    sun: sdir(27, 12.5), sunC: [5.6, 2.75, 1.75], ambS: [0.40, 0.50, 0.80], ambG: [0.29, 0.34, 0.50], fog: [0.0026, 0.016], exp: 0.80, shadow: [0.56, 0.64, 0.84], disc: [0.99985, 46],
    tSide: [13, 62], tAmp: [11, 30, 1.5], tSea: [-999, 0], tRip: [0.34, 0.75, 3.2],
    cTrack: [0.54, 0.59, 0.70], cTrack2: [0.40, 0.45, 0.58], cGnd: [0.76, 0.80, 0.88], cGnd2: [0.64, 0.71, 0.86], cRock: [0.24, 0.25, 0.30], wetH: -99, snow: 1, grass: 0, dustC: [0.90, 0.93, 1.0],
    seaOpen: 0, waterY: -9, wShal: [0.50, 0.72, 0.84], wDeep: [0.07, 0.20, 0.33],  // fords = half-frozen meltwater
    cl: [0.52, 0.85, 0.20, 0], clL: [3.0, 1.45, 1.05], clS: [0.36, 0.31, 0.50]       // run-time clouds: thin streaks lit pink from below
  },
  { // JUNGLE RIVER: dense rainforest at midday. High white sun through the canopy, green bounce light, heavy mist, a brown river on the left.
    key: 'jungle', bakeFS: 'sj', bakeB: 1, lamp: 0, amb: 'jungle', railT: [0.22, 0.15, 0.08],
    sun: sdir(-34, 58), sunC: [2.9, 2.7, 1.95], ambS: [0.19, 0.30, 0.20], ambG: [0.07, 0.105, 0.04], fog: [0.0050, 0.03], exp: 1.05, shadow: [0.30, 0.40, 0.36], disc: [0.99994, 20],
    tSide: [26, 84], tAmp: [4, 12, 0.8], tSea: [-17, 0.15], tRip: [0.85, 0.6, 0.2],
    cTrack: [0.085, 0.054, 0.032], cTrack2: [0.05, 0.034, 0.022], cGnd: [0.045, 0.052, 0.022], cGnd2: [0.028, 0.066, 0.018], cRock: [0.10, 0.12, 0.06], wetH: 0.05, snow: 0, grass: 0.6, dustC: [0.36, 0.27, 0.17],
    seaOpen: 0, waterY: -0.5, wShal: [0.30, 0.27, 0.11], wDeep: [0.09, 0.10, 0.04],
    cl: [0.50, 1.5, 0.08, 0], clL: [2.7, 2.65, 2.5], clS: [0.62, 0.70, 0.84]          // run-time clouds: tall white cumulus in the canopy gaps
  }
];
// 2D/HUD table entries in the shape of BI[] (10_core.js): icon for the progress bar / banners, dust colour for hoof puffs.
const SJ_BI = [
  { icon: '🏔️', skyT: [70, 96, 170], skyB: [255, 196, 178], far: [150, 160, 205], far2: [224, 190, 205], haze: [236, 214, 226],
    track: [214, 222, 238], ground: [240, 244, 252], dark: [168, 184, 216], dust: '#f2f5ff', cloud: 0.4,
    mid: ['🌲', '🏔️', '🌲', '🛖', '🌲', '🦌'], near: ['🌲', '⛄', '🌲', '🌲', '🪵'], fg: ['❄️', '🪨', '🌾', '❄️', '🪵', '❄️'] },
  { icon: '🌴', skyT: [120, 190, 235], skyB: [226, 246, 226], far: [70, 130, 96], far2: [40, 104, 60], haze: [200, 232, 204],
    track: [140, 104, 70], ground: [52, 122, 48], dark: [30, 84, 36], dust: '#8a6a48', cloud: 0.7,
    mid: ['🌴', '🌳', '🌴', '🦜', '🌳', '🐒'], near: ['🌴', '🌿', '🌳', '🌴', '🎋'], fg: ['🌿', '🍃', '🌺', '🪵', '🍄', '🌱'] }
];
for (const b of SJ_BI) { b.cTrack = css(b.track); b.cGround = css(b.ground); b.cDark = css(b.dark); b.cFar = css(b.far); b.cFar2 = css(b.far2); b.cHaze = css(b.haze); b.ls = { mid: [], near: [] }; }

// Panorama bake for the two stages. Same uniforms, same projection (PANO_GLSL) and same output encoding as BAKE_FS:
// rgb = sqrt(linear/4), a = sky visibility (1 where the sun disc may show). uB: 0 snow pass, 1 jungle.
const BAKE_FS_SJ = PANO_GLSL + `
uniform sampler2D uN; uniform int uB; uniform vec3 uSun, uSunC, uAmbS; uniform vec2 uRes;
in vec2 vUV; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 N(vec2 p){ return textureLod(uN,p,0.); }
vec4 Nh(vec2 p){ p=p*512.+.5; vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uN,(i+f-.5)/512.,0.); }
// ══ SNOW PASS ══
vec3 skyS(vec3 d){
  float y=max(d.y,0.), mu=max(dot(d,uSun),0.);
  float tw=dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5;                 // 1 towards the sunrise, 0 opposite
  vec3 zen=vec3(.050,.105,.34), mid=vec3(.25,.31,.62);
  vec3 hor=mix(vec3(.74,.42,.56),vec3(1.45,.80,.46),tw*tw);                   // belt of Venus → peach
  vec3 c=mix(zen,mid,pow(1.-y,2.6)); c=mix(c,hor,pow(1.-y,6.5));
  c+=vec3(2.0,.90,.40)*(.26*pow(mu,5.)+.9*pow(mu,36.)+3.*pow(mu,500.));
  return c;
}
float HS(vec2 p){
  float xc=p.x+260.*sin(p.y/2300.);
  float side=smoothstep(170.,2300.,abs(xc));
  float ahead=smoothstep(3600.,9800.,-p.y)*.52;                                // the pass: a lower saddle straight ahead
  float m=max(side,ahead);
  float r1=Nh(p/12500.+vec2(.40,.13)).g, r2=Nh(p/3600.+.2).g, n=Nh(p/5200.).r, dt=Nh(p/800.).b;
  float foot=smoothstep(60.,700.,abs(xc))*Nh(p/1500.+.3).b*250.;
  return m*(pow(r1,1.12)*3500.+r2*900.*(.30+r1)+n*520.+dt*130.*r1)+foot+(Nh(p/420.).r-.5)*22.;
}
vec3 nrmS(vec2 p,float e){ return normalize(vec3(HS(p-vec2(e,0.))-HS(p+vec2(e,0.)),2.*e,HS(p-vec2(0.,e))-HS(p+vec2(0.,e)))); }
float shadowS(vec3 p){
  float s=1., t=30.;
  for(int i=0;i<20;i++){ vec3 q=p+uSun*t; float h=q.y-HS(q.xz); s=min(s,4.*h/t); if(s<0.02) break; t+=max(h*.7,t*.30); }
  return clamp(s,0.,1.);
}
vec3 fogS(vec3 c, vec3 d, float t){
  float f=1.-exp(-t*.000060/(1.+max(d.y,0.)*12.));
  float mu=max(dot(d,uSun),0.);
  vec3 fc=skyS(normalize(vec3(d.x,.035,d.z)))*.80+uSunC*.05*pow(mu,8.);
  return mix(c,fc,f);
}
vec3 landS(vec3 p, vec3 d, float t){
  vec3 n=nrmS(p.xz,max(1.5,t*.0015)); float sh=shadowS(p+n*3.), nl=max(dot(n,uSun),0.);
  float slope=1.-n.y, h=p.y; float g=N(p.xz/37.).r, g2=N(p.xz/9.).a, g3=N(p.xz/260.).b;
  vec3 snow=vec3(.84,.88,.96);
  vec3 rock=mix(vec3(.085,.085,.11),vec3(.20,.185,.20),g);
  float gA=Nh(p.xz/700.).a; float rk=smoothstep(.50,.68,slope+(g3-.5)*.20+(gA-.5)*.22);
  vec3 al=mix(snow,rock,rk*.92);
  float tl=smoothstep(1000.,520.,h+g3*420.)*(1.-smoothstep(.34,.56,slope));      // conifer belt on the lower slopes
  float trees=smoothstep(.40,.56,N(p.xz/170.).a*.62+gA*.46)*tl;
  al=mix(al,mix(vec3(.020,.042,.040),vec3(.34,.38,.46),g*.45),trees*.88);
  vec3 amb=uAmbS*(.50+.55*n.y)+uSunC*.030*max(dot(n,normalize(vec3(-uSun.x,.5,-uSun.z))),0.);
  float glow=smoothstep(900.,2600.,h);                                          // thinner air: the high faces catch more of the first light
  float nw=max(dot(n,uSun)+.22,0.)/1.22; vec3 c=al*(uSunC*vec3(1.,.92,.95)*nw*sh*(1.7+2.0*glow)+amb*1.15);
  c+=al*uSunC*.05*sh*pow(1.-max(dot(n,-d),0.),3.);                              // grazing sheen on lit snow
  return fogS(c,d,t);
}
// ══ JUNGLE ══ (no ray-march: stacked forest walls in azimuth/elevation space, receding into sunlit mist)
vec3 jungle(vec3 d, out float vis){
  float az=atan(d.x,-d.z), el=asin(clamp(d.y,-1.,1.));
  float saz=atan(uSun.x,-uSun.z), y=max(d.y,0.);
  // humid white-blue sky (the renderer adds the drifting cumulus)
  vec3 c=mix(vec3(.26,.50,.98),vec3(1.30,1.36,1.26),pow(1.-y,3.2));
  vis=1.;
  vec3 mist=vec3(.36,.50,.40);
  float corridor=exp(-az*az/.07);
  float cover=0.;
  for(int L=0;L<6;L++){
    float f=float(L)/5., fl=float(L);
    float fq=L==0?.55:mix(7.0,1.7,f);
    float e=mix(.050,.38,f*f)-mix(0.,.26,f*f)*corridor;                         // nearer walls stand taller, but open up over the trail
    float prof=N(vec2(az*fq*.16+fl*.37,.11+fl*.21)).r*.62+N(vec2(az*fq*.55+fl*.13,.63)).a*.30+N(vec2(az*fq*1.9,.29+fl*.1)).b*.12;
    float amp=L==0?.16:mix(.045,.26,f);
    float em=N(vec2(az*fq*.07+fl*.71,.9)).a; float emerg=smoothstep(.62,.80,em)*mix(.02,.16,f); // emergent giants over the canopy line
    float top=e+amp*(prof-.42)+emerg;
    float leaf=N(vec2(az*fq*2.6+fl*.5,el*fq*2.6)).a*.6+N(vec2(az*fq*7.,el*fq*7.+fl)).r*.4;
    float edge=top+(leaf-.5)*mix(.008,.07,f);
    float cov=smoothstep(edge+.004,edge-.004,el);
    if(cov<=0.) continue;
    float dep=clamp((top-el)/max(amp+.05,.05),0.,1.);                           // 0 at the crown line, 1 deep under it
    vec3 crown=mix(vec3(.012,.050,.010),vec3(.060,.17,.028),leaf);
    vec3 lit=crown*(uSunC*(.55*smoothstep(.55,.0,dep)*(.4+.9*leaf))+uAmbS*1.5);
    lit+=vec3(.20,.42,.06)*uSunC*.07*smoothstep(.12,.0,dep)*leaf;               // translucent sunlit rim
    if(L==0) lit=mix(vec3(.050,.105,.075),vec3(.16,.26,.14),leaf)*(uSunC*.25+uAmbS);          // far forested hills
    // pale trunks and dark gaps under the nearer crowns
    if(L>=3){
      float tk=az*mix(60.,22.,f)+fl*7.; float tc=floor(tk), tf=fract(tk);
      float tw=.10+.22*hash(vec2(tc,fl)); float has=step(.42,hash(vec2(tc,fl+9.)));
      float tr=has*smoothstep(tw,tw-.05,abs(tf-.5))*smoothstep(.25,.6,dep);
      vec3 trc=mix(vec3(.10,.085,.06),vec3(.26,.23,.17),hash(vec2(tc,3.)))*(uSunC*.10+uAmbS*1.2);
      lit=mix(lit*mix(1.,.45,smoothstep(.2,.8,dep)),trc,tr*.8);
    }
    float haze=mix(.86,.06,pow(f,.6));
    lit=mix(lit,mix(mist,vec3(.50,.62,.60),haze)*(.85+.5*smoothstep(.0,.3,el)),haze);
    c=mix(c,lit,cov); cover=max(cover,cov); vis*=1.-cov;
  }
  // overhanging canopy closing in above and to the sides, with sky holes
  float etop=.34+.36*exp(-az*az/.40)+(N(vec2(az*.9+.2,el*.9)).r-.5)*.34;
  float lf=N(vec2(az*3.1,el*3.1+.4)).a*.55+N(vec2(az*9.,el*9.)).r*.45;
  float can=smoothstep(etop-.06,etop+.16,el+(lf-.5)*.30);
  vec3 under=mix(vec3(.006,.022,.006),vec3(.035,.085,.016),lf)*(uAmbS*2.2+uSunC*.03);
  under+=vec3(.26,.52,.07)*uSunC*.10*smoothstep(.55,.80,lf)*smoothstep(.0,.6,dot(d,uSun));    // back-lit leaves near the sun
  c=mix(c,under,can); vis*=1.-can; cover=max(cover,can);
  // shafts of light slanting down through the canopy (visible against the dark forest, not the open sky)
  float tilt=clamp((az-saz),-1.2,1.2);
  float s=az+el*(.55+.35*tilt);
  float b=smoothstep(.50,.72,N(vec2(s*1.15+.2,.31)).a)*(.35+.65*smoothstep(.42,.62,N(vec2(s*3.7+.3,.77)).r));
  b*=smoothstep(-.06,.06,el)*smoothstep(.95,.30,el)*(.25+.75*cover);
  c+=vec3(1.05,1.10,.74)*b*.34*(.6+.6*smoothstep(1.2,.0,abs(az-saz)));
  // ground mist pooling on the forest floor
  c=mix(c,mist*1.1,smoothstep(.085,-.03,el)*.80*(.55+.45*cover));
  if(el<0.) vis=0.;
  return c;
}
void main(){
  vec3 d=panoDir(vUV); float vis; vec3 col;
  if(uB==1){ col=jungle(d,vis); }
  else {
    vec3 ro=vec3(0.,4.,0.);
    col=skyS(d); vis=1.;
    // last stars fading in the west
    vec2 sp=vec2(atan(d.x,-d.z),asin(d.y))*420.; vec2 sc=floor(sp); float hs=hash(sc);
    float st=step(.994,hs)*smoothstep(.45,.0,length(fract(sp)-.5-.3*(vec2(hash(sc+1.),hash(sc+2.))-.5)));
    col+=vec3(.8,.85,1.)*st*(.25+.9*hash(sc+5.))*vis*smoothstep(.22,.75,d.y)*smoothstep(.6,-.4,dot(normalize(d.xz+1e-5),normalize(uSun.xz)));
    float t=140., lt=t; bool hit=false;
    for(int i=0;i<150;i++){
      vec3 p=ro+d*t; float h=p.y-HS(p.xz);
      if(h<0.){ hit=true; break; }
      lt=t; t+=max(h*.32,t*.014)+.4; if(t>44000.||(d.y>.0&&p.y>4800.)) break;
    }
    if(hit){ float a=lt, b=t; for(int i=0;i<7;i++){ float m=(a+b)*.5; vec3 p=ro+d*m; if(p.y-HS(p.xz)<0.) b=m; else a=m; } t=(a+b)*.5;
      vec3 p=ro+d*t; col=landS(vec3(p.x,HS(p.xz),p.z),d,t); vis=0.; }
    else if(d.y<0.){ float tg=ro.y/max(-d.y,1e-4); col=fogS(vec3(.80,.85,.95)*(uSunC*max(uSun.y,0.)*.8+uAmbS*.9),d,min(tg,2500.)); vis=0.; }
  }
  col+=(hash(gl_FragCoord.xy)-.5)*.004*(.1+col);
  vec3 e=sqrt(clamp(col,0.,4.)/4.);
  e+=(hash(gl_FragCoord.xy+17.)-.5)/255.;
  o=vec4(e,vis);
}`;
