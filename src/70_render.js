// ───────────────────────── run-time shaders ─────────────────────────
// live clouds: cover threshold, scale, edge softness · lit / shaded colour
Object.assign(BIO[0], { cl: [0.50, 0.8, 0.17, 0], clL: [3.0, 1.45, 0.62], clS: [0.50, 0.27, 0.32] }); Object.assign(BIO[1], { cl: [0.515, 1.6, 0.075, 0], clL: [2.5, 2.5, 2.5], clS: [0.62, 0.70, 0.86] });
Object.assign(BIO[2], { cl: [0.535, 1.4, 0.075, 0], clL: [2.6, 2.55, 2.45], clS: [0.66, 0.76, 0.92] }); Object.assign(BIO[3], { cl: [0.49, 1.3, 0.14, 0], clL: [0.15, 0.19, 0.31], clS: [0.010, 0.013, 0.030] });
Object.assign(BIO[0], { seaOpen: 0, waterY: -9, wShal: [0.2, 0.3, 0.25], wDeep: [0.05, 0.1, 0.1] });
Object.assign(BIO[1], { seaOpen: 0, waterY: -0.55, wShal: [0.10, 0.34, 0.30], wDeep: [0.015, 0.09, 0.10] });
Object.assign(BIO[2], { seaOpen: 1, waterY: -0.26, wShal: [0.07, 0.62, 0.58], wDeep: [0.01, 0.16, 0.36] });
Object.assign(BIO[3], { seaOpen: 0, waterY: -9, wShal: [0.05, 0.08, 0.1], wDeep: [0.01, 0.02, 0.04], lamp: 1 });
const FAR = 400;
const G_TONE = `
uniform float uExp, uBT;
vec3 tonemap(vec3 x){ x*=uExp; vec3 c=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(c,0.,1.),vec3(.4545)); }
float bloomW(vec3 x){ return clamp((max(x.r,max(x.g,x.b))*uExp-uBT)*.3,0.,1.); }
`;
const G_FOGV = PANO_GLSL + `
uniform vec3 uCam; uniform sampler2D uPanoA, uPanoB; uniform float uPB; uniform vec3 uFog;
vec4 fogOf(vec3 P){
  vec3 d=P-uCam; float dist=length(d); d/=max(dist,1e-3);
  vec2 uv=vec2(asinh(clamp(atan(d.x,-d.z)/PY,-1.,1.)*sinh(KY))/KY*.5+.5,.012);
  vec3 a=textureLod(uPanoA,uv,3.).rgb; a=a*a*4.;
  if(uPB>.001){ vec3 b=textureLod(uPanoB,uv,3.).rgb; a=mix(a,b*b*4.,uPB); }
  float f=1.-exp(-dist*uFog.x*exp(-max(P.y-1.,0.)*uFog.y));
  f=max(f,smoothstep(uFog.z*.62,uFog.z,dist));
  return vec4(a,f);
}
`;
const G_LIGHT = `
uniform vec3 uSun, uSunC, uAmbS, uAmbG; uniform vec4 uLamp, uHead;
vec3 localLight(vec3 P, vec3 n){
  vec3 c=vec3(0.);
  if(uLamp.x>0.){
    float lz=(floor(P.z/uLamp.y)+.5)*uLamp.y;
    vec3 Lv=vec3(uLamp.z,uLamp.w,lz)-P; float d2=dot(Lv,Lv);
    c+=vec3(1.,.58,.24)*uLamp.x*(.25+.75*max(dot(n,Lv*inversesqrt(d2)),0.))/(1.+d2*.035+d2*d2*.0012);
    if(uHead.w>0.){ vec3 Lh=uHead.xyz-P; float dh=dot(Lh,Lh); vec3 ld=Lh*inversesqrt(dh);
      float cone=smoothstep(.72,.96,dot(-ld,vec3(-.08,-.12,-.989)));
      c+=vec3(1.,.92,.78)*uHead.w*cone*max(dot(n,ld),0.)/(1.+dh*.0035); }
  }
  return c;
}
`;
const LIT_FS = G_TONE + G_LIGHT + `
in vec3 vP, vN, vT; in vec4 vC; in float vE; in vec4 vFog;
uniform sampler2D uDet; uniform vec3 uCam; uniform vec2 uDK; out vec4 o;
void main(){
  vec3 n=normalize(vN); vec3 an=abs(n);
  vec2 uv=an.y>.55?vT.xz:(an.x>an.z?vT.zy:vT.xy);
  vec4 d=texture(uDet,uv*uDK.x);
  vec3 bump=an.y>.55?vec3(d.g-.5,0.,d.b-.5):(an.x>an.z?vec3(0.,d.b-.5,d.g-.5):vec3(d.g-.5,d.b-.5,0.));
  float gl=vC.a;
  n=normalize(n+bump*(1.1-.9*gl)*uDK.y);
  vec3 alb=vC.rgb*(1.+uDK.y*((.74+.5*d.r)*(.82+.36*d.a)-1.));
  alb*=.9+.2*texture(uDet,uv*uDK.x*5.7).r;
  vec3 V=normalize(uCam-vP);
  float nl=dot(n,uSun);
  vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5);
  vec3 c=alb*(uSunC*max(nl,0.)+amb+localLight(vP,n));
  vec3 Hh=normalize(V+uSun); float nh=max(dot(n,Hh),0.);
  float fr=pow(1.-max(dot(n,V),0.),4.);
  c+=uSunC*pow(nh,mix(10.,180.,gl))*gl*(.2+1.3*gl)*step(0.,nl);
  c+=amb*fr*(.14+1.8*gl);
  c+=vC.rgb*vE*5.5;
  c=mix(c,vFog.rgb,vFog.a*(1.-min(vE,1.)*.6));
  o=vec4(tonemap(c),bloomW(c));
}`;
const VS_ATTR = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aE;
uniform mat4 uVP; out vec3 vP, vN, vT; out vec4 vC; out float vE; out vec4 vFog;`;
const VS_BODY = { // each defines: vec3 P (world), vec3 N, vec3 T (texture space), vec3 col, float em
  stat: `uniform mat4 uM; uniform vec3 uTint;
#define WORLD vec3 P=(uM*vec4(aP,1.)).xyz; vec3 N=mat3(uM)*aN; vec3 T=aP; vec3 col=aC.rgb*uTint; float em=aE.x;`,
  skin: `uniform mat4 uBn[22]; uniform vec3 uCoat, uSilk;
#define WORLD int b=int(aE.y+.5); vec3 P=(uBn[b]*vec4(aP,1.)).xyz; vec3 N=mat3(uBn[b])*aN; vec3 T=aP; vec3 col=aC.rgb; float em=aE.x; if(em>2.5){ col*=uSilk; em=0.; } else if(em>1.5){ col*=uCoat; em=0.; }`,
  inst: `layout(location=4) in vec3 iP; layout(location=5) in vec4 iR; layout(location=6) in vec3 iT; uniform float uTime;
#define WORLD float cs=cos(iR.x), sn=sin(iR.x); vec3 q=aP*vec3(iR.y,iR.z,iR.y); float sw=aE.y*iR.w; q.x+=sw*sin(uTime*1.7+iP.x*.31+iP.z*.23+q.y*.4)*(.05+.03*q.y); q.z+=sw*cos(uTime*1.3+iP.x*.17+q.y*.3)*.04; vec3 P=vec3(q.x*cs+q.z*sn,q.y,-q.x*sn+q.z*cs)+iP; vec3 N=vec3(aN.x*cs+aN.z*sn,aN.y,-aN.x*sn+aN.z*cs); vec3 T=q; vec3 col=aC.rgb*iT; float em=aE.x;`
};
const litVS = k => VS_ATTR + G_FOGV + VS_BODY[k] + `
void main(){ WORLD vP=P; vN=N; vT=T; vC=vec4(col,aC.a); vE=em; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
const shVS = k => `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aE;
uniform mat4 uVP; uniform vec3 uCam, uSun; uniform float uShFar; out float vF;` + VS_BODY[k] + `
void main(){ WORLD float h=max(P.y,0.); vec2 g=P.xz-uSun.xz*(h/max(uSun.y,.2)); vF=clamp(length(vec3(g.x,0.,g.y)-uCam)/uShFar,0.,1.); vF=max(vF*vF,smoothstep(3.,9.,h)); gl_Position=uVP*vec4(g.x,.03+h*.002,g.y,1.); }`;
const FOL_DECL = `layout(location=4) in vec3 iP; layout(location=5) in vec4 iR; layout(location=6) in vec3 iT; uniform float uTime; out vec2 vUV;
#define FOLW float cs=cos(iR.x), sn=sin(iR.x); vec3 q=aP*vec3(iR.y,iR.z,iR.y); float sw=aE.y*iR.w; q.x+=sw*sin(uTime*1.7+iP.x*.31+iP.z*.23+q.y*.4)*(.05+.03*q.y); q.z+=sw*cos(uTime*1.3+iP.x*.17+q.y*.3)*.04; vec3 P=vec3(q.x*cs+q.z*sn,q.y,-q.x*sn+q.z*cs)+iP; float tl=aN.z; vUV=(aN.xy*.96+.02)*.5+vec2(mod(tl,2.),floor(tl*.5))*.5;
`;
const FOL_VS = VS_ATTR + G_FOGV + FOL_DECL + `
void main(){ FOLW vec3 ln=normalize(vec3(aP.x,(aP.y-aE.x)*.8+.4,aP.z)+1e-4); vP=P; vN=vec3(ln.x*cs+ln.z*sn,ln.y,-ln.x*sn+ln.z*cs); vT=q; vC=vec4(aC.rgb*iT,aC.a); vE=0.; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
const FOL_FS = G_TONE + G_LIGHT + `
in vec3 vP, vN; in vec4 vC; in vec4 vFog; in vec2 vUV; uniform sampler2D uFol; uniform vec3 uCam; out vec4 o;
void main(){
  vec4 t=texture(uFol,vUV); float cd=length(vP-uCam);
  if(t.a<mix(.42,.16,smoothstep(8.,70.,cd))) discard;
  vec3 alb=vC.rgb*t.rgb/max(t.a,.02); float ao=vC.a;
  vec3 n=normalize(vN), V=normalize(uCam-vP); float nl=dot(n,uSun);
  float wrap=max((nl+.5)/1.5,0.), back=pow(max(dot(-V,uSun),0.),3.);
  vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5)*(.35+.65*ao);
  vec3 c=alb*(uSunC*(wrap*wrap*ao+back*vec3(.35,.4,.12)*ao)*.8+amb+localLight(vP,n)*.45);
  c=mix(c,vFog.rgb,vFog.a);
  o=vec4(tonemap(c),0.);
}`;
const SHFOL_VS = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aE;
uniform mat4 uVP; uniform vec3 uCam, uSun; uniform float uShFar; out float vF;` + FOL_DECL + `
void main(){ FOLW float h=max(P.y,0.); vec2 g=P.xz-uSun.xz*(h/max(uSun.y,.2)); vF=clamp(length(vec3(g.x,0.,g.y)-uCam)/uShFar,0.,1.); vF=max(vF*vF,smoothstep(4.,12.,h)*.8); gl_Position=uVP*vec4(g.x,.03,g.y,1.); }`;
const SHFOL_FS = `in float vF; in vec2 vUV; uniform sampler2D uFol; uniform vec3 uShC; out vec4 o; void main(){ if(textureLod(uFol,vUV,2.).a<.3) discard; o=vec4(vec3(vF),1.); }`;
const SH_FS = `in float vF; uniform vec3 uShC; out vec4 o; void main(){ o=vec4(mix(uShC,vec3(1.),vF),1.); }`;
const TERR_VS = `layout(location=0) in vec2 aP;
uniform mat4 uVP; uniform sampler2D uFbm; uniform float uZb; uniform vec2 uOrg; uniform vec4 uTA0,uTA1,uTB0,uTB1;
out vec3 vP, vN; out vec4 vFog; out float vBl;` + G_FOGV + `
float th(vec2 p, vec4 a, vec4 b){
  float ax=abs(p.x+.75); float side=smoothstep(a.x,a.y,ax); side*=1.-b.w*step(p.x,0.);
  float n=textureLod(uFbm,p/260.,0.).r, n2=textureLod(uFbm,p/71.+.37,0.).b;
  float h=side*(a.z+a.w*n*1.6)*(.55+.9*n2)+b.x*(n2-.5)*2.*smoothstep(7.5,16.,ax);
  float d=b.y-p.x; if(d>0.&&b.y>-100.){ float w=b.w>.5?1e5:14.; h-=b.z*(min(d,w)-max(0.,d-w)*1.3); }
  return h;
}
float hgt(vec2 p){ float bl=smoothstep(uZb+30.,uZb-30.,p.y); return mix(th(p,uTA0,uTA1),th(p,uTB0,uTB1),bl); }
void main(){
  vec2 p=aP+uOrg; float h=hgt(p); float e=.6+abs(aP.y)*.01;
  vec3 n=normalize(vec3(h-hgt(p+vec2(e,0.)),e,h-hgt(p+vec2(0.,e))));
  vec3 P=vec3(p.x,h,p.y); vP=P; vN=n; vBl=smoothstep(uZb+30.,uZb-30.,p.y); vFog=fogOf(P); gl_Position=uVP*vec4(P,1.);
}`;
const TERR_FS = G_TONE + G_LIGHT + CITY_WETLAMP_GLSL + `
in vec3 vP, vN; in vec4 vFog; in float vBl;
uniform sampler2D uDet, uShM; uniform vec3 uCam; uniform vec3 uCA[5], uCB[5]; uniform vec4 uMA, uMB, uXA, uXB, uShO; uniform float uTime, uSpd;
out vec4 o;` + VOLC_TERR_GLSL + `
void main(){
  float bl=vBl; vec4 M=mix(uMA,uMB,bl), X=mix(uXA,uXB,bl);
  vec2 u1=vec2(vP.x*M.y,vP.z)*.9; vec4 d1=texture(uDet,u1); float cd=length(vP-uCam);
  if(uSpd>.02){ float k=uSpd*.13*smoothstep(30.,3.,cd); d1=(d1*2.+texture(uDet,u1+vec2(.013,k))+texture(uDet,u1-vec2(.011,k)))*.25; } // the ground streaks under you at speed
  vec4 d2=texture(uDet,vP.xz*.037+vec2(uTime*.012,uTime*.007)*X.z);
  float ax=abs(vP.x+.75);
  float tm=1.-smoothstep(5.6,7.2,ax+(d2.a-.5)*2.4+(d1.r-.5)*.8);
  float slope=1.-vN.y; float rk=smoothstep(.16,.42,slope+(d2.a-.5)*.25);
  vec3 cT=mix(mix(uCA[0],uCB[0],bl),mix(uCA[1],uCB[1],bl),clamp(d2.a*.9+.05+(d1.r-.5)*.6,0.,1.));
  vec3 cG=mix(mix(uCA[2],uCB[2],bl),mix(uCA[3],uCB[3],bl),clamp(d2.a*1.5-.25,0.,1.));
  vec3 cR=mix(uCA[4],uCB[4],bl); cR*=.72+.5*smoothstep(.2,.8,fract(vP.y*.23+d2.a*.7));
  // worn racing line: slightly darker, hoof-churned down the middle of the track
  cT*=1.-.22*smoothstep(4.5,0.,ax)*smoothstep(.35,.7,d1.r+d2.a*.3);
  vec3 alb=mix(mix(cG,cR,rk),cT,tm);
  alb*=.74+.52*d1.r;
  float nearK=smoothstep(34.,6.,cd);
  // groomed, hoof-churned dirt: harrow lines along the track, darker pocks where hooves dug in
  float fur=sin(vP.x*31.+d2.a*9.)*tm*nearK*(1.-uSpd*.5); float pock=smoothstep(.60,.72,d1.a)*tm;
  alb*=(1.+.05*fur)*(1.-.20*pock);
  // grass: blade-streaked, wind-shimmered
  float gk=X.z*(1.-tm)*(1.-rk);
  if(gk>.01){ vec4 gb=texture(uDet,vec2(vP.x*4.3+vP.z*.9,vP.z*.8-vP.x*.3)); alb*=1.+gk*((gb.r-.5)*.9*nearK+.5*(d2.r-.45)); alb=mix(alb,alb*vec3(1.25,1.2,.6),gk*smoothstep(.62,.8,d2.g)*.5); }
  vec3 n=normalize(vN+vec3((d1.g-.5)*M.x*1.7+fur*.10+pock*(d1.g-.5)*1.2,0.,(d1.b-.5)*M.x*1.7+pock*(d1.b-.5)*1.2));
  if(X.y>.01){ float bal=X.y*smoothstep(1.2,0.,abs(vP.x-10.55)-3.3); if(bal>.01){ vec4 gv=texture(uDet,vP.xz*2.3); float st=smoothstep(.35,.65,gv.r); alb=mix(alb,mix(vec3(.060,.056,.052),vec3(.21,.20,.185),st)*(.7+.6*d1.a),bal); n=normalize(n+vec3(gv.g-.5,0.,gv.b-.5)*1.6*bal); } }
  // contact shadows: blurred shadow map, darkening only the direct light
  vec2 sg=vP.xz-uSun.xz*(max(vP.y,0.)/max(uSun.y,.2)); vec2 su=(sg-uShO.xy)*uShO.zw*.5+.5; float se=1.7/1024.;
  float sh=(texture(uShM,su).r*2.+texture(uShM,su+vec2(se,se)).r+texture(uShM,su+vec2(-se,se)).r+texture(uShM,su+vec2(se,-se)).r+texture(uShM,su+vec2(-se,-se)).r)/6.;
  sh=mix(1.,sh,.93);
  float wet=X.x>-50.?smoothstep(X.x,X.x-.32,vP.y):0.;
  alb*=1.-.5*wet;
  vec3 V=normalize(uCam-vP);
  float nl=max(dot(n,uSun),0.);
  vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5);
  vec3 c=alb*(uSunC*nl*sh+amb*(.82+.18*sh)+localLight(vP,n));
  vec3 Hh=normalize(V+uSun); float nh=max(dot(n,Hh),0.);
  float fr=pow(1.-max(dot(n,V),0.),5.);
  c+=uSunC*pow(nh,120.)*M.z*smoothstep(.62,.9,d1.r)*.16*alb*sh;       // mineral glints
  c+=uSunC*pow(nh,24.)*.03*M.z*alb*sh;
  c=mix(c,vFog.rgb*.9+uAmbS*.6,wet*(.10+.75*fr)); vec3 gl2=uSunC*pow(nh,420.)*wet*5.*sh; c+=gl2; // wet sand mirrors the sky
  if(X.x>20.) c+=cityWetLamp(vP,n,V,d1.r,uCam)*wet;
  vec3 lvc=X.w>.01?lavaCracks(vP,tm,X.w):vec3(0.); c+=lvc;
  c=mix(c,vFog.rgb,vFog.a);
  o=vec4(tonemap(c),bloomW(gl2+lvc*(1.-vFog.a)));
}`;
const SKY_VS = `layout(location=0) in vec2 aP; uniform mat3 uCamR; uniform vec2 uTan; out vec2 vUV; out vec3 vD;` + PANO_GLSL + `
void main(){ vec3 d=uCamR*vec3(aP.x*uTan.x,aP.y*uTan.y,-1.); vD=d; vUV=aP; gl_Position=vec4(aP,1.,1.); }`;
const SKY_FS = G_TONE + PANO_GLSL + `in vec2 vUV; in vec3 vD; uniform sampler2D uPanoA, uPanoB, uFbm; uniform float uPB, uTime; uniform vec3 uSun, uSunC, uClL, uClS; uniform vec4 uCl; uniform vec2 uDisc; out vec4 o;
void main(){
  vec3 d=normalize(vD); vec2 uv=panoUV(d);
  vec4 a=texture(uPanoA,uv); vec3 c=a.rgb*a.rgb*4.; float vis=a.a;
  if(uPB>.001){ vec4 b=texture(uPanoB,uv); c=mix(c,b.rgb*b.rgb*4.,uPB); vis=mix(vis,b.a,uPB); }
  float mu=max(dot(d,uSun),0.);
  if(vis>.01&&d.y>.004){ // clouds: a curved shell, drifting slowly
    vec2 p=d.xz/(d.y+.16)*uCl.y+vec2(.13,.37)+vec2(uTime*.011,uTime*.004); vec2 sd=normalize(uSun.xz+1e-4)*.06;
    float n=texture(uFbm,p*.045).a*.58+texture(uFbm,p*.11+.5+vec2(uTime*.0012,0.)).r*.27+texture(uFbm,p*.31).b*.15;
    float n2=texture(uFbm,(p+sd)*.045).a*.58+texture(uFbm,(p+sd)*.11+.5).r*.27+.075;
    float dn=smoothstep(uCl.x,uCl.x+uCl.z,n)*smoothstep(.0,.08,d.y)*.93;
    float li=clamp((n-n2)*7.+.55,0.,1.); li=li*li*(3.-2.*li);
    vec3 cc=mix(uClS,uClL,li)+uClL*pow(mu,10.)*(1.-dn*.5)*.6;
    cc=mix(cc,c,smoothstep(.25,.0,d.y)*.7); // clouds near the horizon sink into the haze
    float ca=dn*vis; c=mix(c,cc,ca); vis*=1.-dn;
  }
  c+=uSunC*uDisc.y*smoothstep(uDisc.x,uDisc.x+(1.-uDisc.x)*.4,mu)*vis;
  o=vec4(tonemap(c),bloomW(c));
}`;
const WATER_VS = `layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec4 uRect; uniform float uY; out vec3 vP; out vec4 vFog;` + G_FOGV + `
void main(){ vec3 P=vec3(mix(uRect.x,uRect.z,aP.x),uY,mix(uRect.y,uRect.w,aP.y)); vP=P; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
const WATER_FS = G_TONE + G_LIGHT + PANO_GLSL + CITY_WATERMIRROR_GLSL + `uniform sampler2D uPanoA; uniform float uMir; in vec3 vP; in vec4 vFog; uniform sampler2D uDet; uniform vec3 uCam, uShal, uDeep, uSand; uniform vec4 uEdge, uShore; uniform float uTime; out vec4 o;
void main(){
  vec2 uv=vP.xz;
  vec4 a=texture(uDet,uv*.085+vec2(uTime*.021,uTime*.034)); vec4 b=texture(uDet,uv*.29-vec2(uTime*.05,uTime*.023));
  vec3 n=normalize(vec3((a.g-.5)*.9+(b.g-.5)*.55,1.,(a.b-.5)*.9+(b.b-.5)*.55));
  vec3 V=normalize(uCam-vP); float fr=.025+.975*pow(1.-max(dot(n,V),0.),5.);
  vec3 Rr=reflect(-V,n); Rr.y=abs(Rr.y);
  vec3 skyR=mix(vFog.rgb*.55+uAmbS*.5,uAmbS*1.7,clamp(Rr.y*1.6,0.,1.)); if(uMir>.5) skyR=cityWaterMirror(uPanoA,Rr,skyR); fr=min(fr,.62);
  float sh=uShore.x-vP.x; float lap=sin(uTime*.9+vP.z*.21)*.35+sin(uTime*.55+vP.z*.083)*.5;
  float dep=uEdge.w<.5?clamp(sh*uShore.y,0.,1.):.3;
  vec3 lightW=uSunC*.26*max(uSun.y,0.)+uAmbS*.62+localLight(vP,vec3(0.,1.,0.))*.4;
  vec3 body=mix(uShal,uDeep,dep)*lightW;
  body=mix(uSand*(uSunC*.35*max(uSun.y,0.)+uAmbS*.6),body,clamp(dep*3.+.25,0.,1.));
  vec3 c=mix(body,skyR,fr);
  float sp=pow(max(dot(Rr,uSun),0.),300.)*10.+pow(max(dot(Rr,uSun),0.),40.)*.25;
  c+=uSunC*sp*smoothstep(.3,.75,b.r+a.a*.3);
  float alpha=1.;
  if(uEdge.w<.5){ float foam=smoothstep(1.6,.0,sh*uShore.z+lap)*smoothstep(.25,.6,b.r+a.a*.35)+smoothstep(.75,.0,sh*uShore.z+lap); c=mix(c,vec3(.95)*(uSunC*.55*max(uSun.y,0.)+uAmbS),clamp(foam,0.,1.)*.85); }
  else { float ed=uEdge.y-abs(vP.z-uEdge.x)+(b.a-.5)*.5; alpha=smoothstep(0.,uEdge.z*.5,ed); float wtr=smoothstep(uEdge.z*.45,uEdge.z,ed); c=mix(uSand*.35*(uSunC*max(uSun.y,0.)+uAmbS),c,wtr); c=mix(c,vec3(.9)*(uSunC*.5+uAmbS),smoothstep(uEdge.z*1.5,uEdge.z,ed)*wtr*smoothstep(.45,.7,b.r)*.5); }
  if(uEdge.w<.5&&uShore.w>.5){ float cd=length(vP-uCam); c=mix(c,vFog.rgb,(1.-exp(-cd*.0011))*.8); alpha=1.-smoothstep(uShore.w*.55,uShore.w*.97,cd); } else c=mix(c,vFog.rgb,vFog.a);
  o=vec4(tonemap(c),alpha);
}`;
const PART_VS = `layout(location=0) in vec4 iA; layout(location=1) in vec4 iC; layout(location=2) in float iK;
uniform mat4 uVP; uniform vec3 uR, uU; out vec2 vQ; out vec4 vC; out float vK; out vec4 vFog;` + G_FOGV + `
void main(){ vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; vQ=q; vC=iC; vK=iK; if(iK<.5) vC.a*=smoothstep(1.2,6.,length(iA.xyz-uCam)); vec3 P=iA.xyz+(uR*q.x+uU*q.y)*iA.w; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
const PART_FS = G_TONE + `in vec2 vQ; in vec4 vC; in float vK; in vec4 vFog; uniform vec3 uSunC, uAmbS, uSun; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float f=1.-r;
  if(vK<.5){ vec3 c=vC.rgb*(uSunC*(.06+.30*max(uSun.y,0.))+uAmbS*.8); c=mix(c,vFog.rgb,vFog.a); float a=vC.a*f*f*(1.-vFog.a); o=vec4(tonemap(c)*a,a); }
  else if(vK<1.5){ float a=vC.a*f*f; o=vec4(vC.rgb*a*1.6,0.); }
  else if(vK>3.5){ vec2 q=abs(vQ); float a=vC.a*f*(exp(-q.x*q.y*150.)*f*.9+exp(-r*30.)*1.6); o=vec4(vC.rgb*a,0.); }
  else { vec3 c=vC.rgb*(uSunC*.3+uAmbS*1.2+ (vK>2.5?uSunC*.5:vec3(0.))); float a=vC.a*smoothstep(0.,.3,f); o=vec4(tonemap(c)*a,a); }
}`;
const DOWN_FS = `in vec2 vUV; uniform sampler2D uT; uniform vec2 uPx; out vec4 o;
void main(){ vec4 a=texture(uT,vUV+uPx*vec2(-1.,-1.)), b=texture(uT,vUV+uPx*vec2(1.,-1.)), c=texture(uT,vUV+uPx*vec2(-1.,1.)), d=texture(uT,vUV+uPx*vec2(1.,1.));
  o=vec4((a.rgb*a.a+b.rgb*b.a+c.rgb*c.a+d.rgb*d.a)*.25,1.); }`;
const BLUR_FS = `in vec2 vUV; uniform sampler2D uT; uniform vec2 uD; out vec4 o;
void main(){ o=vec4(texture(uT,vUV).rgb*.227+(texture(uT,vUV+uD*1.385).rgb+texture(uT,vUV-uD*1.385).rgb)*.316+(texture(uT,vUV+uD*3.231).rgb+texture(uT,vUV-uD*3.231).rgb)*.070,1.); }`;
const COMP_FS = (blur, aa) => `in vec2 vUV; uniform sampler2D uT, uBloom; uniform vec4 uK, uVan; uniform vec2 uSeed, uPx; out vec4 o;
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 dv=vUV-uVan.xy; vec3 c=texture(uT,vUV).rgb;
` + (aa ? `  { vec3 nw=texture(uT,vUV+uPx*vec2(-1.,-1.)).rgb, ne=texture(uT,vUV+uPx*vec2(1.,-1.)).rgb, sw=texture(uT,vUV+uPx*vec2(-1.,1.)).rgb, se=texture(uT,vUV+uPx*vec2(1.,1.)).rgb;
    float lnw=lum(nw), lne=lum(ne), lsw=lum(sw), lse=lum(se), lm=lum(c), mn=min(lm,min(min(lnw,lne),min(lsw,lse))), mx=max(lm,max(max(lnw,lne),max(lsw,lse)));
    if(mx-mn>max(.03,mx*.1)){ vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),(lnw+lsw)-(lne+lse)); float rcp=1./(min(abs(dir.x),abs(dir.y))+max((lnw+lne+lsw+lse)*.03,.008)); dir=clamp(dir*rcp,-6.,6.)*uPx;
      vec3 A=.5*(texture(uT,vUV+dir*(1./3.-.5)).rgb+texture(uT,vUV+dir*(2./3.-.5)).rgb); vec3 Bq=A*.5+.25*(texture(uT,vUV-dir*.5).rgb+texture(uT,vUV+dir*.5).rgb); float lb=lum(Bq); c=(lb<mn||lb>mx)?A:Bq; } }
` : ``) + (blur ? `  float am=uVan.z*smoothstep(.22,.5,abs(dv.x))*smoothstep(uVan.w,uVan.w+.22,vUV.y);
  if(am>.002){ float j=hash(gl_FragCoord.xy+uSeed)*.25; c=(c+texture(uT,vUV-dv*am*(.25+j)).rgb+texture(uT,vUV-dv*am*(.5+j)).rgb+texture(uT,vUV-dv*am*(.75+j)).rgb)*.25; }
` : ``) + `
  c+=texture(uBloom,vUV).rgb*uK.x;
  vec2 q=vUV-.5; c*=1.-dot(q,q)*uK.y;
  c=mix(c,c*c*(3.-2.*c),.22);
  c+=(hash(gl_FragCoord.xy+uSeed*1.7)-.5)*uK.z;
  c=mix(c,vec3(1.),uK.w);
  o=vec4(c,1.);
}`;

// ───────────────────────── GPU resources ─────────────────────────
const PR = {};
let terrVAO = null, terrN = 0, skyVAO = null, skyN = 0, quadVAO = null, partVAO = null, partBuf = null, partData = new Float32Array((NP + 3 + HORN_NS) * 9);
const FB = { w: 0, h: 0, ms: 0, scene: null, sceneTex: null, ds: null, msFbo: null, msC: null, msD: null, b: [] };
let msaaWanted = 0;
const PROPI = {}; // instanced scenery
function initPrograms() {
  PR.stat = mkProg('lit.stat', litVS('stat'), LIT_FS); PR.inst = mkProg('lit.inst', litVS('inst'), LIT_FS);
  PR.shStat = mkProg('sh.stat', shVS('stat'), SH_FS); initHorseProg(); PR.shInst = mkProg('sh.inst', shVS('inst'), SH_FS);
  PR.fol = mkProg('fol', FOL_VS, FOL_FS); PR.shFol = mkProg('sh.fol', SHFOL_VS, SHFOL_FS);
  PR.terr = mkProg('terr', TERR_VS, TERR_FS); PR.sky = mkProg('sky', SKY_VS, SKY_FS); PR.water = mkProg('water', WATER_VS, WATER_FS); PR.lava = mkProg('lava', WATER_VS, lavaFS()); PR.part = mkProg('part', PART_VS, PART_FS);
  PR.down = mkProg('down', FSQ_VS, DOWN_FS); PR.blur = mkProg('blur', FSQ_VS, BLUR_FS); PR.comp = mkProg('comp', FSQ_VS, COMP_FS(false, false)); PR.compB = mkProg('compB', FSQ_VS, COMP_FS(true, false)); PR.compA = mkProg('compA', FSQ_VS, COMP_FS(false, true)); PR.compAB = mkProg('compAB', FSQ_VS, COMP_FS(true, true));
}
function initGeometry() {
  // terrain: camera-following grid, dense near the track and near the camera
  const NX = 56, NZ = 110, xs = [], zs = [];
  for (let i = 0; i <= NX; i++) { const s = i / NX * 2 - 1; xs.push(Math.sign(s) * Math.pow(Math.abs(s), 1.9) * 150); }
  for (let j = 0; j <= NZ; j++) { const t = j / NZ; zs.push(9 - (FAR + 30) * Math.pow(t, 1.55)); }
  const tv = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) tv.push(xs[i], zs[j], xs[i + 1], zs[j], xs[i + 1], zs[j + 1], xs[i], zs[j], xs[i + 1], zs[j + 1], xs[i], zs[j + 1]);
  terrN = tv.length / 2;
  const mk2 = (arr) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return v; };
  terrVAO = mk2(tv);
  const sv = [], SN = 36;
  for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const x0 = i / SN * 2 - 1, x1 = (i + 1) / SN * 2 - 1, y0 = j / SN * 2 - 1, y1 = (j + 1) / SN * 2 - 1; sv.push(x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1); }
  skyN = sv.length / 2; skyVAO = mk2(sv);
  quadVAO = mk2([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  partVAO = gl.createVertexArray(); gl.bindVertexArray(partVAO); partBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, partBuf); gl.bufferData(gl.ARRAY_BUFFER, partData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 36, 0); gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 36, 16); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 36, 32); gl.vertexAttribDivisor(2, 1); gl.bindVertexArray(null);
}
// CPU mirror of the terrain height (for placing scenery)
function thJS(B, x, z) {
  const ax = Math.abs(x - PXC); let side = smooth((ax - B.tSide[0]) / (B.tSide[1] - B.tSide[0])); if (B.seaOpen && x < 0) side = 0;
  const n = fbmAt(0, x / 260, z / 260), n2 = fbmAt(2, x / 71 + 0.37, z / 71 + 0.37);
  let h = side * (B.tAmp[0] + B.tAmp[1] * n * 1.6) * (0.55 + 0.9 * n2) + B.tAmp[2] * (n2 - 0.5) * 2 * smooth((ax - 7.5) / 8.5);
  const d = B.tSea[0] - x; if (d > 0 && B.tSea[0] > -100) { const w = B.seaOpen ? 1e5 : 14; h -= B.tSea[1] * (Math.min(d, w) - Math.max(0, d - w) * 1.3); }
  return h;
}
// every level is its own world: absolute stage S (0-7) = biome BIO[S], scenery set PROPS[S] (built on first use), track z from
// -lv*SL (start line) to -(lv+1)*SL (finish line) with lv = S & 3. There is no blend between neighbouring stages any more.
const PROPS = []; let curStage = -1, propB = null;
function terrH(x, z) { return thJS(propB || BIO[curStage < 0 ? 0 : curStage], x, z); }
function setStage(S) {
  if (S === curStage) return; curStage = S;
  panoNeed(S);
  if (!PROPS[S]) PROPS[S] = stageProps(S);
  for (const k in PROPI) delete PROPI[k]; Object.assign(PROPI, PROPS[S]);
  if (VEN.ok) venuePlace(S);
}
function initProps() { for (let S = 0; S < 8; S++) PROPS[S] = null; }
function stageProps(S) {
  const PROPI = {};
  const L_ = {}; const add0 = (name, x, z, rot, sxz, sy, tint, sway, y) => { (L_[name] || (L_[name] = [])).push([x, y === undefined ? terrH(x, z) - 0.04 : y, z, rot, sxz, sy, sway || 0, tint[0], tint[1], tint[2]]); };
  const W1 = [1, 1, 1], add = (name, x, z, rot, sxz, sy, tint, sway, y) => {
    if (name === 'pine') { add0('pineT', x, z, rot, sxz, sy, W1, 0, y); add0('pineF', x, z, rot, sxz, sy, tint, sway, y); }
    else if (name === 'tree') { add0('tree', x, z, rot, sxz, sy, W1, 0, y); add0('treeF', x, z, rot, sxz, sy, tint, sway, y); }
    else if (name === 'palm') { add0('palm', x, z, rot, sxz, sy, tint, sway, y); add0('palmF', x, z, rot, sxz, sy, tint, sway, y); }
    else add0(name === 'bush' ? 'bushF' : name === 'shrub' ? 'sageF' : name, x, z, rot, sxz, sy, tint, sway, y); };
  const r = mulberry(4242), side = () => r() < 0.5 ? -1 : 1, lat = (a, b, pw) => a + (b - a) * Math.pow(r(), pw || 1.6);
  propB = BIO[S];
  for (let s = S; s <= S; s++) {
    const lv = S & 3, z0 = -lv * SL + 44, z1 = -(lv + 1) * SL - 440, len = z0 - z1, zr = () => z0 - r() * len, B = BIO[s];
    const railT = B.railT || B.railTint || [[0.42, 0.29, 0.17], [0.86, 0.86, 0.84], [0.62, 0.55, 0.44], [0.8, 0.8, 0.82]][s] || W1;
    if (!B.noRails) for (let z = z0; z > z1; z -= 4) { add('rail', PX0 - 0.55, z, 0, 1, 1, railT, 0, -0.02); if (s !== 3) add('rail', PX1 + 0.55, z, 0, 1, 1, railT, 0, -0.02); else add('rail', PX1 + 0.35, z, 0, 1, 0.8, railT, 0, -0.02); }
    const dens = len / SL;
    if (B.props) B.props(add, r, z0, z1);
    else if (s === 0) {
      for (let i = 0; i < 190 * dens; i++) { const sc = 0.4 + Math.pow(r(), 2.2) * 2.8; add('drock', PXC + side() * lat(8.5 + sc, 75), zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.7), jit([0.50, 0.26, 0.13], r, 0.4)); }
      for (let i = 0; i < 20 * dens; i++) { const sc = 0.7 + r() * 1.6; add('spire', PXC + side() * lat(34, 110, 1.2), zr(), r() * 6.3, sc, sc * (0.8 + r() * 0.9), jit([0.56, 0.25, 0.12], r, 0.3)); }
      for (let i = 0; i < 60 * dens; i++) { const sc = 0.7 + r() * 0.7; add('saguaro', PXC + side() * lat(8.5, 60), zr(), r() * 6.3, sc, sc, jit([1, 1, 1], r, 0.3)); }
      for (let i = 0; i < 300 * dens; i++) { const sc = 0.5 + r() * 1.2; add('shrub', PXC + side() * lat(7.6, 55), zr(), r() * 6.3, sc, sc * (0.6 + r() * 0.6), jit([0.34, 0.33, 0.18], r, 0.5), 1); }
      for (let i = 0; i < 900 * dens; i++) { const sc = 0.8 + r() * 1.3; add('tuft', PXC + side() * lat(6.9, 34, 2.2), zr(), r() * 6.3, sc, sc, jit([0.36, 0.27, 0.13], r, 0.5), 1); }
    } else if (s === 1) {
      for (let i = 0; i < 520 * dens; i++) { const sd = side(), x = PXC + sd * lat(9.5, 120, 1.25); if (x < -13.5 && x > -43) continue; const sc = 0.7 + r() * 1.0; add('pine', x, zr(), r() * 6.3, sc, sc * (0.9 + r() * 0.5), jit([1, 1, 1], r, 0.45), 1); }
      for (let i = 0; i < 46 * dens; i++) { const x = PXC + side() * lat(10, 60); if (x < -13.5 && x > -43) continue; const sc = 0.8 + r() * 0.8; add('tree', x, zr(), r() * 6.3, sc, sc, jit([0.13, 0.27, 0.06], r, 0.4), 1); }
      for (let i = 0; i < 200 * dens; i++) { const x = PXC + side() * lat(8, 50); if (x < -15 && x > -41) continue; const sc = 0.5 + r() * 1.1; add('bush', x, zr(), r() * 6.3, sc, sc, jit([0.10, 0.22, 0.05], r, 0.5), 1); }
      for (let i = 0; i < 90 * dens; i++) { const sc = 0.3 + Math.pow(r(), 2) * 1.8; add('drock', PXC + side() * lat(7.8, 60), zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.6), jit([0.36, 0.36, 0.35], r, 0.3)); }
      for (let i = 0; i < 2400 * dens; i++) { const x = PXC + side() * lat(6.9, 28, 2.4); if (x < -16 && x > -41) continue; const sc = 0.8 + r() * 1.5; add('tuft', x, zr(), r() * 6.3, sc, sc, r() < 0.10 ? jit([0.55, 0.50, 0.2], r, 0.3) : jit([0.17, 0.33, 0.07], r, 0.6), 1); }
    } else if (s === 2) {
      for (let i = 0; i < 95 * dens; i++) { const sc = 0.75 + r() * 0.6; add('palm', PXC + lat(8.5, 70, 1.5), zr(), r() * 6.3, sc, sc * (0.85 + r() * 0.4), jit([1, 1, 1], r, 0.3), 1); }
      for (let i = 0; i < 60 * dens; i++) { const sc = 0.4 + Math.pow(r(), 2) * 2.2, sd = r() < 0.45; add('drock', sd ? -9 - r() * 9 : PXC + lat(8, 50), zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.6), jit([0.16, 0.15, 0.14], r, 0.3)); }
      for (let i = 0; i < 1300 * dens; i++) { const sc = 0.7 + r() * 0.9; add('tuft', PXC + lat(6.9, 45, 2.0), zr(), r() * 6.3, sc, sc * 1.3, jit([0.27, 0.31, 0.13], r, 0.5), 1); }
      for (let i = 0; i < 150 * dens; i++) { const sc = 0.6 + r() * 1.3; add('bush', PXC + lat(13, 70, 1.3), zr(), r() * 6.3, sc, sc, jit([0.10, 0.27, 0.07], r, 0.5), 1); }
    } else {
      for (let z = z0; z > z1; z -= 12) { add('railseg', TRAINX, z, 0, 1, 1, [1, 1, 1], 0, 0.0); add('railseg', TRAINX + 4.7, z, 0, 1, 1, [1, 1, 1], 0, 0.0); }
      for (let k = Math.ceil(z1 / 24); k * 24 + 12 < z0; k++) add('lamp', -8.3, k * 24 + 12, 0, 1, 1, [1, 1, 1], 0, -0.02);
      for (let z = z0 - 5; z > z1; z -= 36) add('pole', TRAINX + 9.2, z, 0, 1, 1, [1, 1, 1], 0);
      const hc = [[0.34, 0.16, 0.11], [0.40, 0.36, 0.30], [0.26, 0.26, 0.28], [0.42, 0.30, 0.2], [0.3, 0.2, 0.16]];
      for (let z = z0 - 8; z > z1; z -= 13 + r() * 6) { add('house' + ((r() * 3) | 0), -24 - r() * 9, z, (r() - 0.5) * 0.15, 1, 0.9 + r() * 0.3, jit(W1, r, 0.3)); }
      for (let z = z0 - 3; z > z1; z -= 13 + r() * 7) { add('house' + ((r() * 3) | 0), 30 + r() * 12, z, Math.PI + (r() - 0.5) * 0.15, 1, 0.9 + r() * 0.35, jit(W1, r, 0.3)); }
      for (let z = z0; z > z1; z -= 15 + r() * 9) { add('house' + ((r() * 3) | 0), -46 - r() * 14, z, (r() - 0.5) * 0.3, 1.2, 1.2 + r() * 0.5, jit(W1, r, 0.3)); add('house' + ((r() * 3) | 0), 52 + r() * 16, z, Math.PI, 1.2, 1.2 + r() * 0.6, jit(W1, r, 0.3)); }
      for (let i = 0; i < 110 * dens; i++) { const sd = side(), sc = 0.8 + r() * 0.9; add('tree', sd < 0 ? -11 - lat(0, 30) : 21 + lat(0, 35), zr(), r() * 6.3, sc, sc, jit([0.10, 0.19, 0.08], r, 0.4), 1); }
      for (let i = 0; i < 160 * dens; i++) { const sd = side(), sc = 0.5 + r() * 1.0; add('bush', sd < 0 ? -9 - lat(0, 14) : 16.5 + lat(0, 12), zr(), r() * 6.3, sc, sc, jit([0.09, 0.17, 0.07], r, 0.5), 1); }
      for (let i = 0; i < 600 * dens; i++) { const sd = side(), sc = 0.8 + r() * 1.3; add('tuft', sd < 0 ? PX0 - 0.8 - lat(0, 8, 2) : PX1 + 0.9 + r() * 1.2, zr(), r() * 6.3, sc, sc, jit([0.17, 0.26, 0.10], r, 0.6), 1); }
    }
  }
  for (const name in L_) {
    const arr = L_[name]; arr.sort((a, b) => b[2] - a[2]);
    const data = new Float32Array(arr.length * 10), zs = new Float32Array(arr.length);
    arr.forEach((a, i) => { data.set(a, i * 10); zs[i] = a[2]; });
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, geoVBO); bindGeoAttribs(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let k = 4; k <= 6; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); }
    gl.bindVertexArray(null);
    const big = name === 'spire' || name.slice(0, 5) === 'house' || name === 'pineT' || name === 'pineF' || name === 'palm' || name === 'palmF' || name === 'tree' || name === 'treeF' || name === 'pole' || name === 'lamp';
    const fol = name === 'tuft' || name.slice(-1) === 'F';
    PROPI[name] = { data, name, fol, m: MESH[name], buf, vao, zs, n: arr.length, far: name === 'tuft' ? 60 : name === 'sageF' || name === 'bushF' || name === 'rail' ? 170 : name === 'pineT' ? 200 : name === 'drock' ? 320 : FAR, shadow: name === 'tuft' ? 0 : name === 'pineT' ? 30 : big ? 80 : 40, lo: 0, hi: 0 };
    if (PROP_CFG2[name]) Object.assign(PROPI[name], PROP_CFG2[name]);
  }
  propB = null;
  return PROPI;
}
function propRange(P, zNear, zFar) { // zs sorted descending
  const zs = P.zs; let a = 0, b = P.n;
  while (a < b) { const m = (a + b) >> 1; if (zs[m] > zNear) a = m + 1; else b = m; }
  const lo = a; b = P.n;
  while (a < b) { const m = (a + b) >> 1; if (zs[m] >= zFar) a = m + 1; else b = m; }
  P.lo = lo; P.hi = a;
}
function drawProp(P, lo, hi) {
  if (hi <= lo) return;
  gl.bindVertexArray(P.vao); gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); const o = lo * 40;
  gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 40, o); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 40, o + 12); gl.vertexAttribPointer(6, 3, gl.FLOAT, false, 40, o + 28);
  gl.drawArraysInstanced(gl.TRIANGLES, P.m.first, P.m.count, hi - lo); stats.draws++; stats.tris += P.m.count / 3 * (hi - lo);
}
function initTargets(w, h, ms) {
  if (FB.w === w && FB.h === h && FB.ms === ms) return;
  const del = () => { if (FB.sceneTex) { gl.deleteTexture(FB.sceneTex); gl.deleteRenderbuffer(FB.ds); gl.deleteFramebuffer(FB.scene); } if (FB.msFbo) { gl.deleteRenderbuffer(FB.msC); gl.deleteRenderbuffer(FB.msD); gl.deleteFramebuffer(FB.msFbo); FB.msFbo = null; } for (const b of FB.b) { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); } FB.b = []; };
  del(); FB.w = w; FB.h = h; FB.ms = ms;
  FB.sceneTex = mkTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE, false);
  FB.scene = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, FB.scene); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, FB.sceneTex, 0);
  FB.ds = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, FB.ds);
  if (ms) {
    FB.msFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, FB.msFbo);
    FB.msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, FB.msC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, FB.msC);
    FB.msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, FB.msD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH24_STENCIL8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, FB.msD);
  } else { gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, FB.ds); }
  const bw = Math.max(8, w >> 2), bh = Math.max(8, h >> 2);
  for (let i = 0; i < 2; i++) { const t = mkTex(bw, bh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE, false), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); FB.b.push({ t, f, w: bw, h: bh }); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// ───────────────────────── per-frame state ─────────────────────────
const stats = { draws: 0, tris: 0, js: 0, jsAvg: 0, frames: 0 };
const cam = { x: 0, y: 2.4, z: 0, yaw: 0, pitch: -0.1, roll: 0, fov: 1.1, mode: 1, duckK: 0, pitchV: 0, latV: 0, blur: 0, bobY: 0 };
const mV = mNew(), mP = mNew(), mVP = mNew(), mCamR = mNew(), mM = mNew(), camR3 = new Float32Array(9);
const boneBuf = []; for (let i = 0; i < 6; i++) boneBuf.push(new Float32Array(NBONE * 16));
const dbgBuf = [], eyeV = [0, 0, 0];
const LT = { sun: [0, 1, 0], sunC: [1, 1, 1], ambS: [0, 0, 0], ambG: [0, 0, 0], fog: [0, 0, FAR], exp: 1, cl: [0, 0, 0, 0], clL: [0, 0, 0], clS: [0, 0, 0], shC: [1, 1, 1], disc: [0, 0], A: 0, B: 0, g: 0, tA: 0, tB: 0, zb: 0, lamp: 0, dustC: [1, 1, 1] };
const LAMP0 = [3.4, 24, -6.9, 6.2]; // street lamps: intensity, spacing along z, x, height
const l3 = (o, a, b, t) => { o[0] = lerp(a[0], b[0], t); o[1] = lerp(a[1], b[1], t); o[2] = lerp(a[2], b[2], t); return o; };
function updateLighting(camZ) {
  const g = 0, A = BIO[curStage], B = A; LT.A = LT.B = curStage; LT.g = 0;
  l3(LT.sun, A.sun, B.sun, g); const l = Math.hypot(LT.sun[0], LT.sun[1], LT.sun[2]); LT.sun[0] /= l; LT.sun[1] /= l; LT.sun[2] /= l;
  l3(LT.sunC, A.sunC, B.sunC, g); l3(LT.ambS, A.ambS, B.ambS, g); l3(LT.ambG, A.ambG, B.ambG, g); l3(LT.dustC, A.dustC, B.dustC, g);
  LT.fog[0] = lerp(A.fog[0], B.fog[0], g); LT.fog[1] = lerp(A.fog[1], B.fog[1], g); LT.exp = lerp(A.exp, B.exp, g);
  const sk = 1 - Math.sin(Math.PI * g) * 0.85; l3(LT.shC, A.shadow, B.shadow, g); for (let i = 0; i < 3; i++) LT.shC[i] = 1 - (1 - LT.shC[i]) * sk;
  LT.disc[0] = lerp(A.disc[0], B.disc[0], g); LT.disc[1] = lerp(A.disc[1], B.disc[1], g) * (1 - Math.sin(Math.PI * g));
  { const lp = A.lamp ? (A.lamp.length ? A.lamp : LAMP0) : null; LT.lampP = lp || LAMP0; LT.lamp = lp ? lp[0] / 3.4 : 0; } LT.bt = (Math.max(LT.sunC[0], LT.sunC[1], LT.sunC[2]) + Math.max(LT.ambS[0], LT.ambS[1], LT.ambS[2])) * LT.exp * 1.15 + 0.35;
  for (let i = 0; i < 4; i++) LT.cl[i] = lerp(A.cl[i], B.cl[i], g); l3(LT.clL, A.clL, B.clL, g); l3(LT.clS, A.clS, B.clS, g);
  LT.tA = LT.tB = curStage; LT.zb = -1e7;
}
const headL = [0, 0, 0, 0], mSh = new Float32Array(16), shO = [0, 0, 1, 1], SHN = 1024; let shFBO = null, shTex = null;
function initShadowMap() { shTex = mkTex(SHN, SHN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR, gl.CLAMP_TO_EDGE, false); shFBO = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFBO); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
function setCommon(u) {
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, mVP);
  if (u.uCam) gl.uniform3f(u.uCam, cam.x, cam.y, cam.z);
  if (u.uSun) gl.uniform3fv(u.uSun, LT.sun); if (u.uSunC) gl.uniform3fv(u.uSunC, LT.sunC); if (u.uAmbS) gl.uniform3fv(u.uAmbS, LT.ambS); if (u.uAmbG) gl.uniform3fv(u.uAmbG, LT.ambG);
  if (u.uFog) gl.uniform3fv(u.uFog, LT.fog); if (u.uExp) gl.uniform1f(u.uExp, LT.exp); if (u.uBT) gl.uniform1f(u.uBT, LT.bt);
  if (u.uShM) { gl.uniform1i(u.uShM, 5); gl.uniform4fv(u.uShO, shO); } if (u.uSpd) gl.uniform1f(u.uSpd, cam.streak);
  if (u.uPanoA) { gl.uniform1i(u.uPanoA, 1); gl.uniform1i(u.uPanoB, 2); gl.uniform1f(u.uPB, LT.g); }
  if (u.uDet) gl.uniform1i(u.uDet, 0); if (u.uFbm) gl.uniform1i(u.uFbm, 3);
  if (u.uLamp) { gl.uniform4f(u.uLamp, LT.lamp * 3.4, LT.lampP[1], LT.lampP[2], LT.lampP[3]); gl.uniform4fv(u.uHead, headL); }
  if (u.uTime) gl.uniform1f(u.uTime, time);
  if (u.uDK) gl.uniform2f(u.uDK, 1.25, 1);
  if (u.uShC) { gl.uniform3f(u.uShC, 0, 0, 0); gl.uniform1f(u.uShFar, 84); gl.uniformMatrix4fv(u.uVP, false, mSh); }
}
function drawMesh(m) { gl.drawArrays(gl.TRIANGLES, m.first, m.count); stats.draws++; stats.tris += m.count / 3; }
const obsMeshName = (o) => o.name === 'rock' ? (curStage === 0 ? 'rock0' : 'rock1') : o.name;
let fpView = false, rivDustT = 0;
const drawList = []; // static meshes this frame: [mesh, x, y, z, rotX, shadow]
function updateCamera(dt) {
  const p = R.p, tr = R.train, vs = state === 'paused' ? pausedFrom : state;
  const wantFP = (vs === 'playing' || vs === 'countdown' || vs === 'finishing') && !R.demo;
  if (camReset) { cam.mode = wantFP ? 0 : 1; camReset = false; plLat = 0; cam.duckK = 0; }
  cam.mode += clamp((wantFP ? 0 : 1) - cam.mode, -dt * 1.6, dt * 0.8);
  // lateral: onto the train roof and back
  let latT = 0;
  if (p.onT) latT = TRAINX;
  else if (tr.on && !p.onG && p.jumps === 2 && p.y > 50 && p.x > tr.x - TLEN - 20 && p.x < tr.x - LOCO + 80) latT = TRAINX;
  const pl0 = plLat; plLat += (latT - plLat) * Math.min(1, dt * (latT ? 6.5 : 8)); cam.latV = dt > 0 ? (plLat - pl0) / dt : 0;
  const dk = (p.duck || (inp.duck && !p.onG && !p.onT)) ? 1 : 0; cam.duckK += (dk - cam.duckK) * Math.min(1, dt * 14); p.duckK = cam.duckK;
  const px = plLat, py = p.y * SYM, pz = -p.x * SXM;
  const air = clamp(py / 0.5, 0, 1), sp = clamp(p.speed / 430, 0, 1.4), st = p.stumble > 0 ? Math.min(1, p.stumble * 3) : 0;
  // first-person rig: the eye rides on the horse's back
  poseHorse(boneBuf[5], px, py, pz, p, cam.mode < 0.3, time, 7.7); horseEye(boneBuf[5], cam.duckK, eyeV); hornUpdate(dt, p, boneBuf[5]);
  const k = cam.duckK, ex = eyeV[0], ey = eyeV[1], ez = eyeV[2];
  const base = portrait ? -0.19 : -0.19;
  const pt = base + clamp(p.vy * 0.00012, -0.11, 0.06) * (p.onG || p.onT ? 0 : 1) + k * 0.075 - st * 0.05 + 0.006 * Math.sin(p.ph + 2.4) * sp;
  cam.pitchV += (pt - cam.pitchV) * Math.min(1, dt * 9);
  const sh = shake * 0.0035;
  const fRoll = 0.008 * Math.sin(p.ph * 0.5) * sp + (p.stumble > 0 ? Math.sin(p.stumble * 26) * 0.09 * st : 0) - clamp(cam.latV * 0.012, -0.12, 0.12) + (Math.random() - 0.5) * sh * 0.6;
  // chase rig (menu / results)
  const cx = px + 3.3 + Math.sin(time * 0.23) * 1.2, cy = py * 0.35 + 3.1 + Math.sin(time * 0.31) * 0.25, cz = pz + (portrait ? 11.5 : 8.2);
  const tx = px - 1.2, ty = py * 0.35 + 1.7, tz = pz - 9;
  const cyaw = Math.atan2(-(tx - cx), -(tz - cz)), cpitch = Math.atan2(ty - cy, Math.hypot(tx - cx, tz - cz));
  const m = smooth(cam.mode);
  cam.x = lerp(ex, cx, m) + (Math.random() - 0.5) * sh; cam.y = lerp(ey, cy, m) + (Math.random() - 0.5) * sh; cam.z = lerp(ez, cz, m);
  // glance towards the train while it is alongside (it runs well off to the right, outside a portrait frame)
  { const rel = p.x - tr.x, near = tr.on && !p.onT && plLat < 0.5 && rel > -900 && rel < TLEN + 500 ? 1 : 0; cam.glance = (cam.glance || 0) + (near - (cam.glance || 0)) * Math.min(1, dt * 2.2); }
  cam.yaw = lerp(-(portrait ? 0.46 : 0.16) * smooth(cam.glance), cyaw, m); cam.pitch = lerp(cam.pitchV, cpitch, m) + (Math.random() - 0.5) * sh * 0.5; cam.roll = lerp(fRoll, 0, m);
  fpView = cam.mode < 0.3;
  // field of view: wider on a phone held upright; opens up with speed
  const b0 = 430 + 22 * lvAt(p.x), fast = clamp((p.speed - b0 * 1.08) / (b0 * 0.42), 0, 1) * (p.onG || p.y > 0 ? 1 : 0.6);
  const fT = (portrait ? 1.30 : 1.06) * (1 + 0.12 * fast + (p.star > 0 ? 0.04 : 0)) * lerp(1, portrait ? 0.82 : 0.9, m);
  cam.fov += (fT - cam.fov) * Math.min(1, dt * 5);
  cam.blur += ((fast * 0.11 + (p.star > 0 ? 0.04 : 0) + (p.onT ? 0.05 : 0)) * (1 - m) - cam.blur) * Math.min(1, dt * 5);
  cam.streak = (cam.streak || 0) + (clamp((p.speed - 400) / 260, 0, 1) * (p.onG ? 1 : 0.5) * (1 - m) - (cam.streak || 0)) * Math.min(1, dt * 4);
  const asp = FB.w / FB.h;
  mPersp(mP, cam.fov, asp, 0.06, 1200);
  mIdent(mV); mRotZ(mV, -cam.roll); mRotX(mV, -cam.pitch); mRotY(mV, -cam.yaw); mTrans(mV, -cam.x, -cam.y, -cam.z);
  const HDc = window.__hd;
  if (HDc && HDc.cam) { const c = HDc.cam, l = HDc.look, dx = l[0] - c[0], dy = l[1] - c[1], dz = l[2] - c[2]; cam.x = px + c[0]; cam.y = c[1]; cam.z = pz + c[2]; cam.yaw = Math.atan2(-dx, -dz); cam.pitch = Math.atan2(dy, Math.hypot(dx, dz)); cam.roll = 0; cam.fov = HDc.fov || 0.5; fpView = false;
    mPersp(mP, cam.fov, asp, 0.06, 1200); mIdent(mV); mRotX(mV, -cam.pitch); mRotY(mV, -cam.yaw); mTrans(mV, -cam.x, -cam.y, -cam.z); }
  mMul(mVP, mP, mV);
  mIdent(mCamR); mRotY(mCamR, cam.yaw); mRotX(mCamR, cam.pitch); mRotZ(mCamR, cam.roll);
  camR3[0] = mCamR[0]; camR3[1] = mCamR[1]; camR3[2] = mCamR[2]; camR3[3] = mCamR[4]; camR3[4] = mCamR[5]; camR3[5] = mCamR[6]; camR3[6] = mCamR[8]; camR3[7] = mCamR[9]; camR3[8] = mCamR[10];
  // presentation-only dust from the rivals' hooves (you ride through it)
  rivDustT -= dt;
  if (rivDustT <= 0 && state !== 'paused') {
    rivDustT = 0.05;
    for (const r of R.riv) { const dz = (r.x - p.x) * SXM; if (dz > 5 && dz < 70 && r.y === 0 && r.speed > 200 && Math.random() < 0.6) part3(0, LANE[r.i] + (Math.random() - 0.5) * 0.7, 0.15, -r.x * SXM + 0.9, (Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.6, 2 + Math.random() * 2, 0.9 + Math.random() * 0.5, 0.22 + Math.random() * 0.2, LT.dustC, (curStage & 3) === 3 ? 0.10 : 0.17, -0.3, 1.5); }
  }
}
function setTerrainUniforms(u) {
  const A = BIO[LT.tA], B = BIO[LT.tB];
  const pk = (b, i) => i === 0 ? [b.tSide[0], b.tSide[1], b.tAmp[0], b.tAmp[1]] : [b.tAmp[2], b.tSea[0], b.tSea[1], b.seaOpen];
  gl.uniform4fv(u.uTA0, pk(A, 0)); gl.uniform4fv(u.uTA1, pk(A, 1)); gl.uniform4fv(u.uTB0, pk(B, 0)); gl.uniform4fv(u.uTB1, pk(B, 1));
  gl.uniform1f(u.uZb, LT.zb); gl.uniform2f(u.uOrg, 0, cam.z);
  const cols = b => [].concat(b.cTrack, b.cTrack2, b.cGnd, b.cGnd2, b.cRock);
  gl.uniform3fv(u.uCA, cols(A)); gl.uniform3fv(u.uCB, cols(B));
  gl.uniform4f(u.uMA, A.tRip[0], A.tRip[1], A.tRip[2], 0); gl.uniform4f(u.uMB, B.tRip[0], B.tRip[1], B.tRip[2], 0);
  gl.uniform4f(u.uXA, A.wetH, A === BIO[3] ? 1 : 0, A.grass, A.lava || 0); gl.uniform4f(u.uXB, B.wetH, B === BIO[3] ? 1 : 0, B.grass, B.lava || 0);
}
const DBG_FS = `in vec2 vUV; uniform sampler2D uT; uniform float uExp; out vec4 o; void main(){ vec3 x=texture(uT,vUV).rgb; x=x*x*4.*uExp; vec3 c=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.); }`;
// pose the rivals that are in view (before the shadow pass); returns the bone buffers that cast shadows
const nhL = [];
function nhPre(p, dt, zNear, zFar) {
  nhL.length = 0; if (window.__hd && window.__hd.list) return nhL;
  if (!p.onT) nhL.push(boneBuf[5]);
  for (const r of R.riv) {
    const z = -r.x * SXM; r.vis = !(z > zNear + 3 || z < zFar + 40); if (!r.vis) continue;
    r.duckK = (r.duckK || 0) + ((r.duck ? 1 : 0) - (r.duckK || 0)) * Math.min(1, dt * 12);
    poseHorse(boneBuf[r.i], LANE[r.i], r.y * SYM, z, r, false, time, r.i * 1.9 + 1); if (z > cam.z - 80) nhL.push(boneBuf[r.i]);
  }
  return nhL;
}
function trainOn() { const tr = R.train, trZ = -tr.x * SXM; return tr.on && trZ < cam.z + 70 && trZ + TLEN * SXM > cam.z - FAR; }
// everything that casts onto the ground is drawn, flattened along the sun, into one top-down map (darkest wins)
function shadowPass(nh, trainVis) {
  const hx = 46, hz = 48, tex = hz * 2 / SHN, cz = Math.round((cam.z - 39) / tex) * tex;
  mSh.fill(0); mSh[0] = 1 / hx; mSh[9] = 1 / hz; mSh[13] = -cz / hz; mSh[15] = 1;
  shO[0] = 0; shO[1] = cz; shO[2] = 1 / hx; shO[3] = 1 / hz;
  gl.bindFramebuffer(gl.FRAMEBUFFER, shFBO); gl.viewport(0, 0, SHN, SHN); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST); gl.scissor(1, 1, SHN - 2, SHN - 2); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE);
  let u = useP(PR.shHorse); setCommon(u); gl.bindVertexArray(hVAO);
  for (const b of nh) { gl.uniformMatrix4fv(u.uBn, false, b); gl.uniform4fv(u.uHair, b.hair); drawH(HM.lo.all); }
  u = useP(PR.shStat); setCommon(u); gl.bindVertexArray(geoVAO);
  for (const d of drawList) { if (!d[5] || d[3] < cam.z - 90) continue; mIdent(mM); mTrans(mM, d[1], d[2], d[3]); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(d[0]); }
  if (trainVis) { mIdent(mM); mTrans(mM, TRAINX, 0.36, -R.train.x * SXM); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(curStage === 7 ? MESH.citytram : MESH.train); }
  venueDraw(1, 0);
  for (const pass of [PR.shInst, PR.shFol]) { if (!pass) continue; u = useP(pass); setCommon(u); if (u.uFol) { bindTex(6, texFol); gl.uniform1i(u.uFol, 6); }
    for (const name in PROPI) { const P = PROPI[name]; if (!P.shadow || (pass === PR.shFol) !== !!P.fol) continue; let hi = P.lo; const zs = P.zs, lim = cam.z - P.shadow; while (hi < P.hi && zs[hi] > lim) hi++; drawProp(P, P.lo, hi); } }
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.clearColor(0, 0, 0, 0);
  bindTex(5, shTex);
}
function render3D(dt) {
  const t0 = performance.now();
  if (window.__showPano != null) { if (!PR.dbg) PR.dbg = mkProg('dbg', FSQ_VS, DBG_FS); const u = useP(PR.dbg); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bindTex(0, panoTex[window.__showPano]); gl.uniform1i(u.uT, 0); gl.uniform1f(u.uExp, BIO[window.__showPano].exp); gl.bindVertexArray(fsqVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); return; }
  stats.draws = 0; stats.tris = 0;
  if (R.demo && R.race !== cup.race) newRace(true);                 // the menu backdrop shows the chosen cup's first level
  const p = R.p, tr = R.train;
  setStage(R.stage);
  if (state === 'menu' || state === 'finished') bakeIdle(R.race);   // the rest of this cup's panoramas, a strip a frame while nothing is racing
  updateCamera(dt);
  updateLighting(cam.z);
  if (state !== 'paused' && dt > 0) { const B = BIO[curStage]; if (B.ambient) B.ambient(dt); if (B.amb) sjAmbient(dt, B.amb, 1, cam.x, cam.y, cam.z); if (curStage === 7) cityFx(dt, clamp(p.x / L - R.level, 0, 1), cam.z); }
  const lx0 = R.level * L, lx1 = lx0 + L;                           // only this level's obstacles and pickups exist
  const pz = -p.x * SXM, zNear = cam.z + 9, zFar = cam.z - FAR;
  // train headlight
  headL[3] = 0;
  if (tr.on) { headL[0] = TRAINX; headL[1] = 2.3; headL[2] = -tr.x * SXM - 0.5; headL[3] = 16 * LT.lamp; }
  // ── collect visible statics ──
  drawList.length = 0;
  const obs = R.obs;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i]; const z = -o.x * SXM; if (z < zFar + 30) break; if (o.bx < lx0 || o.bx >= lx1) continue;
    if (o.kind === 'gap' && curStage === 7 && z < zNear + 12) { drawList.push([MESH.city_kerb, 0, 0, z + 0.9, 0, 0]); drawList.push([MESH.city_kerb, 0, 0, z - o.w * SXM - 0.9, 0, 0]); }
    if (z > zNear + 4 || o.dead || o.kind === 'gap') continue;
    let y = 0, rx = 0; if (o.kind === 'ball') y = o.y0 * SYM; if (o.vx) rx = -o.x * SXM / 0.62;
    drawList.push([MESH[obsMeshName(o)], 0, y, z, rx, o.vx ? 2 : 1]);
  }
  if (window.__hd && window.__hd.clean) drawList.length = 0;
  for (const g of R.gants) { const z = -g.x * SXM; if (z > zFar && z < zNear + 3) drawList.push([curStage === 7 ? (g.pass ? MESH.citygant1 : MESH.citygant0) : g.pass ? MESH.gant1 : MESH.gant0, TRAINX, 0, z, 0, 0]); }
  for (const name in PROPI) { const P = PROPI[name]; propRange(P, zNear, Math.max(zFar, cam.z - P.far)); }

  shadowPass(nhPre(p, dt, zNear, zFar), trainOn());
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.ms ? FB.msFbo : FB.scene);
  gl.viewport(0, 0, FB.w, FB.h);
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.STENCIL_TEST);
  gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  bindTex(0, texDet); bindTex(1, panoTex[LT.A]); bindTex(2, panoTex[LT.B]); bindTex(3, texFbm);

  // ── horses (skinned) ──
  let u = useP(PR.horse); setCommon(u); gl.bindVertexArray(hVAO); bindTex(4, texCoat); gl.uniform1i(u.uCoatT, 4); gl.uniform1f(u.uHairPass, 0);
  const nh = [], HD = window.__hd;
  const horse = (buf, ci, silk, rg) => { hornUniforms(u, ci === 5); gl.uniformMatrix4fv(u.uBn, false, buf); gl.uniform4fv(u.uHair, buf.hair); setCoat(u, ci, silk); drawH(rg); };
  if (HD && HD.list) {
    HD.list.forEach((h, i) => { const b = dbgBuf[i] || (dbgBuf[i] = new Float32Array(NBONE * 16)); h.duckK = h.duck || 0;
      poseHorse(b, plLat + h.x, h.y || 0, pz + h.z, h, !!h.fp, h.t != null ? h.t : time, h.seed || 1); horse(b, h.coat == null ? 5 : h.coat, h.coat == null || h.coat === 5 ? MYSILK : SILK[h.coat], HM[h.lod ? 'lo' : 'hi'][h.fp ? 'fp' : 'all']);
      if (h.fp) { drawH(HM.hands); updateReins(b, h); } nh.push(b); });
  } else {
    if (fpView) { horse(boneBuf[5], 5, MYSILK, HM.hi.fp); drawH(HM.hands); updateReins(boneBuf[5], p); } else horse(boneBuf[5], 5, MYSILK, HM.hi.all);
    for (const r of R.riv) { if (r.vis) horse(boneBuf[r.i], r.i, SILK[r.i], HM.lo.all); }
  }
  // ── static meshes: obstacles, gantries, train, pickups ──
  u = useP(PR.stat); setCommon(u); gl.bindVertexArray(geoVAO); gl.uniform3f(u.uTint, 1, 1, 1);
  for (const d of drawList) { mIdent(mM); mTrans(mM, d[1], d[2], d[3]); if (d[4]) { mTrans(mM, 0, 0.62, 0); mRotX(mM, d[4]); mTrans(mM, 0, -0.62, 0); } gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(d[0]); }
  const trZ = -tr.x * SXM;
  const trainVis = tr.on && trZ < zNear + 60 && trZ + TLEN * SXM > zFar;
  if (trainVis) { if (curStage === 7) { mIdent(mM); mTrans(mM, TRAINX, 0.36 + Math.sin(time * 26) * 0.004, trZ); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.citytram); } else drawTrain(u, 0.36 + Math.sin(time * 26) * 0.006, trZ, false); }
  const pk = R.picks;
  for (let i = 0; i < pk.length; i++) {
    const k = pk[i]; const z = -k.x * SXM; if (z < zFar + 150) break; if (k.got || z > zNear || k.x < lx0 || k.x >= lx1) continue;
    const ks = clamp((cam.z - z - 1.6) / 3.5, 0, 1) * (k.t === 0 ? 0.62 : 0.8); if (ks <= 0) continue;
    mIdent(mM); mTrans(mM, k.y > ROOF ? TRAINX : 0, k.y * SYM + 0.75 + Math.sin(time * 3 + k.ph) * 0.06, z); mRotY(mM, time * 2.4 + k.ph); if (k.t === 0) mRotZ(mM, 0.5); mScale(mM, ks, ks, ks);
    gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(k.t === 0 ? MESH.carrot : MESH.star);
  }
  if (state === 'playing' && fpView) { // world cue: chevrons hovering over the next thing to clear
    let cm = null, cx = 0, cy = 0, cz = 0;
    if (p.onT || p.rode) { for (const g of R.gants) { if (g.hit || g.x < p.x - 10) continue; cm = MESH.cueD; cx = TRAINX; cy = ROOFM + 1.25; cz = -g.x * SXM + 0.4; break; } }
    else for (let i = 0; i < obs.length; i++) { const o = obs[i]; if (o.bx > p.x + 1700) break; if (o.done || o.dead || o.hit || o.kind === 'ball' || o.x + o.w / 2 < p.x) continue;
      cm = o.kind === 'high' ? MESH.cueD : o.kind === 'tall' ? MESH.cueUU : MESH.cueU; cy = o.kind === 'high' ? 1.5 : o.kind === 'gap' ? 1.0 : o.h * SYM + 0.75; cz = -(o.x + (o.kind === 'gap' ? o.w / 2 : 0)) * SXM + (o.kind === 'high' ? 0.9 : 0); break; }
    const cd = cam.z - cz; if (cm && cd > 3 && cd < 60) { const cs = clamp((cd - 3) / 4, 0, 1) * clamp((60 - cd) / 12, 0, 1) * (0.8 + cd * 0.035); mIdent(mM); mTrans(mM, cx, cy + Math.sin(time * 5) * 0.06, cz); mScale(mM, cs, cs, cs); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(cm); }
  }
  venueDraw(0, dt);
  // ── instanced scenery ──
  u = useP(PR.inst); setCommon(u);
  if (!(window.__hd && window.__hd.clean)) { for (const name in PROPI) { const P = PROPI[name]; if (!P.fol) drawProp(P, P.lo, P.hi); }
    u = useP(PR.fol); setCommon(u); bindTex(6, texFol); gl.uniform1i(u.uFol, 6); for (const name in PROPI) { const P = PROPI[name]; if (P.fol) drawProp(P, P.lo, P.hi); } }
  // ── terrain ──
  u = useP(PR.terr); setCommon(u); setTerrainUniforms(u); gl.bindVertexArray(terrVAO); gl.drawArrays(gl.TRIANGLES, 0, terrN); stats.draws++; stats.tris += terrN / 3;
  // ── sky (far plane, depth-tested: only where nothing else was drawn) ──
  u = useP(PR.sky); setCommon(u); gl.uniformMatrix3fv(u.uCamR, false, camR3); const th = Math.tan(cam.fov / 2); gl.uniform2f(u.uTan, th * FB.w / FB.h, th); gl.uniform2fv(u.uDisc, LT.disc); gl.uniform4fv(u.uCl, LT.cl); gl.uniform3fv(u.uClL, LT.clL); gl.uniform3fv(u.uClS, LT.clS);
  gl.bindVertexArray(skyVAO); gl.drawArrays(gl.TRIANGLES, 0, skyN); stats.draws++;
  // ── water: open sea / river (opaque), then fords across the track (blended) ──
  u = useP(PR.water); setCommon(u); gl.bindVertexArray(quadVAO); gl.depthMask(true);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(true, true, true, false);
  { const B = BIO[curStage];
    if (B.waterY > -5) {
    const za = zNear + 2, zb = zFar - 20;
    u = useP(B.lava ? PR.lava : PR.water); setCommon(u); if (u.uMir) gl.uniform1f(u.uMir, curStage === 7 ? 1 : 0);
    const wy = B.waterY + (B.seaOpen ? Math.sin(time * 0.7) * 0.035 : 0);
    gl.uniform4f(u.uRect, B.seaOpen ? -460 : B.tSea[0] - 30, za, B.tSea[0] + 1, zb); gl.uniform1f(u.uY, wy);
    gl.uniform3fv(u.uShal, B.wShal); gl.uniform3fv(u.uDeep, B.wDeep); gl.uniform3fv(u.uSand, B.cGnd);
    const sx = B.tSea[0] + wy / B.tSea[1];
    gl.uniform4f(u.uEdge, 0, 0, 0, 0); gl.uniform4f(u.uShore, sx, B.seaOpen ? 0.011 : 0.14, B.seaOpen ? 1 : 2.2, B.seaOpen ? FAR : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); stats.draws++;
  } }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.colorMask(true, true, true, false);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
  for (const g of R.gaps) {
    const z0 = -g.x * SXM, z1 = -(g.x + g.w) * SXM; if (z1 > zNear + 6 || z0 < zFar || g.bx < lx0 || g.bx >= lx1) continue;
    const B = BIO[curStage], zc = (z0 + z1) / 2, hl = (z0 - z1) / 2;
    u = useP(B.lava ? PR.lava : PR.water); setCommon(u); if (u.uMir) gl.uniform1f(u.uMir, 0); if (B.lava) { gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); }
    gl.uniform4f(u.uRect, B.tSea[0] > -100 ? B.tSea[0] - 3 : -30, z0 + 1.2, 22, z1 - 1.2); gl.uniform1f(u.uY, 0.012);
    gl.uniform3fv(u.uShal, B.wShal); gl.uniform3fv(u.uDeep, B.wDeep); gl.uniform3fv(u.uSand, B.cTrack2);
    gl.uniform4f(u.uEdge, zc, hl + 1.0, 1.5, 1); gl.uniform4f(u.uShore, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6); stats.draws++;
  }
  gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.BLEND); gl.colorMask(true, true, true, false);
  // ── the mount's mane, soft-edged (first person) ──
  if (fpView || (HD && HD.list)) { u = useP(PR.horse); gl.uniform1f(u.uHairPass, 1); gl.bindVertexArray(hVAO); hornUniforms(u, true);
    if (HD && HD.list) HD.list.forEach((h, i) => { if (h.fp) { gl.uniformMatrix4fv(u.uBn, false, dbgBuf[i]); gl.uniform4fv(u.uHair, dbgBuf[i].hair); setCoat(u, 5, MYSILK); drawH(HM.hi.mane); } });
    else { gl.uniformMatrix4fv(u.uBn, false, boneBuf[5]); gl.uniform4fv(u.uHair, boneBuf[5].hair); setCoat(u, 5, MYSILK); drawH(HM.hi.mane); } }
  if (curStage === 3) drawTrainFx(dt, trZ, trainVis);
  // ── particles ──
  let n = 0;
  for (let i = 0; i < NP; i++) {
    const q = PT[i]; if (!q.a) continue; const o = n * 9, f = q.life / q.max;
    partData[o] = q.x; partData[o + 1] = q.y; partData[o + 2] = q.z; partData[o + 3] = q.size; partData[o + 4] = q.r; partData[o + 5] = q.g; partData[o + 6] = q.b;
    partData[o + 7] = q.al * (q.k === 0 ? Math.min(1, f * 1.6) * Math.min(1, (1 - f) * 8) : Math.min(1, f * 3)); partData[o + 8] = q.k; n++;
  }
  if (!(HD && HD.list)) n += hornHalo(partData, n * 9);
  if (n) {
    u = useP(PR.part); setCommon(u); gl.uniform3f(u.uR, mCamR[0], mCamR[1], mCamR[2]); gl.uniform3f(u.uU, mCamR[4], mCamR[5], mCamR[6]);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(partVAO); gl.bindBuffer(gl.ARRAY_BUFFER, partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, partData.subarray(0, n * 9));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); stats.draws++;
  }
  gl.disable(gl.BLEND); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.DEPTH_TEST);
  // ── post: resolve, bloom, composite ──
  if (FB.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, FB.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, FB.scene); gl.blitFramebuffer(0, 0, FB.w, FB.h, 0, 0, FB.w, FB.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  gl.bindVertexArray(fsqVAO);
  const b0 = FB.b[0], b1 = FB.b[1];
  gl.viewport(0, 0, b0.w, b0.h);
  u = useP(PR.down); gl.bindFramebuffer(gl.FRAMEBUFFER, b0.f); bindTex(0, FB.sceneTex); gl.uniform1i(u.uT, 0); gl.uniform2f(u.uPx, 1 / FB.w, 1 / FB.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  u = useP(PR.blur);
  for (let it = 0; it < 2; it++) { const s = it ? 2.3 : 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, b1.f); bindTex(0, b0.t); gl.uniform1i(u.uT, 0); gl.uniform2f(u.uD, s / b0.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b0.f); bindTex(0, b1.t); gl.uniform2f(u.uD, 0, s / b0.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  stats.draws += 6;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, glc.width, glc.height);
  const blur = cam.blur > 0.004;
  const aa = quality >= 0.99 && !FB.ms;
  u = useP(blur ? (aa ? PR.compAB : PR.compB) : aa ? PR.compA : PR.comp); bindTex(0, FB.sceneTex); if (u.uPx) gl.uniform2f(u.uPx, 1 / FB.w, 1 / FB.h); bindTex(1, b0.t); gl.uniform1i(u.uT, 0); gl.uniform1i(u.uBloom, 1);
  gl.uniform4f(u.uK, 0.9, 0.85, 0.035, clamp(flash, 0, 0.5)); gl.uniform2f(u.uSeed, (time * 61.7) % 97, (time * 37.3) % 89);
  if (u.uVan) gl.uniform4f(u.uVan, 0.5, 0.5 - Math.tan(cam.pitch) / Math.tan(cam.fov / 2) * 0.5, window.__nb ? 0 : cam.blur * 1.15 * (1 - 0.75 * (cam.glance || 0)), portrait ? 0.30 : 0.2);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null);
  const js = performance.now() - t0; stats.js = js; stats.jsAvg += (js - stats.jsAvg) * 0.05; stats.frames++;
}
function initGL() {
  if (!glOK) return false;
  try {
    makeNoiseTextures(); initBake(); initPrograms(); initShadowMap();
    buildHorses(); MB.n = 0; makeFolTex(); buildObstacles(); buildTrain(); buildProps(); buildSJ(); buildObstaclesVolcano(); buildPropsVolcano(); buildCity(); buildVenue(); uploadGeo();
    initGeometry(); initProps(); venueInit();
    msaaWanted = touchMode ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    if (shaderLog.length) { glErr = shaderLog[0]; }
    return true;
  } catch (e) { glErr = String(e && e.stack || e); console.error(glErr); glOK = false; return false; }
}
