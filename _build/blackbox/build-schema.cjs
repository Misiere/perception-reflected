const fs = require("node:fs");
const obj = properties => ({type:"object", additionalProperties:false, required:Object.keys(properties), properties});
const str = {type:"string", minLength:1};
const lit = value => ({const:value});
const enumOf = (...values) => ({enum:values});
const num = (minimum, maximum) => ({type:"number", minimum, maximum});
const pos = {type:"number", exclusiveMinimum:0};
const fraction = {type:"number", minimum:0, exclusiveMaximum:1};
const arr = (items, minItems=1) => ({type:"array", items, minItems});
const point = {type:"array", items:{type:"number"}, minItems:3, maxItems:3};
const ref = name => ({$ref:"#/$defs/"+name});
const atlas = obj({id:str,label:str,parcellation:str,space:str,parcel_ids:arr({type:"integer",minimum:1},0),
  axis:enumOf(null,"RAS+"),coordinate_mm:{anyOf:[{type:"null"},point]}});
atlas.allOf = [{if:{properties:{space:lit("unmapped")}},
  then:{properties:{parcel_ids:{maxItems:0},coordinate_mm:lit(null),axis:lit(null)}},
  else:{properties:{parcel_ids:{minItems:1,uniqueItems:true},axis:lit("RAS+")}}}];
const defs = {
  BrainAtlasEntry:atlas,
  Rates:obj({K1:pos,k2:pos,k3:num(0),k4:pos,vb:fraction}),
  Region:obj({atlas:ref("BrainAtlasEntry"),rates:ref("Rates"),rate_origin:enumOf("table_2_derived","user_edited","scenario_scaled")}),
  Window:obj({start_min:num(0,210),end_min:num(0,210),suvr:num(0)}),
  Source:obj({id:str,title:str,url:{type:"string",format:"uri",pattern:"^https://"}}),
  Claim:obj({id:str,text:str,status:enumOf("measured_summary","synthetic_assumption","model_output"),source_ids:arr(str,0)}),
};
const schema = {$schema:"https://json-schema.org/draft/2020-12/schema",title:"Black Box kinetic run record",
  $defs:defs,...obj({
    version:lit("2.0.0"), tracer:lit("18F-flortaucipir"),
    group:enumOf("AD","AHV","YHV"),
    units:obj({time:lit("min"),activity:lit("relative"),K1:lit("mL/cm3/min"),rates:lit("1/min"),vt:lit("mL/cm3")}),
    target:ref("Region"),reference:ref("Region"),
    input:obj({kind:lit("synthetic_feng"),parent90:fraction,floor:fraction,terminal:{...pos,maximum:0.1191},
      vascular:enumOf("legacy_parent_proxy","total_plasma_proxy"),delay_min:num(0,5)}),
    solver:obj({method:lit("RK4"),step_min:lit(0.05),end_min:lit(210)}),
    assumptions:obj({noise:lit("none"),pvc:lit("none"),harmonization:lit("none"),coupling:lit("independent")}),
    selected_window_index:{type:"integer",minimum:0,maximum:2},
    metrics:obj({windows:{...arr(ref("Window"),3),maxItems:3},vt_target:pos,vt_reference:pos,
      dvr:pos,dvr_minus_one:{type:"number",exclusiveMinimum:-1},k3_over_k4:num(0)}),
    provenance:obj({sources:arr(ref("Source")),claims:arr(ref("Claim"))}),
  })};
fs.writeFileSync("models/blackbox/kinetic-run.schema.json", JSON.stringify(schema,null,2)+"\n");
