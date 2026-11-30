(function(root){'use strict';
class CellMission {
 constructor(){this.stage=0;this.baseline=null;this.after=null;this.perturbedAt=null;this.completed=[];this.pulses=0;this.inspections=0;}
 get tasks(){return ['Approach an instrument and press E to use it.','Add a ligand pulse at the cyan dispenser.','Wait for at least five cells to reach 25% receptor occupancy.','Record a baseline at the amber observation desk.','Change contact association at the violet perturbation station.','Wait five model units, then record a comparison at the observation desk.','Approach a cell and press E to enter its interior.','Return to tissue scale to complete the experiment.'];}
 get objective(){return this.tasks[this.stage]||'Experiment complete. Continue exploring or start a new seeded run.';}
 advance(){this.completed.push(this.objective);this.stage++;}
 action(type,s){if(type==='instrument'&&this.stage===0)this.advance();if(type==='pulse'){this.pulses++;if(this.stage===1)this.advance();}if(type==='record'){const record={time:s.time,bound:s.counts().bound,meanSignal:s.cells.reduce((a,c)=>a+c.signal,0)/s.cells.length,association:s.config.kon};if(this.stage===3){this.baseline=record;this.advance();}else if(this.stage===5&&s.time-this.perturbedAt>=5){this.after=record;this.advance();}}if(type==='perturb'&&this.stage===4){this.perturbedAt=s.time;this.advance();}if(type==='inspect'){this.inspections++;if(this.stage===6)this.advance();}if(type==='return'&&this.stage===7)this.advance();}
 update(s){if(this.stage===2){const active=s.cells.filter(c=>s.receptors.filter(r=>r.cell===c.id&&r.ligand!==null).length>=3).length;if(active>=5)this.advance();}}
 report(){return {completed:this.stage>=this.tasks.length,stage:this.stage,baseline:this.baseline,comparison:this.after,deltaBound:this.baseline&&this.after?this.after.bound-this.baseline.bound:null,interpretation:'Single illustrative stochastic trajectory; observed differences are not causal or experimental evidence.',pulses:this.pulses,inspections:this.inspections};}
}
root.CellMission=CellMission;if(typeof module!=='undefined')module.exports={CellMission};
})(typeof globalThis!=='undefined'?globalThis:this);
