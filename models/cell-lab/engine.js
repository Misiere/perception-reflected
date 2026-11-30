/* Dimensionless, illustrative multiscale model. No force field or physical time calibration. */
(function(root){
'use strict';
class RNG {
  constructor(seed){this.s=seed>>>0;}
  next(){let t=this.s=(this.s+0x6D2B79F5)>>>0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
  normal(){return Math.sqrt(-2*Math.log(Math.max(1e-12,this.next())))*Math.cos(2*Math.PI*this.next());}
}
class EventQueue {
  constructor(){this.heap=[];this.serial=0;}
  push(event){const h=this.heap,e={...event,serial:this.serial++};h.push(e);let i=h.length-1;while(i){const p=(i-1)>>1;if(!this.before(e,h[p]))break;h[i]=h[p];i=p;}h[i]=e;}
  before(a,b){return a.at<b.at||(a.at===b.at&&a.serial<b.serial);}
  peek(){return this.heap[0];}
  pop(){const h=this.heap,out=h[0],e=h.pop();if(h.length){let i=0;while(i*2+1<h.length){let c=i*2+1;if(c+1<h.length&&this.before(h[c+1],h[c]))c++;if(!this.before(h[c],e))break;h[i]=h[c];i=c;}h[i]=e;}return out;}
}
class SpatialHash {
  constructor(size){this.size=size;this.buckets=new Map();}
  rebuild(items){this.buckets.clear();for(const p of items){const k=this.key(p.x,p.y);if(!this.buckets.has(k))this.buckets.set(k,[]);this.buckets.get(k).push(p);}}
  key(x,y){return `${Math.floor(x/this.size)},${Math.floor(y/this.size)}`;}
  near(x,y){const a=Math.floor(x/this.size),b=Math.floor(y/this.size),out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(this.buckets.get(`${a+i},${b+j}`)||[]));return out;}
}
class Simulation {
  constructor(options={}){
    this.config={seed:42,ligands:500,diffusion:80,kon:2.4,koff:0.12,capacity:24,dt:.02,...options};
    for(const k of ['diffusion','kon','koff'])if(!Number.isFinite(this.config[k])||this.config[k]<0)throw new Error(`Invalid ${k}`);
    for(const k of ['capacity','ligands'])if(!Number.isInteger(this.config[k])||this.config[k]<0)throw new Error(`Invalid ${k}`);
    if(!(this.config.dt>0&&this.config.dt<=.1))throw new Error('dt must be in (0, 0.1]');
    this.rng=new RNG(this.config.seed);this.time=0;this.tick=0;this.nextMacro=0.25;
    this.cells=[];this.receptors=[];this.ligands=[];this.patches=Array.from({length:this.config.capacity},(_,id)=>({id,active:false}));
    this.events=[];this.history=[];this.queue=new EventQueue();this.encounters=new Map();this.interventions=[];this.stats={promotions:0,bindings:0,releases:0,peakOverflow:0,reflectionLimit:0};
    for(let y=0;y<3;y++)for(let x=0;x<5;x++){
      const c={id:this.cells.length,x:125+x*185+(y%2)*28,y:140+y*205,r:55,atp:65+this.rng.next()*25,nutrient:80,protein:5,signal:0,stress:0};this.cells.push(c);
      for(let k=0;k<12;k++){const a=k*Math.PI/6;this.receptors.push({id:this.receptors.length,cell:c.id,x:c.x+Math.cos(a)*(c.r+3),y:c.y+Math.sin(a)*(c.r+3),angle:a,ligand:null,patch:null});}
    }
    this.links=[];for(let i=0;i<this.cells.length;i++)for(let j=i+1;j<this.cells.length;j++)if(Math.hypot(this.cells[i].x-this.cells[j].x,this.cells[i].y-this.cells[j].y)<225)this.links.push([i,j]);
    this.hash=new SpatialHash(16);this.hash.rebuild(this.receptors);this.inject(this.config.ligands);this.initialCount=this.ligands.length;this.sample();
  }
  log(text,type='neutral'){this.events.unshift({time:this.time,text,type});this.events.length=Math.min(this.events.length,60);}
  inside(x,y){return this.cells.some(c=>Math.hypot(x-c.x,y-c.y)<c.r+2);}
  inject(n=100){if(!Number.isInteger(n)||n<0||n>10000)throw new Error('Ligand addition must be an integer from 0 to 10000');for(let i=0;i<n;i++){let x,y;do{x=10+this.rng.next()*1080;y=10+this.rng.next()*700;}while(this.inside(x,y));this.ligands.push({id:this.ligands.length,x,y,state:'free',receptor:null,version:0});}this.interventions.push({time:this.time,type:'inject',count:n});this.log(`Added ${n} ligands`);}
  release(l,r){this.encounters.delete(l.id);l.state='free';l.receptor=null;l.x=r.x+Math.cos(r.angle)*17;l.y=r.y+Math.sin(r.angle)*17;r.ligand=null;r.patch=null;l.version++;}
  wait(rate){return rate>0?-Math.log(Math.max(1e-15,1-this.rng.next()))/rate:Infinity;}
  schedule(l){l.version++;let at,type;if(l.state==='bound'){at=this.time+this.wait(this.config.koff);type='release';}else if(l.state==='patch'){const encounter=this.encounters.get(l.id),bindingAt=this.time+this.wait(this.config.kon);at=Math.min(bindingAt,encounter.deadline);type=bindingAt<encounter.deadline?'bind':'expire';}else return;if(Number.isFinite(at))this.queue.push({at,type,ligand:l.id,version:l.version});}
  setRate(key,value){if(!['kon','koff','diffusion'].includes(key)||!Number.isFinite(value)||value<0)throw new Error('Invalid parameter');this.config[key]=value;this.interventions.push({time:this.time,type:'parameter',key,value});if(key==='diffusion')return;for(const l of this.ligands)if(l.state===(key==='kon'?'patch':'bound'))this.schedule(l);}
  advance(l,dx,dy){
    // Reflect a proposed Brownian segment at its first membrane/wall intersection.
    // Curved-boundary diffusion remains a finite-step approximation; convergence is tested separately.
    let x=l.x,y=l.y;
    for(let bounce=0;bounce<8;bounce++){
      let hit=1.0000001,nx=0,ny=0;
      const candidate=(t,a,b)=>{if(t>=0&&t<hit&&t<=1){hit=t;nx=a;ny=b;}};
      if(dx<0)candidate((2-x)/dx,1,0);if(dx>0)candidate((1098-x)/dx,-1,0);if(dy<0)candidate((2-y)/dy,0,1);if(dy>0)candidate((718-y)/dy,0,-1);
      const A=dx*dx+dy*dy;
      if(A>1e-20)for(const c of this.cells){const ox=x-c.x,oy=y-c.y,R=c.r+2,B=2*(ox*dx+oy*dy),C=ox*ox+oy*oy-R*R,disc=B*B-4*A*C;if(disc<0)continue;const t=(-B-Math.sqrt(disc))/(2*A);if(t>=0&&t<=1){const hx=x+t*dx-c.x,hy=y+t*dy-c.y;if(hx*dx+hy*dy<0)candidate(t,hx/R,hy/R);}}
      if(hit>1){l.x=x+dx;l.y=y+dy;return;}
      x+=hit*dx+nx*1e-7;y+=hit*dy+ny*1e-7;const remain=1-hit,projection=dx*nx+dy*ny;dx=remain*(dx-2*projection*nx);dy=remain*(dy-2*projection*ny);
    }
    l.x=x;l.y=y;this.stats.reflectionLimit++;
  }
  syncPatches(){const list=Array.from(this.encounters.values());for(let i=0;i<this.patches.length;i++){const p=this.patches[i],e=list[i];p.active=!!e;if(e)Object.assign(p,{ligand:e.ligand,receptor:e.receptor,age:this.time-e.started,score:Math.min(1,(this.time-e.started)/.3)});}this.stats.peakOverflow=Math.max(this.stats.peakOverflow,list.length-this.patches.length);}
  step(){
    const dt=this.config.dt,end=++this.tick*dt;
    while(this.queue.peek()&&this.queue.peek().at<=end){const e=this.queue.pop(),l=this.ligands[e.ligand];if(e.version!==l.version)continue;this.time=e.at;const r=this.receptors[l.receptor];
      if(e.type==='bind'){this.encounters.delete(l.id);l.state='bound';l.x=r.x;l.y=r.y;r.ligand=l.id;r.patch=null;this.stats.bindings++;this.log(`C${r.cell+1} · receptor ${r.id+1} bound`,'bind');this.schedule(l);}
      else {this.release(l,r);if(e.type==='release'){this.stats.releases++;this.log(`C${r.cell+1} · ligand released`,'release');}}
    }
    this.time=end;
    for(const l of this.ligands){
      if(l.state!=='free')continue;
      const scale=Math.sqrt(2*this.config.diffusion*dt);this.advance(l,scale*this.rng.normal(),scale*this.rng.normal());
      for(const r of this.hash.near(l.x,l.y)){
        if(r.ligand!==null||r.patch!==null||this.cells[r.cell].atp<5||Math.hypot(l.x-r.x,l.y-r.y)>14)continue;
        const encounter={ligand:l.id,receptor:r.id,started:this.time,deadline:this.time+1};this.encounters.set(l.id,encounter);l.state='patch';l.receptor=r.id;r.patch=l.id;this.stats.promotions++;this.schedule(l);break;
      }
    }
    this.syncPatches();
    while(this.time+1e-9>=this.nextMacro){this.macro(.25);this.nextMacro+=.25;}
    if(this.tick%Math.max(1,Math.round(.5/dt))===0)this.sample();
  }
  macro(dt){
    // Symmetric graph flux is computed from a snapshot to conserve nutrient under transport.
    const flux=new Float64Array(this.cells.length);for(const [a,b] of this.links){const f=(this.cells[a].nutrient-this.cells[b].nutrient)*.08*dt;flux[a]-=f;flux[b]+=f;}
    for(const c of this.cells){
      c.nutrient+=flux[c.id];const occupied=this.receptors.filter(r=>r.cell===c.id&&r.ligand!==null).length;
      c.signal+=(occupied/12-c.signal)*.4;
      const uptake=Math.min(100-c.nutrient,2*dt);c.nutrient+=uptake;
      const metabolism=Math.min(c.nutrient,3*dt,(100-c.atp)/2);c.nutrient-=metabolism;c.atp+=2*metabolism;
      const synthesis=Math.min(c.atp/2,c.nutrient,(.1+c.signal*2)*dt);c.atp-=2*synthesis;c.nutrient-=synthesis;c.protein+=synthesis;
      c.atp=Math.max(0,c.atp-1.5*dt);c.stress=Math.max(0,(30-c.atp)/30);
    }
  }
  counts(){return {free:this.ligands.filter(l=>l.state==='free').length,patch:this.ligands.filter(l=>l.state==='patch').length,bound:this.ligands.filter(l=>l.state==='bound').length};}
  sample(){const c=this.counts();this.history.push({time:this.time,...c,cellOccupancy:this.cells.map(cell=>this.receptors.filter(r=>r.cell===cell.id&&r.ligand!==null).length),atp:this.cells.reduce((s,c)=>s+c.atp,0)/this.cells.length,protein:this.cells.reduce((s,c)=>s+c.protein,0)});if(this.history.length>2400)this.history.shift();}
  snapshot(){return {model:'RAAR illustrative spatial model v2; not calibrated biology',config:{...this.config},time:this.time,rng:this.rng.s,cells:this.cells,receptors:this.receptors,ligands:this.ligands,patches:this.patches,encounters:Array.from(this.encounters.values()),scheduledEvents:this.queue.heap,interventions:this.interventions,stats:this.stats,history:this.history};}
}
root.CellLab={Simulation,RNG,SpatialHash,EventQueue};
if(typeof module!=='undefined')module.exports=root.CellLab;
})(typeof globalThis!=='undefined'?globalThis:this);
