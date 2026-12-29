/* Offset Works factory catalog. All geometry is generated from original
   parameterized design profiles, never from uploaded or cached source meshes.
   Catalog names identify styling families, not manufacturer-certified replicas. */
window.OffsetFactoryCatalog=(()=>{
 const definitions=[
 ['tire','falken_azenis_rt615k_tire','Falken Azenis RT615K+','225/45 R17'],
 ['tire','federal_595rs-rr_tire','Federal 595RS-RR','215/45 R17'],
 ['tire','gt_radial_champiro_sx2_rs_tire','GT Radial Champiro SX2 RS','245/40 R18'],
 ['tire','kenda_vezda_uhp_max_kr20a_tire','Kenda Vezda KR20A','245/40 R20'],
 ['tire','kumho_ecsta_v730_tire','Kumho Ecsta V730','205/55 R16'],
 ['tire','nexen_nfera_sur4g_tire',"Nexen N’Fera SUR4G",'275/40 R20'],
 ['tire','nitto_nt555_g2_tire','Nitto NT555 G2','225/45 R17'],
 ['tire','toyo_proxes_r888r','Toyo Proxes R888R'],
 ['lug','bulge_acorn_lug_nut','Bulge acorn'],
 ['lug','extended_thread_acorn_lug_nut','Extended thread acorn'],
 ['lug','inner_hex_tuner_lug_nut','Inner hex tuner',null,'nut-only'],
 ['lug','mcgard_spline_drive_lug_nut','McGard Spline Drive',null,'nut-only'],
 ['lug','muteki_sr48_lug_nut','Muteki SR48'],
 ['lug','open_end_acorn_lug_nut','Open-end acorn'],
 ['lug','project_kics_r40_iconix_lug_nut','Project Kics R40 Iconix'],
 ['lug','rays_17_hex_racing_lug_nut','RAYS 17 Hex Racing L48',null,'l48'],
 ['lug','rays_dura-nut_l42_lug_nut','RAYS Dura-Nut L42'],
 ['lug','six-spline_tuner_lug_nut','Six-spline tuner',null,'nut-only'],
 ['lug','spike_lug_nut','Spike'],
 ['lug','standard_acorn_lug_nut','Standard acorn'],
 ['valve','bmw_rdci_tire_pressure_sensor','BMW RDCi TPMS'],
 ['valve','bmw_valve_stem_for_pressure_sensors','BMW sensor stem 43 mm',null,'43-mm'],
 ['valve','chrome_sleeve_snap-in_valve_stem','Chrome sleeve TR413C',null,'tr413c'],
 ['valve','metal_clamp-in_valve_stem','Metal clamp-in TR416',null,'tr416'],
 ['valve','moto-d_90_degree_valve_stem','Moto-D 90°'],
 ['valve','rays_air_valve','RAYS air valve'],
 ['valve','rubber_snap-in_valve_stem','Rubber snap-in TR413',null,'tr413'],
 ['valve','schrader_ez-sensor_33500_tire_pressure_sensor','Schrader EZ-sensor 33500'],
 ['valve','tr600hp_high_pressure_valve_stem','TR600HP high pressure'],
 ['cap','valve_caps','Aluminum valve cap',null,'aluminum']
 ].map(([kind,id,label,size,variant])=>({kind,id,label,size,variant}));

 const defaults={tireModel:'',lugModel:'',valveModel:'',valveCapModel:''};
 // Multipliers of fitted nut radius and user-selected height. Each outline
 // describes an independent turned body, with genuine drive geometry.
 const lugs={
  bulge_acorn_lug_nut:{profile:[[.76,0],[.98,.08],[1,.15],[.94,.25],[.91,.52],[.88,.68],[.82,.79],[.62,.92],[.31,.985],[0,1]],drive:6,from:.22,to:.72,closed:true,height:22},
  extended_thread_acorn_lug_nut:{profile:[[.65,0],[.70,.06],[.72,.28],[.94,.32],[1,.38],[1,.72],[.84,.80],[.54,.95],[0,1]],drive:6,from:.34,to:.77,closed:true,height:29},
  inner_hex_tuner_lug_nut:{profile:[[.80,0],[1,.12],[.91,.23],[.84,.31],[.84,.87],[.78,1]],innerHex:true,height:28},
  mcgard_spline_drive_lug_nut:{profile:[[.79,0],[1,.10],[1,.23],[.92,.30],[.92,.83],[.85,.95],[.65,1],[0,1]],drive:8,from:.31,to:.9,closed:true,height:28},
  muteki_sr48_lug_nut:{profile:[[.84,0],[1,.065],[1,.16],[.86,.22],[.86,.81],[.92,.86],[.92,.95],[.82,1]],drive:6,from:.23,to:.97,height:36},
  open_end_acorn_lug_nut:{profile:[[.78,0],[1,.12],[1,.23],[.96,.36],[.96,.82],[.82,1]],drive:6,from:.28,to:.93,height:18},
  project_kics_r40_iconix_lug_nut:{profile:[[.85,0],[1,.08],[1,.19],[.83,.25],[.83,.69],[.94,.77],[.94,.90],[.80,.985],[.55,1],[0,1]],drive:6,from:.27,to:.70,closed:true,height:34},
  rays_17_hex_racing_lug_nut:{profile:[[.81,0],[1,.08],[.95,.20],[.92,.27],[.92,.93],[.81,1]],drive:6,from:.25,to:.98,height:40},
  'rays_dura-nut_l42_lug_nut':{profile:[[.76,0],[.96,.08],[1,.16],[1,.75],[.86,.85],[.80,.94],[.64,1]],drive:6,from:.17,to:.79,height:34},
  'six-spline_tuner_lug_nut':{profile:[[.72,0],[1,.12],[.91,.24],[.91,.90],[.80,1]],drive:6,spline:true,from:.24,to:.96,height:28},
  spike_lug_nut:{profile:[[.77,0],[1,.10],[1,.29],[.87,.35],[.71,.47],[.32,.79],[.08,.98],[0,1]],drive:6,from:.10,to:.33,closed:true,height:42},
  standard_acorn_lug_nut:{profile:[[.74,0],[.94,.09],[1,.18],[1,.60],[.88,.71],[.74,.86],[.44,.98],[0,1]],drive:6,from:.16,to:.64,closed:true,height:18}
 };
 const valves={
  bmw_rdci_tire_pressure_sensor:{kind:'clamp',sensor:'BMW RDCi',length:27,base:5.1,shaft:2.7},
  bmw_valve_stem_for_pressure_sensors:{kind:'clamp',length:30,base:4.8,shaft:2.65},
  'chrome_sleeve_snap-in_valve_stem':{kind:'sleeve',length:24,base:4.9,shaft:3.2},
  'metal_clamp-in_valve_stem':{kind:'clamp',length:26,base:5.4,shaft:2.65},
  'moto-d_90_degree_valve_stem':{kind:'elbow',length:27,base:4.6,shaft:2.6},
  rays_air_valve:{kind:'race',length:19,base:4.4,shaft:2.5},
  'rubber_snap-in_valve_stem':{kind:'rubber',length:24,base:5.0,shaft:3.15},
  'schrader_ez-sensor_33500_tire_pressure_sensor':{kind:'rubber',sensor:'Schrader EZ',length:28,base:5.2,shaft:3.25},
  tr600hp_high_pressure_valve_stem:{kind:'reinforced',length:29,base:5.5,shaft:3.2}
 };
 return {definitions,defaults,lugs,valves};
})();
