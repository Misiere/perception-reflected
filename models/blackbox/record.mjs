import { DT, END, VERSION, WINDOWS, atlasEntry } from "./kinetics.mjs";

export function buildRecord(run, index, label) {
  const {group, region, rates, refRates, origin, input, tg, rf, dvr, values} = run;
  return {
    version: VERSION, tracer: "18F-flortaucipir", group,
    units: {time:"min",activity:"relative",K1:"mL/cm3/min",rates:"1/min",vt:"mL/cm3"},
    target: {atlas:atlasEntry(region,label),rates,rate_origin:origin},
    reference: {atlas:atlasEntry("cb","Cerebellar cortex"),rates:refRates,rate_origin:"table_2_derived"},
    input, solver: {method:"RK4",step_min:DT,end_min:END},
    assumptions: {noise:"none",pvc:"none",harmonization:"none",coupling:"independent"},
    selected_window_index:index,
    metrics: {
      windows:WINDOWS.map(([start_min,end_min],i) => ({start_min,end_min,suvr:values[i]})),
      vt_target:tg.VT,vt_reference:rf.VT,dvr,dvr_minus_one:dvr-1,k3_over_k4:rates.k3/rates.k4,
    },
    provenance: {
      sources: [
        {id:"barret",title:"Barret et al. 2017, Table 2 and Figure 3",url:"https://doi.org/10.2967/jnumed.116.182881"},
        {id:"feng",title:"Feng et al. 1993, parametric input shape",url:"https://doi.org/10.1016/0020-7101(93)90049-C"},
      ],
      claims: [
        {id:"anchor",text:"Study mean parent plasma fraction at 90 min: 0.173 (SD 0.070, n=16).",
          status:"measured_summary",source_ids:["barret"]},
        {id:"input",text:"Scenario uses a Feng-shaped synthetic plasma curve and the declared vascular proxy.",
          status:"synthetic_assumption",source_ids:["feng","barret"]},
        {id:"output",text:"Window estimates and distribution volumes are deterministic scenario outputs.",
          status:"model_output",source_ids:[]},
      ],
    },
  };
}
