// Connected apartment geometry, textured with local material maps.
(() => {
  const canvas = document.querySelector('.tour-model');
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const tour = canvas.closest('.tour');
  const gl = canvas.getContext('webgl', { alpha:false, antialias:true });
  if (!gl) return;

  const structure = [];
  const shadows = [];
  const material = {
    wall:[.91,.84,.74,0], walnut:[.58,.39,.24,1], stone:[.78,.69,.57,2],
    linen:[.90,.85,.77,7], boucle:[.91,.83,.72,8], tile:[.86,.80,.71,9],
    ceiling:[.91,.87,.82,10], deck:[.68,.54,.40,1], woodFloor:[.71,.56,.43,13],
    metal:[.20,.17,.14,12], brass:[.72,.54,.30,12], rug:[.63,.56,.47,15],
    marble:[.87,.82,.74,14], art:[.83,.74,.63,16],
    clay:[.68,.51,.36,2], olive:[.39,.46,.25,12], foliage:[.24,.37,.18,12],
    screen:[.10,.109,.107,12], bulb:[1.,.82,.56,4], sky:[.66,.73,.72,5]
  };

  function quad(points,normal,finish,uv=points.map(([x,y,z])=>Math.abs(normal[1])>.6?[x,z]:Math.abs(normal[0])>.6?[z,y]:[x,y]),buffer=structure) {
    for (const index of [0,1,2,0,2,3]) buffer.push(...points[index],...normal,...uv[index],...finish);
  }

  function box(x,y,z,w,h,d,finish) {
    const l=x-w/2,r=x+w/2,b=y,t=y+h,n=z-d/2,f=z+d/2;
    quad([[l,b,n],[r,b,n],[r,t,n],[l,t,n]],[0,0,-1],finish);
    quad([[l,b,f],[r,b,f],[r,t,f],[l,t,f]],[0,0,1],finish);
    quad([[l,b,n],[l,b,f],[l,t,f],[l,t,n]],[-1,0,0],finish);
    quad([[r,b,n],[r,b,f],[r,t,f],[r,t,n]],[1,0,0],finish);
    quad([[l,t,n],[r,t,n],[r,t,f],[l,t,f]],[0,1,0],finish);
    quad([[l,b,n],[r,b,n],[r,b,f],[l,b,f]],[0,-1,0],finish);
  }

  function rounded(x,y,z,w,h,d,finish,radius=.08) {
    const center=[x,y+h/2,z];
    const half=[w/2,h/2,d/2];
    const radiusSafe=Math.min(radius,...half.map((n)=>n*.88));
    const divisions=(size)=>[-size,-size+radiusSafe*.40,-size+radiusSafe,size-radiusSafe,size-radiusSafe*.40,size];
    for(let axis=0;axis<3;axis++) {
      const u=(axis+1)%3,v=(axis+2)%3;
      const us=divisions(half[u]),vs=divisions(half[v]);
      for(const direction of [-1,1]){
        const sample=(a,b)=>{
          const point=[0,0,0];
          point[axis]=direction*half[axis];
          point[u]=us[a];
          point[v]=vs[b];
          const inner=point.map((n,i)=>Math.max(-half[i]+radiusSafe,Math.min(half[i]-radiusSafe,n)));
          const offset=point.map((n,i)=>n-inner[i]);
          const length=Math.hypot(...offset);
          return {
            xyz:inner.map((n,i)=>center[i]+n+offset[i]*radiusSafe/length),
            uv:[point[u],point[v]],
            normal:offset.map((n)=>n/length)
          };
        };
        for(let i=0;i<5;i++)for(let j=0;j<5;j++){
          const corners=[sample(i,j),sample(i+1,j),sample(i+1,j+1),sample(i,j+1)];
          for(const k of [0,1,2,0,2,3]){
            const vertex=corners[k];
            structure.push(...vertex.xyz,...vertex.normal,...vertex.uv,...finish);
          }
        }
      }
    }
  }

  function revolved(x,y,z,profile,finish,segments=16) {
    const tau=Math.PI*2;
    const vertex=([radius,height],angle)=>[x+radius*Math.cos(angle),y+height,z+radius*Math.sin(angle)];
    for(let i=1;i<profile.length;i++)for(let j=0;j<segments;j++){
      const a=j*tau/segments,b=(j+1)*tau/segments,m=(a+b)/2;
      const dr=profile[i][0]-profile[i-1][0],dy=profile[i][1]-profile[i-1][1];
      const length=Math.hypot(dr,dy)||1;
      const normal=[Math.cos(m)*dy/length,-dr/length,Math.sin(m)*dy/length];
      quad([vertex(profile[i-1],a),vertex(profile[i-1],b),vertex(profile[i],b),vertex(profile[i],a)],normal,finish);
    }
  }

  function cushion(x,y,z,w,h,d,angle,finish) {
    const steps=12, rings=8;
    const soften=(value)=>Math.sign(value)*Math.pow(Math.abs(value),.58);
    const rotate=(dx,dy,dz)=>[dx*Math.cos(angle)+dz*Math.sin(angle),dy,-dx*Math.sin(angle)+dz*Math.cos(angle)];
    function at(row,column) {
      const vertical=Math.PI*(row/rings-.5),horizontal=column*2*Math.PI/steps;
      const dx=Math.cos(vertical)*Math.cos(horizontal),dy=Math.sin(vertical),dz=Math.cos(vertical)*Math.sin(horizontal);
      const p=rotate(soften(dx)*w/2,soften(dy)*h/2,soften(dz)*d/2);
      return { position:[x+p[0],y+p[1],z+p[2]], normal:rotate(dx/w,dy/h,dz/d) };
    }
    for(let row=0;row<rings;row++)for(let column=0;column<steps;column++){
      const vertices=[at(row,column),at(row,column+1),at(row+1,column+1),at(row+1,column)];
      for(const index of [0,1,2,0,2,3]){
        const {position,normal}=vertices[index];
        structure.push(...position,...normal,position[0],position[1],...finish);
      }
    }
  }

  function shadow(x,z,w,d,y=.017) {
    quad([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],[0,1,0],
      [.12,.085,.055,6],[[0,0],[1,0],[1,1],[0,1]],shadows);
  }
  function rug(x,z,w,d) {
    shadow(x,z,w+.19,d+.19,.006);
    rounded(x,.009,z,w,.024,d,material.rug,.012);
  }

  function transverse(a,b,z,height,bottom=0,finish=material.wall) {
    if (b>a) box((a+b)/2,bottom,z,b-a,height,.25,finish);
  }

  function doorway(left,right,z,center,width,finish=material.wall) {
    const a=center-width/2,b=center+width/2;
    transverse(left,a,z,3.14,0,finish);
    transverse(b,right,z,3.14,0,finish);
    transverse(a,b,z,.57,2.57,finish);
    for(const x of [a-.02,b+.02]) box(x,0,z,.095,2.62,.32,material.walnut);
    box(center,2.52,z,width+.12,.095,.32,material.walnut);
  }

  function windowWall(x,z0,z1) {
    const mid=(z0+z1)/2,len=z1-z0;
    box(x,0,mid,.22,.44,len,material.wall);
    box(x,2.84,mid,.22,.30,len,material.wall);
    for(let z=z0;z<z1+.02;z+=(z1-z0)/4) box(x,.44,z,.12,2.40,.075,material.metal);
    box(x,2.79,mid,.12,.08,len,material.metal);
    box(x,.44,mid,.15,.06,len,material.stone);
  }

  function curtain(x,z,width) {
    const folds=42;
    const fold=(segment,y)=>{
      const t=segment/folds;
      const wave=t*9*Math.PI;
      const gather=1-y/7;
      return [x+.063*Math.cos(wave)*gather,y,z+(t-.5)*(width+.10*gather)];
    };
    for(let i=0;i<folds;i++){
      const a=fold(i,.05),b=fold(i+1,.05),c=fold(i+1,2.94),d=fold(i,2.94);
      const wave=(i+.5)/folds*9*Math.PI;
      quad([a,b,c,d],[-.92,.05,-.72*Math.sin(wave)],material.linen,
        [[i*.042,0],[(i+1)*.042,0],[(i+1)*.042,2.9],[i*.042,2.9]]);
    }
    box(x,2.96,z,.047,.043,width+.17,material.metal);
    shadow(x,z,.29,width+.31,.009);
  }

  function downlight(x,z) {
    revolved(x,3.108,z,[[.005,0],[.115,0],[.12,.017]],material.bulb,12);
  }

  function pendant(x,z) {
    box(x,2.52,z,.024,.60,.024,material.metal);
    revolved(x,2.26,z,[[.28,0],[.29,.027],[.25,.13],[.16,.22],[.041,.28]],material.clay,24);
    revolved(x,2.261,z,[[.002,0],[.258,0]],material.bulb,20);
  }

  function twig(start,end,radius) {
    const [dx,dy,dz]=end.map((n,i)=>n-start[i]);
    const length=Math.hypot(dx,dz)||1;
    const axis=[dz/length,0,-dx/length];
    const up=[-.72*dx/length,.69,-.72*dz/length];
    const points=(at,angle,width)=>at.map((n,i)=>n+width*(axis[i]*Math.cos(angle)+up[i]*Math.sin(angle)));
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=(i+1)*Math.PI/3;
      const normal=axis.map((n,j)=>n*Math.cos((a+b)/2)+up[j]*Math.sin((a+b)/2));
      quad([points(start,a,radius),points(start,b,radius),points(end,b,radius*.38),points(end,a,radius*.38)],
        normal,material.walnut);
    }
  }

  function plant(x,z,size=1) {
    const pot=.25*size;
    revolved(x,0,z,[[pot*.66,0],[pot*.93,.045],[pot,.35],[pot*1.04,.40],[pot*.9,.41]],material.clay);
    shadow(x,z,pot*3,pot*3);
    const trunk=.025*size;
    box(x,.37,z,trunk,.83*size,trunk,material.walnut);
    for(let branch=0;branch<11;branch++){
      const angle=branch*2.39996;
      const length=(.17+(branch%5)*.039)*size;
      const base=.54+size*(.18+branch*.050);
      const rise=(.18+(branch%4)*.037)*size;
      const dx=Math.cos(angle)*length,dz=Math.sin(angle)*length;
      twig([x,base,z],[x+dx,base+rise,z+dz],.012*size);
      for(let i=0;i<9;i++){
        const along=.18+i*.095;
        const px=x+dx*along,pz=z+dz*along,py=base+rise*along;
        const turn=angle+(i%2===0?1:-1)*(1.02+(i%3)*.14);
        const leaf=(.065+(i%4)*.014)*size;
        const alongX=Math.cos(turn)*leaf,alongZ=Math.sin(turn)*leaf;
        const crossX=-Math.sin(turn)*leaf*.19,crossZ=Math.cos(turn)*leaf*.19;
        const tint=(i+branch)%3===0?material.olive:material.foliage;
        quad([[px,py,pz],[px+alongX*.45+crossX,py+.021,pz+alongZ*.45+crossZ],
          [px+alongX,py+.035,pz+alongZ],[px+alongX*.5-crossX,py-.008,pz+alongZ*.5-crossZ]],
          [.15,.97,.20],tint);
      }
    }
  }

  function picture(x,y,z,w,h) {
    box(x,y,z,w+.05,h+.038,.040,material.walnut);
    quad([[x-w/2,y+.025,z-.023],[x+w/2,y+.025,z-.023],[x+w/2,y+h,z-.023],[x-w/2,y+h,z-.023]],
      [0,0,-1],material.art,[[0,1],[1,1],[1,0],[0,0]]);
  }

  function sofa(x,z,w,depth,finish=material.boucle) {
    rounded(x,.13,z,w,.29,depth,finish,.12);
    rounded(x,.41,z+.35*depth,w,.49,.26,finish,.12);
    const sections=Math.ceil(w/1.03);
    for(let i=0;i<sections;i++){
      const span=w/sections;
      const at=x-w/2+span*(i+.5);
      rounded(at,.35,z-.07,span-.055,.17,depth*.68,finish,.075);
      cushion(at,.66,z+.24*depth,span-.10,.39,.24,i%2===0?.035:-.025,material.linen);
    }
    for(const offset of [-(w-.17)/2,(w-.17)/2]){
      rounded(x+offset,.30,z,.17,.34,depth,finish,.075);
      for(const end of [-.33,.33])box(x+offset,.04,z+depth*end,.086,.11,.098,material.walnut);
    }
    if(w>1.8){
      cushion(x-w*.32,.64,z+.04,.41,.36,.20,-.35,material.rug);
      cushion(x+w*.30,.65,z+.02,.43,.39,.20,.43,material.linen);
      cushion(x+w*.19,.64,z-.12,.33,.28,.18,.18,[.69,.51,.37,7]);
    }
    shadow(x,z,w+.51,depth+.41);
  }

  function stool(x,z) {
    for(const dx of [-.15,.15])for(const dz of [-.15,.15]){
      box(x+dx,0,z+dz,.045,.67,.045,material.walnut);
    }
    rounded(x,.66,z,.43,.115,.43,material.linen,.045);
    shadow(x,z,.6,.6);
  }

  // Entrance and open-plan room. Kitchen on the left, furniture on the right.
  box(0,-.17,2.2,4.56,.17,4.4,material.tile);
  box(0,3.14,2.2,4.6,.18,4.4,material.ceiling);
  box(-2.18,0,2.2,.23,3.14,4.4,material.wall);
  box(2.18,0,2.2,.23,3.14,4.4,material.wall);
  doorway(-2.18,2.18,0,0,1.78,material.walnut);
  box(-.81,.02,.54,.095,2.48,1.14,material.walnut);
  box(-.75,1.03,.92,.043,.34,.045,material.brass);
  rounded(1.63,.34,2.19,.74,.13,1.33,material.linen,.054);
  box(1.62,.05,2.2,.63,.29,1.14,material.walnut);
  box(-2.05,1.18,2.92,.09,.94,.65,material.walnut);
  box(-1.996,1.24,2.92,.028,.82,.53,material.stone);
  for(const z of [1.18,2.63,3.8]) downlight(0,z);
  for(let x=.96;x<2.1;x+=.19) box(x,0,4.17,.07,3.14,.21,material.walnut);

  box(0,-.16,9.5,9.5,.16,10.25,material.woodFloor);
  box(0,3.14,9.5,9.5,.16,10.25,material.ceiling);
  box(-4.65,0,9.5,.24,3.14,10.25,material.wall);
  transverse(-4.65,-2.13,4.48,3.14);
  transverse(2.13,4.65,4.48,3.14);
  windowWall(4.65,4.38,14.62);
  curtain(4.42,4.92,.60);
  curtain(4.42,14.07,.76);
  for(const x of [-3.55,0,3.55])for(const z of [5.35,8.91,12.84]) downlight(x,z);
  for(let z=6.35;z<11.65;z+=.61) {
    box(-4.22,0,z,.65,.88,.585,material.walnut);
    box(-3.883,.66,z,.036,.04,.22,material.brass);
    box(-4.32,1.55,z,.50,1.02,.592,material.wall);
  }
  box(-4.19,.88,9.03,.80,.085,5.91,material.stone);
  box(-4.52,.97,9.03,.04,.58,5.91,material.tile);
  box(-3.89,.97,8.07,.32,.027,.63,material.screen);
  box(-3.91,.97,10.16,.29,.027,.48,material.metal);

  rounded(-2.21,0,8.6,1.19,.91,2.58,material.walnut,.04);
  rounded(-2.21,.90,8.6,1.43,.15,2.78,material.stone,.035);
  for(const z of [7.34,9.86]) box(-2.21,0,z,1.39,.91,.14,material.stone);
  for(const z of [7.94,8.64,9.34]) stool(-1.28,z);
  for(const z of [7.91,9.25]) pendant(-2.22,z);
  shadow(-2.22,8.6,1.78,3.3);

  rug(2.54,8.69,3.71,3.53);
  sofa(2.73,9.75,2.74,1.06);
  sofa(3.40,7.81,1.08,.91,material.linen);
  revolved(2.26,0,8.60,[[.27,.025],[.43,.04],[.41,.36],[.58,.39],[.565,.447],[.001,.447]],material.walnut,24);
  revolved(2.16,.447,8.64,[[.13,0],[.15,.035],[.12,.09]],material.clay);
  box(2.55,.449,8.41,.22,.027,.15,material.wall);
  box(2.51,.476,8.40,.18,.020,.13,material.rug);
  revolved(2.02,.449,8.46,[[.05,0],[.057,.018],[.052,.093],[.044,.099]],material.clay,20);
  revolved(4.15,0,9.4,[[.17,.013],[.20,.05],[.18,.47],[.29,.49],[.28,.54],[.001,.54]],material.marble,24);
  plant(4.06,12.49,1.15);
  box(3.03,0,4.71,2.3,.49,.42,material.walnut);
  box(3.03,.57,4.49,2.4,1.78,.04,material.marble);
  box(3.03,1.00,4.44,1.48,.82,.06,material.screen);

  rounded(-2.53,.71,12.68,2.14,.09,.98,material.walnut,.04);
  for(const dx of [-.75,.75])box(-2.53+dx,0,12.68,.11,.74,.73,material.walnut);
  for(const dx of [-.61,0,.61]){
    for(const dz of [-.82,.82])stool(-2.53+dx,12.68+dz);
  }
  plant(-4.0,13.75,1.35);

  // The route turns out of the open plan into a hall and a bedroom.
  doorway(-4.65,4.65,14.62,.56,1.66,material.wall);
  picture(2.64,1.17,14.44,1.23,.93);
  rounded(2.64,.73,14.07,1.76,.095,.48,material.walnut,.035);
  box(2.64,.18,14.13,1.58,.56,.37,material.walnut);
  revolved(2.13,.83,14.07,[[.10,0],[.16,.095],[.13,.18],[.09,.225]],material.clay);
  plant(3.99,13.82,1.12);
  box(.56,-.17,16.62,3.41,.17,4,material.woodFloor);
  box(.56,3.14,16.62,3.41,.17,4,material.ceiling);
  box(-1.14,0,16.62,.22,3.14,4,material.walnut);
  box(2.25,0,16.62,.22,3.14,4,material.wall);
  for(const z of [15.34,16.67,17.98]) {
    downlight(.58,z);
    box(-.998,0,z,.035,2.43,.019,material.metal);
  }
  rug(.55,16.60,1.12,3.16);
  doorway(-1.14,2.25,18.62,.20,1.54);

  box(0,-.17,21.72,7.21,.17,6.2,material.woodFloor);
  box(0,3.14,21.72,7.21,.17,6.2,material.ceiling);
  box(-3.58,0,21.72,.22,3.14,6.2,material.wall);
  box(3.58,0,21.72,.22,3.14,6.2,material.wall);
  transverse(-3.58,-1.13,18.62,3.14);
  transverse(2.24,3.58,18.62,3.14);
  for(const z of [19.43,21.42,23.93])for(const x of [-2.88,1.40]) downlight(x,z);
  rug(-1.65,22.13,3.28,3.56);
  rounded(-1.77,.10,22.18,2.26,.32,2.59,material.walnut,.095);
  rounded(-1.77,.39,22.16,2.19,.29,2.51,material.linen,.125);
  rounded(-1.77,.60,21.91,2.14,.11,1.73,material.boucle,.047);
  rounded(-1.77,.16,23.42,2.42,1.12,.22,material.walnut,.11);
  for(const x of [-2.26,-1.24]){
    cushion(x,.77,22.86,.79,.18,.53,.06,material.linen);
    cushion(x,.84,23.07,.72,.29,.36,-.07,material.boucle);
  }
  // A folded blanket follows the foot of the mattress and drops over the near edge.
  for(let i=0;i<24;i++){
    const x=-2.79+i*.085;
    const a=.011*Math.sin(i*.83),b=.011*Math.sin((i+1)*.83);
    quad([[x,.744+a,21.81],[x+.085,.744+b,21.81],[x+.085,.732+b,20.98],[x,.732+a,20.98]],
      [0,1,0],material.rug,[[x,0],[x+.085,0],[x+.085,.83],[x,.83]]);
    quad([[x,.732+a,20.98],[x+.085,.732+b,20.98],[x+.085,.456+b,20.887],[x,.456+a,20.887]],
      [.05,.12,-.97],material.rug,[[x,.83],[x+.085,.83],[x+.085,1.14],[x,1.14]]);
  }
  for(const x of [-3.22,-.31]){
    rounded(x,.04,23.30,.55,.61,.55,material.walnut,.039);
    revolved(x,.63,23.3,[[.14,0],[.14,.028],[.039,.05],[.032,.32]],material.brass);
    revolved(x,.91,23.3,[[.173,0],[.175,.026],[.105,.27]],material.linen);
  }
  shadow(-1.77,22,2.75,3.1);
  plant(2.81,23.79,1.06);

  doorway(-3.58,3.58,24.82,.75,2.71,material.wall);
  curtain(-.72,24.53,.35);
  curtain(2.23,24.53,.35);
  box(0,-.17,27.92,7.27,.17,6.2,material.deck);
  box(0,3.14,26.69,7.27,.17,3.74,material.ceiling);
  for(let x=-3.49;x<3.53;x+=.25)box(x,.002,27.92,.009,.004,6.18,material.walnut);
  for(const x of [-3.48,3.48]){
    box(x,1.03,27.97,.082,.065,6.02,material.metal);
    for(let z=25.05;z<30.9;z+=.61)box(x,0,z,.046,1.06,.042,material.metal);
  }
  box(0,1.03,30.93,6.98,.065,.081,material.metal);
  for(let x=-3.45;x<3.5;x+=.48)box(x,0,30.93,.046,1.06,.046,material.metal);
  sofa(-1.72,28.18,2.33,.91,material.linen);
  sofa(2.73,27.87,1.02,.84,material.linen);
  revolved(-1.29,0,27.13,[[.20,0],[.23,.05],[.23,.40],[.48,.42],[.46,.48],[.001,.48]],material.walnut,24);
  plant(-3.10,26.71,1.40);
  plant(3.13,29.80,1.32);
  plant(-2.69,30.25,1.19);

  const shadowCasters=structure.length/12;
  // The landscape is a distant backdrop, separate from the real room geometry.
  box(0,-1.75,15,47,.22,68,[.40,.39,.26,12]);
  for(let i=0;i<5;i++)plant(5.31+i*.62,5.8+i*2.03,1.14+(i%3)*.28);
  const backdropPoint=(angle,y)=>[Math.sin(angle)*49,y,Math.cos(angle)*49+14];
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,b=(i+1)*Math.PI/20;
    const u=(j)=>Math.min(j,40-j)/20;
    quad([backdropPoint(a,-17),backdropPoint(b,-17),backdropPoint(b,23),backdropPoint(a,23)],[0,0,-1],material.sky,
      [[u(i),1],[u(i+1),1],[u(i+1),0],[u(i),0]]);
  }

  // Shared transform for the sun's depth pass and shadow lookup.
  const sunProjection = `
    const vec3 sun = vec3(.863,.454,-.216);
    vec3 lightPosition(vec3 position) {
      vec3 p=position-vec3(0.,1.5,15.);
      return vec3(.5+dot(p,vec3(.243,0.,.970))/44.,
        .5+dot(p,vec3(-.440,.892,.110))/22.,
        .5-dot(p,sun)/73.);
    }
  `;

  const vertex = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    attribute vec4 material;
    uniform vec3 eye;
    uniform vec4 camera;
    varying vec3 world;
    varying vec3 direction;
    varying vec2 detail;
    varying vec4 surface;
    varying vec3 viewDirection;

    void main() {
      vec3 delta = position-eye;
      float cy=cos(camera.x), sy=sin(camera.x);
      float cp=cos(camera.y), sp=sin(camera.y);
      float x=cy*delta.x-sy*delta.z;
      float forward=sy*delta.x+cy*delta.z;
      float y=cp*delta.y-sp*forward;
      float z=sp*delta.y+cp*forward;
      gl_Position = vec4(x/camera.z,y/camera.w,1.002*z-.115,z);
      world=position;
      direction=normal;
      detail=uv;
      surface=material;
      viewDirection=-delta;
    }
  `;
  const fragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 world;
    varying vec3 direction;
    varying vec2 detail;
    varying vec4 surface;
    varying vec3 viewDirection;
    uniform sampler2D materials;
    uniform sampler2D garden;
    uniform sampler2D finishes;
    uniform sampler2D shadowMap;
    uniform sampler2D decor;
    uniform float shadowsReady;
    uniform float decorReady;
    uniform float materialsReady;
    uniform float gardenReady;
    uniform float finishesReady;

    ${sunProjection}

    float sunlight(vec3 position, vec3 normal, float diffuse) {
      if(shadowsReady<.5) return 1.;
      vec3 lookup=lightPosition(position+normal*.019);
      float result=0.;
      float bias=.00075+.0012*(1.-diffuse);
      for(int row=-1;row<=1;row++){
        for(int column=-1;column<=1;column++){
          vec2 tap=lookup.xy+vec2(float(column),float(row))*.00165;
          vec2 encoded=texture2D(shadowMap,tap).rg;
          float stored=encoded.x+encoded.y/255.;
          result+=smoothstep(-.0005,.0005,stored-lookup.z+bias);
        }
      }
      return result/9.;
    }

    float fixtureGlow(vec3 point, vec3 normal, vec3 light, float spread) {
      vec3 delta=light-point;
      float squaredDistance=max(.14,dot(delta,delta));
      vec3 toward=delta*inversesqrt(squaredDistance);
      float cone=smoothstep(spread,1.,toward.y);
      return cone*max(0.,dot(normal,toward))/(1.+squaredDistance*.5);
    }

    void main() {
      float finish=surface.a;
      if (finish>4.5 && finish<5.5) {
        gl_FragColor=vec4(mix(surface.rgb,texture2D(garden,detail).rgb,gardenReady),1.);
        return;
      }
      if (finish>5.5 && finish<6.5) {
        float opacity=(1.-smoothstep(.08,.5,length(detail-.5)))*.49;
        if (opacity<.008) discard;
        gl_FragColor=vec4(surface.rgb,opacity);
        return;
      }
      if (finish>3.5 && finish<4.5) {
        gl_FragColor=vec4(surface.rgb,1.);
        return;
      }
      vec2 offset=vec2(.5,.5);
      if (finish>.5 && finish<1.5) offset=vec2(0.,0.);
      if (finish>1.5 && finish<2.5) offset=vec2(.5,0.);
      if (finish>6.5 && finish<7.5) offset=vec2(0.,.5);
      float scale=finish>6.5 && finish<8.5 ? 4.8 : .77;
      vec2 tile=.5-abs(fract(detail*scale)-.5);
      vec3 scan=texture2D(materials,offset+.007+tile*.971).rgb;
      float textured=(finish<2.5 || (finish>6.5 && finish<7.5))?materialsReady*.72:0.;
      if (finish>7.5 && finish<11.5) {
        float code=floor(finish+.5)-8.;
        offset=vec2(mod(code,2.),floor(code*.5))*.5;
        scan=texture2D(finishes,offset+.007+tile*.971).rgb;
        textured=finishesReady*.78;
      }
      if(finish>12.5){
        float code=floor(finish+.5)-13.;
        offset=vec2(mod(code,2.),floor(code*.5))*.5;
        float repeatScale=finish<13.5?.34:finish<14.5?.56:4.9;
        vec2 sampleUV=finish>15.5?clamp(detail,0.,1.):fract(detail*repeatScale);
        scan=texture2D(decor,offset+.006+sampleUV*.488).rgb;
        textured=decorReady*.89;
      }
      vec3 normal=normalize(direction);
      float diffuse=max(0.,dot(normal,sun));
      float visibility=diffuse>.01?sunlight(world,normal,diffuse):0.;
      float sideLight=smoothstep(-4.2,4.7,world.x);
      float ambient=.66+.12*(normal.y*.5+.5)+.09*sideLight;
      float reflected=.075*(1.-smoothstep(.0,1.25,world.y))*(1.-abs(normal.y));
      float floorAO=.135*(1.-smoothstep(.0,.54,world.y))*(1.-abs(normal.y));
      vec3 pigment=surface.rgb*mix(vec3(1.),scan*(finish>7.5?1.2:1.47),textured);
      vec3 warmSun=vec3(1.0,.91,.77)*(.41*diffuse*visibility);
      float practical=0.;
      if(world.z<4.4){
        float lampZ=world.z<1.9?1.18:world.z<3.18?2.63:3.8;
        practical=fixtureGlow(world,normal,vec3(0.,3.04,lampZ),.42)*.32;
      } else if(world.z<14.62){
        float lampX=world.x<-1.8?-3.55:world.x>1.8?3.55:0.;
        float lampZ=world.z<7.1?5.35:world.z<10.87?8.91:12.84;
        practical=fixtureGlow(world,normal,vec3(lampX,3.04,lampZ),.45)*.24;
        if(world.x<-1.05) {
          practical+=fixtureGlow(world,normal,vec3(-2.22,2.24,world.z<8.58?7.91:9.25),.39)*.29;
        }
      } else if(world.z<18.62){
        float lampZ=world.z<16.0?15.34:world.z<17.32?16.67:17.98;
        practical=fixtureGlow(world,normal,vec3(.58,3.04,lampZ),.48)*.53;
      } else if(world.z<24.82){
        vec3 lamp=vec3(world.x<-1.7?-3.22:-.31,1.06,23.33);
        vec3 toward=lamp-world;
        practical=.14*max(0.,dot(normal,normalize(toward)))*exp(-dot(toward,toward)*1.6);
      }
      // A wide, restrained sheen separates honed stone and finished wood from upholstery.
      vec3 halfVector=normalize(sun+normalize(viewDirection));
      float gloss=(finish<2.5 || abs(finish-9.)<.5 || (finish>11.5 && finish<14.5))? .035 : .008;
      float sheen=pow(max(0.,dot(normal,halfVector)),19.)*gloss*visibility;
      vec3 lit=pigment*(vec3(ambient+reflected-floorAO)+warmSun+practical*vec3(1.,.76,.50))
        +sheen*vec3(1.,.92,.80);
      gl_FragColor=vec4(lit,1.);
    }
  `;

  function makeProgram(vert,frag) {
    function compile(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    const output=gl.createProgram();
    gl.attachShader(output,compile(gl.VERTEX_SHADER,vert));
    gl.attachShader(output,compile(gl.FRAGMENT_SHADER,frag));
    gl.linkProgram(output);
    if (!gl.getProgramParameter(output,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(output));
    return output;
  }

  let program;
  try {
    program=makeProgram(vertex,fragment);
    gl.useProgram(program);
  } catch (error) {
    console.warn('The 3D tour could not start.',error);
    return;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  const vertices=new Float32Array(structure.length+shadows.length);
  vertices.set(structure);
  vertices.set(shadows,structure.length);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);

  function bakeSunShadow() {
    const size=Math.min(1024,gl.getParameter(gl.MAX_TEXTURE_SIZE)||0);
    if(size<512)return;
    let framebuffer,depth;
    try {
      const depthProgram=makeProgram(`
        attribute vec3 position;
        ${sunProjection}
        void main() { gl_Position=vec4(lightPosition(position)*2.-1.,1.); }
      `,`
        precision mediump float;
        void main() {
          float depth=gl_FragCoord.z*255.;
          gl_FragColor=vec4(floor(depth)/255.,fract(depth),0.,1.);
        }
      `);
      gl.activeTexture(gl.TEXTURE3);
      const map=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      framebuffer=gl.createFramebuffer();
      depth=gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return;
      gl.useProgram(depthProgram);
      const input=gl.getAttribLocation(depthProgram,'position');
      gl.enableVertexAttribArray(input);
      gl.vertexAttribPointer(input,3,gl.FLOAT,false,48,0);
      gl.viewport(0,0,size,size);
      gl.clearColor(1,0,0,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,shadowCasters);
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program,'shadowMap'),3);
      gl.uniform1f(gl.getUniformLocation(program,'shadowsReady'),1);
    } catch(error) {
      console.warn('Soft shadows are unavailable on this device.',error);
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindRenderbuffer(gl.RENDERBUFFER,null);
      if(framebuffer)gl.deleteFramebuffer(framebuffer);
      if(depth)gl.deleteRenderbuffer(depth);
      gl.useProgram(program);
    }
  }
  bakeSunShadow();

  for(const [name,size,offset] of [['position',3,0],['normal',3,12],['uv',2,24],['material',4,32]]){
    const where=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(where);
    gl.vertexAttribPointer(where,size,gl.FLOAT,false,48,offset);
  }
  gl.clearColor(.72,.71,.62,1);
  const eye=gl.getUniformLocation(program,'eye');
  const camera=gl.getUniformLocation(program,'camera');
  let progress=0;
  let frame=0;
  let lost=false;

  function texture(name,unit,source) {
    const data=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,data);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program,name),unit);
    if(!source)return;
    const image=new Image();
    image.onload=()=>{
      if(lost)return;
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,data);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.uniform1f(gl.getUniformLocation(program,name+'Ready'),1);
      draw();
    };
    image.src=source;
  }

  // Progress, eye X, eye Z and forward bearing. The open plan has no partition between stops 2 and 3.
  const path=[
    [0,0,.91,.07],[.50,.12,2.54,.07],[.94,.17,4.38,.14],
    [1,.20,4.70,.16],[1.48,.13,6.25,.22],[1.80,.08,7.45,-.13],
    [2,.03,8.15,-.40],[2.48,.23,10.50,-.18],[2.96,.56,14.62,.025],
    [3,.57,14.90,.03],[3.52,.41,16.70,-.04],[3.96,.20,18.62,-.09],
    [4,.22,18.88,-.15],[4.50,.46,21.32,-.29],[4.78,.68,23.56,.04],
    [4.96,.75,24.82,.12],[5,.82,25.05,.12],[5.52,1.03,27.47,.16],[6,1.09,29.2,.18]
  ];

  function draw() {
    if(!lost&&!frame)frame=requestAnimationFrame(render);
  }
  function render() {
    frame=0;
    if(!tour.classList.contains('model-ready'))return;
    const viewport=canvas.getBoundingClientRect();
    if(!viewport.width||!viewport.height||viewport.top>=innerHeight||viewport.bottom<=0)return;
    const ratio=Math.min(devicePixelRatio||1,1.15,1320/viewport.width);
    const width=Math.round(viewport.width*ratio),height=Math.round(viewport.height*ratio);
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;
      canvas.height=height;
    }
    const i=Math.max(1,path.findIndex(([at])=>at>=progress));
    const a=path[i-1],b=path[i];
    const unit=(progress-a[0])/(b[0]-a[0]);
    const smooth=unit*unit*(3-2*unit);
    const x=a[1]+(b[1]-a[1])*smooth,z=a[2]+(b[2]-a[2])*unit;
    const yaw=a[3]+(b[3]-a[3])*smooth;
    const aspect=width/height, horizontal=Math.min(1.03,aspect*.86);
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(eye,x,1.55,z);
    gl.uniform4f(camera,yaw,-.045,horizontal,horizontal/aspect);
    gl.drawArrays(gl.TRIANGLES,0,structure.length/12);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,structure.length/12,shadows.length/12);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  texture('materials',0,window.stillwoodTextures?.materials);
  texture('garden',1,window.stillwoodTextures?.garden);
  texture('finishes',2,window.stillwoodTextures?.finishes);
  texture('decor',4,window.stillwoodTextures?.decor);
  canvas.addEventListener('webglcontextlost',()=>{
    lost=true;
    tour.classList.remove('model-ready');
    tour.dispatchEvent(new Event('walkthroughfallback'));
  });
  tour.addEventListener('tourprogress',(event)=>{
    tour.classList.toggle('model-ready',event.detail.motion&&!lost);
    progress=Math.min(6,Math.max(0,event.detail.progress));
    if(event.detail.motion&&!lost&&!frame)render();
  });
})();

