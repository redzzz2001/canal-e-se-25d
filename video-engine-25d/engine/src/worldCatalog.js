import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tm, toonMat, skyDome } from './toonKit.js';
import { KIT, TEX } from './kitProps.js';
import { buildHeroProp } from './heroScenes3D.js';
import { buildMegaObject } from './megaObjectLibrary.js';

/**
 * worldCatalog.js — 124 Distinct Cel-Shaded 3D Worlds / Backdrops!
 * Works BOTH as:
 *  - Full 2.5D/3D stage themes (`forCutaway = false`: full ground z = -12..+4)
 *  - 3D Cutaway diorama worlds (`forCutaway = true`: ground stops cleanly at z = -0.35 behind U-pit!)
 */

// Compact recipe format:
//   sky: [top, mid, bottom], floor: hex, tex: 'grass'|'sand'|'stone'|'wood'|'copacabana'|null,
//   wall: hex|null, hills: [c1,c2,c3,c4]|null, night: bool, ocean: hex|null,
//   props: [ [kind, x, z, scale, color?], ... ]
export const WORLD_RECIPES = {
  // --- 1. NATURE & BIOMES (16) ---
  pine_forest: { sky: ['#2b6cb0', '#78b8c9', '#cfead6'], floor: '#4d9a36', tex: 'grass', hills: ['#2f6e3a', '#245830', '#3d7d44', '#1f4d2a'], props: [['pine_tree', -3.2, -4.4, 1.2], ['pine_tree', -1.2, -5.2, 1.35], ['pine_tree', 1.4, -4.8, 1.25], ['pine_tree', 3.3, -4.0, 1.15], ['campfire', 2.0, -2.1, 0.9]] },
  autumn_forest: { sky: ['#d97706', '#fbbf24', '#fef3c7'], floor: '#b45309', tex: 'grass', hills: ['#d97706', '#b45309', '#f59e0b', '#92400e'], props: [['tree_autumn', -2.8, -4.2, 1.25], ['tree_yellow', 2.6, -3.8, 1.3], ['tree_autumn', 0.2, -5.2, 1.15]] },
  cherry_blossom: { sky: ['#60a5fa', '#fbcfe8', '#fdf2f8'], floor: '#65c445', tex: 'grass', hills: ['#7ccf4a', '#86efac', '#58b13e', '#4ade80'], props: [['tree_pink', -2.7, -4.0, 1.3], ['tree_pink', 2.6, -4.2, 1.25], ['flowers', 0, -1.6, 1.0]] },
  tropical_jungle: { sky: ['#059669', '#34d399', '#d1fae5'], floor: '#15803d', tex: 'grass', hills: ['#166534', '#14532d', '#15803d', '#065f46'], props: [['palm', -3.0, -3.8, 1.15], ['palm', 2.8, -3.6, 1.1], ['tree_dark', 0, -5.0, 1.4], ['flowers', 0, -1.8, 1.0]] },
  bamboo_grove: { sky: ['#38bdf8', '#a7f3d0', '#ecfdf5'], floor: '#4ade80', tex: 'grass', hills: ['#22c55e', '#16a34a', '#4ade80', '#15803d'], props: [['corn', -2.4, -3.2, 1.35], ['corn', 2.4, -3.2, 1.35], ['corn', 0, -4.5, 1.4]] },
  savanna_sunset: { sky: ['#b91c1c', '#f97316', '#fde047'], floor: '#eab308', tex: 'sand', hills: ['#ca8a04', '#a16207', '#eab308', '#854d0e'], props: [['tree_yellow', -3.0, -4.6, 1.2], ['rock', 2.4, -2.6, 1.3]] },
  sahara_desert: { sky: ['#0284c7', '#7dd3fc', '#fef08a'], floor: '#facc15', tex: 'sand', hills: ['#eab308', '#ca8a04', '#facc15', '#d97706'], props: [['cactus', -2.6, -3.2, 1.1], ['cactus', 2.5, -3.8, 1.2], ['pyramid', 0.4, -6.5, 1.3]] },
  canyon_red: { sky: ['#2563eb', '#93c5fd', '#fed7aa'], floor: '#c2410c', tex: 'sand', hills: ['#9a3412', '#c2410c', '#7c2d12', '#ea580c'], props: [['cactus', -2.4, -3.0, 1.0], ['rock', 2.3, -2.8, 1.6]] },
  snowy_alps: { sky: ['#3b82f6', '#bae6fd', '#f8fafc'], floor: '#f1f5f9', tex: null, hills: ['#e2e8f0', '#cbd5e1', '#f8fafc', '#94a3b8'], props: [['pine_tree', -2.9, -4.2, 1.2], ['pine_tree', 2.8, -4.0, 1.25], ['log_cabin', 0, -5.4, 0.95]] },
  arctic_tundra: { sky: ['#1e3a8a', '#7dd3fc', '#f0f9ff'], floor: '#e0f2fe', tex: null, hills: ['#bae6fd', '#e0f2fe', '#7dd3fc', '#f0f9ff'], props: [['igloo', -2.1, -3.6, 1.0], ['iceberg', 2.6, -5.0, 1.2]] },
  glacier_bay: { sky: ['#0369a1', '#7dd3fc', '#e0f2fe'], floor: '#e0f2fe', tex: null, ocean: '#0284c7', props: [['iceberg', -2.8, -4.8, 1.3], ['iceberg', 2.5, -5.4, 1.1]] },
  active_volcano: { sky: ['#450a0a', '#991b1b', '#f97316'], floor: '#44403c', tex: 'stone', night: true, props: [['volcano', 0, -5.8, 1.35], ['rock', -2.5, -2.6, 1.2], ['rock', 2.6, -2.8, 1.3]] },
  swamp_mist: { sky: ['#365314', '#4d7c0f', '#a3e635'], floor: '#3f6212', tex: 'grass', hills: ['#365314', '#1a2e05', '#3f6212', '#14532d'], props: [['tree_dark', -2.8, -4.0, 1.25], ['tree_dark', 2.7, -4.3, 1.2]] },
  flower_meadow: { sky: ['#38bdf8', '#bae6fd', '#fef9c3'], floor: '#4ade80', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['flowers', 0, -1.6, 1.2], ['tree_pink', -3.0, -4.5, 1.2], ['bee_hive', 2.4, -2.8, 1.0]] },
  mountain_lake: { sky: ['#2563eb', '#93c5fd', '#e0f2fe'], floor: '#4ade80', tex: 'grass', ocean: '#38bdf8', hills: ['#334155', '#475569', '#64748b', '#1e293b'], props: [['pine_tree', -3.1, -3.6, 1.2], ['pine_tree', 3.0, -3.8, 1.15]] },
  waterfall_cliff: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#4ade80', tex: 'grass', hills: ['#475569', '#334155', '#64748b', '#1e293b'], props: [['rock', -2.6, -3.4, 1.8], ['rock', 2.6, -3.4, 1.8], ['palm', 2.8, -2.8, 0.9]] },

  // --- 2. RURAL, FARM & BACKYARD (12) ---
  sunny_farm: { sky: ['#3f9fff', '#9ad6ff', '#fff1d0'], floor: '#5fbf3c', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['farmhouse', -2.4, -4.8, 0.95], ['shed', 3.1, -4.6, 0.95], ['fence', 0, -2.5, 1.0], ['tractor', 2.2, -2.0, 0.78]] },
  sunset_ranch: { sky: ['#9a3412', '#f97316', '#fde047'], floor: '#65a30d', tex: 'grass', hills: ['#4d7c0f', '#3f6212', '#65a30d', '#365314'], props: [['fence', 0, -2.5, 1.0], ['cow', -2.1, -2.2, 0.95], ['shed', 2.6, -4.6, 1.0]] },
  wheat_farm: { sky: ['#2563eb', '#93c5fd', '#fef08a'], floor: '#eab308', tex: 'sand', hills: ['#eab308', '#ca8a04', '#facc15', '#d97706'], props: [['tractor', -2.2, -2.4, 0.85], ['wind_turbine', 2.5, -4.6, 1.05]] },
  corn_plantation: { sky: ['#38bdf8', '#93c5fd', '#fef9c3'], floor: '#4d9a32', tex: 'grass', hills: ['#4d9a32', '#3f7d28', '#65c445', '#2f6e3a'], props: [['corn', -2.3, -2.8, 1.15], ['corn', 2.3, -2.8, 1.15], ['farmhouse', 0, -5.6, 0.9]] },
  apple_orchard: { sky: ['#38bdf8', '#bae6fd', '#fef9c3'], floor: '#4ade80', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['tree_green', -2.8, -3.8, 1.2], ['tree_green', 2.8, -3.8, 1.2], ['barrel', -1.8, -1.8, 0.85]] },
  vineyard_hills: { sky: ['#2563eb', '#93c5fd', '#fde68a'], floor: '#65a30d', tex: 'grass', hills: ['#4d7c0f', '#65a30d', '#84cc16', '#3f6212'], props: [['fence', 0, -2.6, 1.0], ['barrel', -2.2, -2.0, 0.9], ['barrel', 2.2, -2.0, 0.9]] },
  windmill_farm: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#4ade80', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['wind_turbine', -2.4, -4.2, 1.1], ['wind_turbine', 2.4, -4.4, 1.1], ['cow', 0.2, -2.5, 0.85]] },
  bee_apiary: { sky: ['#38bdf8', '#bae6fd', '#fef08a'], floor: '#4ade80', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['bee_hive', -2.2, -2.4, 1.05], ['bee_hive', 2.2, -2.4, 1.05], ['flowers', 0, -1.6, 1.2]] },
  lumberjack_camp: { sky: ['#2b6cb0', '#78b8c9', '#fef3c7'], floor: '#4d7c0f', tex: 'grass', hills: ['#2f6e3a', '#245830', '#3d7d44', '#1f4d2a'], props: [['log_cabin', -2.2, -4.6, 0.95], ['pine_tree', 2.9, -4.0, 1.25], ['pickup_truck', 2.0, -2.4, 0.72]] },
  greenhouse_garden: { sky: ['#38bdf8', '#bae6fd', '#ecfdf5'], floor: '#4ade80', tex: 'grass', props: [['flowers', 0, -1.6, 1.3], ['corn', -2.3, -2.6, 1.0], ['water_truck', 2.5, -3.6, 0.65]] },
  cozy_backyard: { sky: ['#47a9ff', '#9ad6ff', '#def3ff'], floor: '#5fbf3c', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['farmhouse', -2.35, -4.6, 0.92], ['fence', 0, -2.55, 1.0], ['palm', -0.3, -3.5, 0.75], ['tree_yellow', 2.9, -3.1, 1.2]] },
  night_farm: { sky: ['#091436', '#152c63', '#2a4a8c'], floor: '#1e3a2f', tex: 'grass', night: true, hills: ['#14532d', '#064e3b', '#166534', '#052e16'], props: [['farmhouse', -2.4, -4.8, 0.95], ['fence', 0, -2.5, 1.0], ['tractor', 2.3, -2.4, 0.75]] },

  // --- 3. CITY, STREETS & ARCHITECTURE (16) ---
  suburban_neighborhood: { sky: ['#38bdf8', '#93c5fd', '#e0f2fe'], floor: '#cbd5e1', tex: 'stone', props: [['mansion', -2.2, -5.2, 0.85], ['sedan_car', 2.1, -2.4, 0.78, '#ef4444'], ['tree_green', 3.2, -4.2, 1.1]] },
  busy_avenue: { sky: ['#2563eb', '#7dd3fc', '#e0f2fe'], floor: '#64748b', tex: 'stone', props: [['building', -3.0, -6.0, 1.0, '#3b82f6'], ['building', 0.2, -6.4, 1.1, '#f59e0b'], ['building', 3.2, -5.8, 1.0, '#ef4444'], ['taxi_car', -1.8, -2.6, 0.75], ['traffic_light', 2.4, -2.0, 0.85]] },
  neon_cyber_street: { sky: ['#0f0728', '#2e1065', '#701a75'], floor: '#1e1b4b', tex: 'stone', night: true, props: [['building', -2.8, -5.8, 1.1, '#6d28d9'], ['building', 2.8, -5.8, 1.1, '#be185d'], ['supercar', 0, -2.8, 0.82, '#22d3ee']] },
  rainy_night_alley: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#334155', tex: 'stone', night: true, props: [['building', -2.6, -5.2, 1.0, '#475569'], ['building', 2.6, -5.2, 1.0, '#334155'], ['police_car', 1.8, -2.6, 0.76]] },
  luxury_beverly_hills: { sky: ['#0284c7', '#7dd3fc', '#fef9c3'], floor: '#e2e8f0', tex: 'stone', props: [['mansion', 0, -5.6, 1.05], ['supercar', -2.0, -2.5, 0.8, '#facc15'], ['palm', 3.0, -3.5, 1.05]] },
  favela_hillside: { sky: ['#0284c7', '#7dd3fc', '#fef08a'], floor: '#94a3b8', tex: 'stone', hills: ['#4d7c0f', '#3f6212', '#65a30d', '#365314'], props: [['brick_wall', -2.4, -3.6, 1.2], ['building', 0, -5.5, 0.85, '#ea580c'], ['building', 2.4, -5.2, 0.8, '#3b82f6'], ['motorcycle', -1.8, -2.2, 0.85]] },
  european_plaza: { sky: ['#3b82f6', '#93c5fd', '#fef3c7'], floor: '#d6d3d1', tex: 'stone', props: [['building', -2.8, -5.6, 0.95, '#eab308'], ['building', 2.8, -5.6, 0.95, '#fca5a5'], ['bicycle', 2.0, -2.1, 0.9]] },
  tokyo_crossing: { sky: ['#1e1b4b', '#312e81', '#4c1d95'], floor: '#334155', tex: 'stone', night: true, props: [['building', -3.0, -6.0, 1.15, '#ec4899'], ['building', 3.0, -6.0, 1.15, '#06b6d4'], ['taxi_car', 1.8, -2.6, 0.75]] },
  construction_site: { sky: ['#2b82e3', '#80c4ff', '#e0f2fe'], floor: '#cbd5e1', tex: 'stone', props: [['crane', -2.4, -4.8, 0.95], ['scaffolding', 0.4, -3.6, 1.0], ['excavator', 2.2, -2.6, 0.72], ['cement_mixer', -2.1, -2.2, 0.85]] },
  highway_bridge: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#475569', tex: 'stone', ocean: '#0284c7', props: [['steel_beam', 0, -3.2, 1.2], ['suv_car', -1.9, -2.3, 0.75], ['water_truck', 2.0, -2.6, 0.62]] },
  train_station: { sky: ['#38bdf8', '#bae6fd', '#f1f5f9'], floor: '#94a3b8', tex: 'stone', props: [['train', 0, -3.6, 0.92], ['clock', 2.6, -2.4, 0.9]] },
  airport_runway: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#64748b', tex: 'stone', props: [['airplane', 0, -4.2, 1.05], ['radar_dish', 2.8, -3.4, 0.95]] },
  harbor_docks: { sky: ['#0369a1', '#7dd3fc', '#e0f2fe'], floor: '#94a3b8', tex: 'wood', ocean: '#0284c7', props: [['cargo_ship', 0.2, -5.6, 0.95], ['crane', -2.8, -4.2, 0.9], ['forklift', 2.2, -2.2, 0.8]] },
  gas_station: { sky: ['#0284c7', '#7dd3fc', '#fef3c7'], floor: '#64748b', tex: 'stone', props: [['pickup_truck', -1.8, -2.5, 0.76], ['generator', 2.1, -2.4, 0.95]] },
  parking_lot: { sky: ['#38bdf8', '#93c5fd', '#f1f5f9'], floor: '#475569', tex: 'stone', props: [['sedan_car', -2.2, -2.8, 0.75, '#ef4444'], ['suv_car', 0, -3.2, 0.75, '#3b82f6'], ['school_bus', 2.5, -3.4, 0.65]] },
  city_rooftop: { sky: ['#1e3a8a', '#3b82f6', '#93c5fd'], floor: '#94a3b8', tex: 'stone', props: [['helicopter', 0, -3.4, 0.9], ['building', -3.4, -6.5, 1.2, '#475569'], ['building', 3.4, -6.5, 1.2, '#334155']] },

  // --- 4. INTERIORS — HOME, WORK & DAILY LIFE (14) ---
  cozy_living_room: { sky: ['#fef3c7', '#fde68a', '#fffbeb'], floor: '#b4783c', tex: 'wood', wall: '#fef3c7', props: [['sofa', 0, -2.8, 1.05], ['rug', 0, -1.6, 1.0]] },
  modern_kitchen: { sky: ['#f1f5f9', '#e2e8f0', '#ffffff'], floor: '#e2e8f0', tex: 'stone', wall: '#f8fafc', props: [['fridge', -2.2, -2.8, 1.0], ['cauldron', 2.0, -2.4, 0.8]] },
  gamer_bedroom: { sky: ['#1e1b4b', '#312e81', '#1e1b4b'], floor: '#334155', tex: 'wood', wall: '#1e1b4b', night: true, props: [['computer_desk', -1.6, -2.6, 1.05], ['sofa', 1.9, -2.8, 0.85, '#7c3aed']] },
  executive_office: { sky: ['#e2e8f0', '#cbd5e1', '#f8fafc'], floor: '#94a3b8', tex: 'wood', wall: '#e2e8f0', props: [['computer_desk', 0, -2.6, 1.1], ['cash_pile', 2.1, -2.2, 0.85]] },
  classroom_school: { sky: ['#fef9c3', '#fef08a', '#fffbeb'], floor: '#d6d3d1', tex: 'wood', wall: '#fef3c7', props: [['computer_desk', -1.8, -2.5, 0.95], ['atom_model', 2.0, -2.4, 0.85]] },
  supermarket_aisle: { sky: ['#f8fafc', '#f1f5f9', '#ffffff'], floor: '#e2e8f0', tex: 'stone', wall: '#f1f5f9', props: [['fridge', -2.2, -3.0, 1.0], ['fridge', 2.2, -3.0, 1.0]] },
  restaurant_diner: { sky: ['#fee2e2', '#fecaca', '#fff1f2'], floor: '#e2e8f0', tex: 'stone', wall: '#fecaca', props: [['sofa', -1.9, -2.6, 0.9, '#dc2626'], ['sofa', 1.9, -2.6, 0.9, '#dc2626']] },
  gym_fitness: { sky: ['#e2e8f0', '#cbd5e1', '#f1f5f9'], floor: '#475569', tex: null, wall: '#cbd5e1', props: [['hydraulic_piston', -2.1, -2.6, 0.95], ['counterweight', 2.1, -2.6, 0.95]] },
  bank_vault_room: { sky: ['#334155', '#475569', '#64748b'], floor: '#94a3b8', tex: 'stone', wall: '#475569', props: [['safe_vault', 0, -3.0, 1.25], ['gold_bars', -2.0, -2.2, 1.1], ['cash_pile', 2.0, -2.2, 1.0]] },
  courtroom: { sky: ['#78350f', '#92400e', '#b45309'], floor: '#92400e', tex: 'wood', wall: '#78350f', props: [['computer_desk', 0, -2.8, 1.2]] },
  prison_cell: { sky: ['#1e293b', '#334155', '#0f172a'], floor: '#475569', tex: 'stone', wall: '#334155', props: [['prison_bars', 0, -2.4, 1.15]] },
  elevator_shaft: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#334155', tex: 'stone', wall: '#1e293b', props: [['elevator_cab', -0.9, -2.6, 1.0], ['counterweight', 1.5, -2.6, 1.0], ['gear', 0.3, -2.8, 0.85]] },
  attic_wooden: { sky: ['#78350f', '#92400e', '#451a03'], floor: '#8a5229', tex: 'wood', wall: '#78350f', props: [['roof_truss', 0, -2.6, 1.15], ['treasure_chest', 1.9, -2.2, 0.9]] },
  basement_storage: { sky: ['#1e293b', '#334155', '#0f172a'], floor: '#64748b', tex: 'stone', wall: '#475569', props: [['crate', -2.0, -2.4, 1.0], ['generator', 2.0, -2.4, 0.95]] },

  // --- 5. SCIENCE, MEDICAL & HIGH-TECH (14) ---
  chemistry_lab: { sky: ['#e0f2fe', '#bae6fd', '#f0f9ff'], floor: '#e2e8f0', tex: 'stone', wall: '#e0f2fe', props: [['flask_lab', -1.9, -2.3, 1.0, '#22c55e'], ['microscope', 0, -2.5, 1.1], ['flask_lab', 1.9, -2.3, 1.0, '#a855f7']] },
  physics_accelerator: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#334155', tex: 'stone', wall: '#0f172a', night: true, props: [['atom_model', 0, -2.8, 1.2], ['magnet', -2.1, -2.4, 1.0], ['turbine', 2.2, -2.6, 0.8]] },
  hospital_er: { sky: ['#e0f2fe', '#f0f9ff', '#ffffff'], floor: '#e2e8f0', tex: 'stone', wall: '#f0f9ff', props: [['hospital_bed', -0.4, -2.7, 1.0], ['ambulance', 2.6, -3.6, 0.65]] },
  xray_clinic: { sky: ['#0f172a', '#1e3a8a', '#1e293b'], floor: '#cbd5e1', tex: 'stone', wall: '#1e293b', props: [['xray_machine', 0, -2.6, 1.15]] },
  operating_room: { sky: ['#ccfbf1', '#99f6e4', '#f0fdfa'], floor: '#cbd5e1', tex: 'stone', wall: '#ccfbf1', props: [['hospital_bed', 0, -2.6, 1.05], ['heart_3d', 2.1, -2.4, 0.9]] },
  dna_biotech_lab: { sky: ['#0f172a', '#1e3a8a', '#312e81'], floor: '#1e293b', tex: 'stone', wall: '#0f172a', night: true, props: [['dna_helix', -1.8, -2.6, 1.15], ['microscope', 1.8, -2.4, 1.1]] },
  server_datacenter: { sky: ['#020617', '#0f172a', '#1e293b'], floor: '#1e293b', tex: 'stone', wall: '#0f172a', night: true, props: [['server_rack', -2.0, -2.8, 1.0], ['server_rack', 0, -3.0, 1.0], ['server_rack', 2.0, -2.8, 1.0]] },
  robotics_factory: { sky: ['#1e293b', '#334155', '#475569'], floor: '#64748b', tex: 'stone', wall: '#334155', props: [['hydraulic_piston', -2.0, -2.6, 1.0], ['gear', 0, -2.8, 1.1], ['forklift', 2.2, -2.5, 0.8]] },
  nuclear_control_room: { sky: ['#1e293b', '#334155', '#0f172a'], floor: '#475569', tex: 'stone', wall: '#1e293b', props: [['computer_desk', -1.7, -2.5, 1.0], ['tnt_barrel', 2.0, -2.4, 0.95]] },
  observatory_dome: { sky: ['#020617', '#0f172a', '#1e1b4b'], floor: '#334155', tex: 'stone', night: true, props: [['telescope', 0, -2.6, 1.25], ['planet', 2.2, -4.8, 0.85]] },
  cleanroom_chip: { sky: ['#f8fafc', '#e2e8f0', '#ffffff'], floor: '#f1f5f9', tex: 'stone', wall: '#f8fafc', props: [['microscope', -1.8, -2.4, 1.1], ['server_rack', 1.9, -2.8, 0.95]] },
  weather_station: { sky: ['#1e3a8a', '#3b82f6', '#93c5fd'], floor: '#64748b', tex: 'stone', hills: ['#334155', '#475569', '#64748b', '#1e293b'], props: [['radar_dish', -2.0, -2.8, 1.1], ['wind_turbine', 2.2, -3.6, 0.95]] },
  brain_mindscape: { sky: ['#2e1065', '#581c87', '#7e22ce'], floor: '#3b0764', tex: null, night: true, props: [['brain', 0, -3.0, 1.3]] },
  bloodstream_interior: { sky: ['#450a0a', '#7f1d1d', '#991b1b'], floor: '#7f1d1d', tex: null, wall: '#450a0a', props: [['heart_3d', 0, -2.8, 1.25]] },

  // --- 6. INDUSTRIAL, MACHINES & ENGINEERING (12) ---
  auto_garage: { sky: ['#334155', '#475569', '#64748b'], floor: '#64748b', tex: 'stone', wall: '#334155', props: [['supercar', -0.5, -2.6, 0.85, '#ef4444'], ['gear', 2.3, -2.4, 0.9]] },
  car_factory: { sky: ['#1e293b', '#334155', '#475569'], floor: '#64748b', tex: 'stone', wall: '#1e293b', props: [['sedan_car', 0, -2.6, 0.82, '#3b82f6'], ['hydraulic_piston', -2.2, -2.6, 1.0], ['gear', 2.2, -2.6, 1.0]] },
  steel_foundry: { sky: ['#451a03', '#7c2d12', '#ea580c'], floor: '#44403c', tex: 'stone', wall: '#292524', props: [['steel_beam', 0, -2.6, 1.1], ['cauldron', 2.1, -2.4, 1.0]] },
  oil_rig_ocean: { sky: ['#0369a1', '#38bdf8', '#bae6fd'], floor: '#475569', tex: 'stone', ocean: '#0369a1', props: [['crane', -2.2, -3.6, 0.95], ['valve_pipe', 1.8, -2.4, 1.0], ['helicopter', 2.2, -4.2, 0.7]] },
  hydroelectric_dam: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#94a3b8', tex: 'stone', ocean: '#0284c7', props: [['concrete_slab', 0, -3.4, 1.3], ['turbine', -2.0, -2.6, 0.85], ['generator', 2.1, -2.4, 1.0]] },
  wind_farm: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#4ade80', tex: 'grass', hills: ['#6cc24a', '#58b13e', '#83d35b', '#4ea23a'], props: [['wind_turbine', -2.5, -4.0, 1.15], ['wind_turbine', 0, -4.8, 1.2], ['wind_turbine', 2.5, -4.0, 1.15]] },
  solar_power_plant: { sky: ['#0284c7', '#38bdf8', '#fef08a'], floor: '#eab308', tex: 'sand', props: [['generator', 0, -2.8, 1.0]] },
  mine_tunnel: { sky: ['#1c1917', '#292524', '#44403c'], floor: '#44403c', tex: 'stone', wall: '#292524', props: [['gold_bars', -1.8, -2.2, 1.0], ['diamond_giant', 1.9, -2.4, 0.95], ['tnt_barrel', 0, -2.6, 0.9]] },
  water_treatment_plant: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#cbd5e1', tex: 'stone', props: [['valve_pipe', -1.8, -2.5, 1.05], ['water_truck', 2.0, -3.0, 0.68]] },
  recycling_center: { sky: ['#38bdf8', '#93c5fd', '#e0f2fe'], floor: '#94a3b8', tex: 'stone', props: [['dump_truck', -1.8, -3.0, 0.68], ['forklift', 2.1, -2.4, 0.85]] },
  shipyard_crane: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#64748b', tex: 'stone', ocean: '#0369a1', props: [['crane', -2.4, -4.0, 1.05], ['cargo_ship', 1.4, -5.2, 0.88]] },
  warehouse_logistics: { sky: ['#334155', '#475569', '#64748b'], floor: '#94a3b8', tex: 'stone', wall: '#475569', props: [['forklift', -1.8, -2.4, 0.9], ['crate', 1.8, -2.4, 1.1], ['crate', 2.5, -2.4, 0.9]] },

  // --- 7. OCEAN, COAST & UNDERWATER (10) ---
  copacabana_beach: { sky: ['#2e98ff', '#7fd2ff', '#dff5ff'], floor: '#f2d08a', tex: 'sand', ocean: '#38bdf8', props: [['palm', -2.8, -3.2, 1.0], ['lifeguardTower', 2.6, -3.8, 0.9], ['umbrella', -1.6, -2.2, 0.85]] },
  deserted_island: { sky: ['#0284c7', '#38bdf8', '#e0f7ff'], floor: '#f2d08a', tex: 'sand', ocean: '#0284c7', props: [['palm', -0.4, -3.2, 1.1], ['treasure_chest', 1.8, -2.2, 0.95], ['campfire', -1.9, -2.2, 0.9]] },
  lighthouse_cliff: { sky: ['#0b1d4a', '#1d3f86', '#3d6bb3'], floor: '#64748b', tex: 'stone', night: true, ocean: '#1e3a8a', props: [['lighthouseTower', -2.2, -4.8, 0.85], ['boat', 2.2, -5.4, 1.0]] },
  pirate_cove: { sky: ['#0369a1', '#38bdf8', '#fef3c7'], floor: '#f2d08a', tex: 'sand', ocean: '#0369a1', props: [['treasure_chest', -1.8, -2.2, 1.05], ['barrel', 1.9, -2.2, 0.95], ['boat', 0.4, -5.2, 1.15]] },
  coral_reef_underwater: { sky: ['#0369a1', '#0284c7', '#38bdf8'], floor: '#fde68a', tex: 'sand', props: [['shark', 0, -3.2, 1.05], ['submarine', -2.2, -4.2, 0.72]] },
  deep_abyss_trench: { sky: ['#020617', '#082f49', '#0c4a6e'], floor: '#1e293b', tex: 'stone', night: true, props: [['submarine', 0, -3.4, 0.85], ['shark', 2.2, -2.8, 0.95]] },
  sunken_shipwreck: { sky: ['#082f49', '#0369a1', '#0284c7'], floor: '#d6d3d1', tex: 'sand', props: [['boat', -1.6, -3.6, 1.2], ['treasure_chest', 1.8, -2.3, 1.0]] },
  antarctic_ice_sea: { sky: ['#1e3a8a', '#60a5fa', '#e0f2fe'], floor: '#f0f9ff', tex: null, ocean: '#1d4ed8', props: [['iceberg', -2.4, -4.4, 1.25], ['cargo_ship', 2.0, -5.4, 0.8]] },
  cruise_deck: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#b4783c', tex: 'wood', ocean: '#0284c7', props: [['lifebuoy', -2.0, -2.2, 1.0], ['umbrella', 2.0, -2.4, 0.9]] },
  stormy_open_sea: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#1e3a8a', tex: null, night: true, ocean: '#0f172a', props: [['cargo_ship', 0, -4.6, 0.95], ['tornado', 2.6, -5.2, 1.1]] },

  // --- 8. SPACE & SCI-FI (12) ---
  moon_surface: { sky: ['#000000', '#090d16', '#111827'], floor: '#94a3b8', tex: 'stone', night: true, hills: ['#64748b', '#475569', '#94a3b8', '#334155'], props: [['rocket', -2.0, -3.6, 0.95], ['planet', 2.4, -6.5, 1.1, '#3b82f6']] },
  mars_colony: { sky: ['#7c2d12', '#c2410c', '#fdba74'], floor: '#c2410c', tex: 'sand', hills: ['#9a3412', '#7c2d12', '#c2410c', '#ea580c'], props: [['rocket', -2.2, -3.8, 0.95], ['radar_dish', 2.2, -2.8, 1.0]] },
  saturn_orbit: { sky: ['#020617', '#0f172a', '#1e1b4b'], floor: '#334155', tex: 'stone', night: true, props: [['planet', 0, -4.5, 1.35, '#eab308']] },
  deep_space_nebula: { sky: ['#1e1b4b', '#4c1d95', '#831843'], floor: '#1e1b4b', tex: null, night: true, props: [['planet', -2.0, -4.8, 0.95, '#ec4899'], ['ufo', 2.0, -3.4, 0.85]] },
  space_station_interior: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#cbd5e1', tex: 'stone', wall: '#1e293b', props: [['server_rack', -2.1, -2.8, 1.0], ['magic_portal', 2.0, -2.8, 0.85, '#38bdf8']] },
  rocket_launchpad: { sky: ['#1d4ed8', '#60a5fa', '#dbeafe'], floor: '#64748b', tex: 'stone', props: [['rocket', 0, -3.6, 1.2], ['crane', -1.8, -3.6, 0.95]] },
  asteroid_belt: { sky: ['#020617', '#111827', '#1f2937'], floor: '#475569', tex: 'stone', night: true, props: [['rock', -2.4, -3.0, 1.6], ['rock', 2.4, -3.2, 1.7], ['ufo', 0, -3.8, 0.9]] },
  alien_jungle_planet: { sky: ['#4c1d95', '#7c3aed', '#22d3ee'], floor: '#0d9488', tex: 'grass', night: true, hills: ['#6d28d9', '#5b21b6', '#0f766e', '#115e59'], props: [['tree_pink', -2.6, -3.8, 1.25], ['ufo', 2.0, -3.6, 0.85]] },
  black_hole_horizon: { sky: ['#000000', '#1e1b4b', '#7c2d12'], floor: '#0f172a', tex: null, night: true, props: [['magic_portal', 0, -3.4, 1.4, '#f97316']] },
  sun_corona: { sky: ['#7c2d12', '#ea580c', '#fde047'], floor: '#f59e0b', tex: null, props: [['planet', 0, -4.6, 1.4, '#f97316']] },
  cyberpunk_megacity: { sky: ['#090d16', '#3b0764', '#be185d'], floor: '#1e293b', tex: 'stone', night: true, props: [['building', -2.8, -5.8, 1.2, '#7c3aed'], ['building', 2.8, -5.8, 1.2, '#06b6d4'], ['ufo', 0, -4.0, 0.8]] },
  time_machine_chamber: { sky: ['#0f172a', '#312e81', '#4f46e5'], floor: '#334155', tex: 'stone', wall: '#1e1b4b', night: true, props: [['magic_portal', 0, -2.8, 1.25, '#38bdf8'], ['clock', 2.2, -2.4, 1.0]] },

  // --- 9. HISTORY, MYSTERY & ADVENTURE (10) ---
  ancient_egypt_pyramids: { sky: ['#0284c7', '#38bdf8', '#fde047'], floor: '#eab308', tex: 'sand', props: [['pyramid', -1.8, -5.5, 1.25], ['pyramid', 2.2, -6.2, 1.0], ['treasure_chest', 2.0, -2.2, 0.9]] },
  medieval_castle_courtyard: { sky: ['#2563eb', '#93c5fd', '#e0f2fe'], floor: '#94a3b8', tex: 'stone', props: [['castle', 0, -5.2, 1.05], ['crown_3d', 2.2, -2.2, 0.9]] },
  roman_colosseum: { sky: ['#0284c7', '#7dd3fc', '#fef3c7'], floor: '#eab308', tex: 'sand', props: [['brick_wall', -2.4, -4.0, 1.3], ['brick_wall', 2.4, -4.0, 1.3]] },
  viking_fjord: { sky: ['#1e3a8a', '#60a5fa', '#e0f2fe'], floor: '#4d7c0f', tex: 'grass', ocean: '#1e40af', hills: ['#334155', '#1e293b', '#475569', '#0f172a'], props: [['boat', 0, -4.8, 1.2], ['log_cabin', -2.6, -4.0, 0.9]] },
  wild_west_town: { sky: ['#0284c7', '#7dd3fc', '#fed7aa'], floor: '#d97706', tex: 'sand', hills: ['#b45309', '#92400e', '#d97706', '#78350f'], props: [['shed', -2.4, -4.4, 1.0], ['cactus', 2.5, -3.0, 1.1], ['tnt_barrel', 1.8, -2.2, 0.9]] },
  mayan_temple_jungle: { sky: ['#059669', '#34d399', '#fef08a'], floor: '#15803d', tex: 'grass', props: [['pyramid', 0, -5.4, 1.2], ['palm', -2.8, -3.4, 1.05], ['palm', 2.8, -3.4, 1.05]] },
  haunted_cemetery: { sky: ['#090d16', '#1e1b4b', '#312e81'], floor: '#1e293b', tex: 'grass', night: true, props: [['coffin', -1.8, -2.4, 0.95], ['tree_dark', 2.6, -3.8, 1.2], ['cauldron', 1.8, -2.3, 0.85]] },
  underground_bunker: { sky: ['#1e293b', '#334155', '#0f172a'], floor: '#475569', tex: 'stone', wall: '#334155', props: [['bunker_hatch', -1.9, -2.4, 1.0], ['generator', 2.0, -2.5, 0.95]] },
  secret_cave_crystals: { sky: ['#0f172a', '#1e1b4b', '#312e81'], floor: '#334155', tex: 'stone', wall: '#1e1b4b', night: true, props: [['diamond_giant', -1.9, -2.5, 1.05], ['diamond_giant', 2.0, -2.6, 0.95], ['treasure_chest', 0, -2.6, 0.9]] },
  atlantis_ruins: { sky: ['#082f49', '#0284c7', '#22d3ee'], floor: '#cbd5e1', tex: 'stone', props: [['castle', 0, -5.4, 0.95], ['shark', 2.2, -3.0, 0.9]] },

  // --- 10. EXTREME DISASTERS & ARENAS (8) ---
  tornado_alley: { sky: ['#1e293b', '#475569', '#94a3b8'], floor: '#4d7c0f', tex: 'grass', props: [['tornado', 0.4, -4.0, 1.25], ['farmhouse', -2.6, -4.8, 0.88]] },
  flooded_street: { sky: ['#1e293b', '#475569', '#64748b'], floor: '#0284c7', tex: null, ocean: '#0284c7', props: [['building', -2.8, -5.6, 1.0, '#64748b'], ['sedan_car', 1.8, -2.6, 0.76, '#ef4444'], ['boat', -1.6, -2.6, 0.85]] },
  meteor_impact_crater: { sky: ['#450a0a', '#991b1b', '#f97316'], floor: '#292524', tex: 'stone', night: true, props: [['volcano', 0, -5.0, 1.1], ['fire_truck', 2.2, -2.8, 0.65]] },
  lava_river_hell: { sky: ['#450a0a', '#7f1d1d', '#ea580c'], floor: '#ea580c', tex: null, night: true, props: [['rock', -2.4, -2.8, 1.5], ['rock', 2.4, -2.8, 1.5], ['volcano', 0, -5.6, 1.3]] },
  boxing_arena: { sky: ['#0f172a', '#1e293b', '#334155'], floor: '#2563eb', tex: null, wall: '#0f172a', night: true, props: [['fence', 0, -2.4, 0.7]] },
  soccer_stadium: { sky: ['#1d4ed8', '#38bdf8', '#bbf7d0'], floor: '#22c55e', tex: 'grass', props: [['fence', 0, -3.2, 1.0]] },
  race_track_pit: { sky: ['#0284c7', '#7dd3fc', '#e0f2fe'], floor: '#334155', tex: 'stone', props: [['supercar', -1.6, -2.6, 0.82, '#ef4444'], ['supercar', 1.8, -2.8, 0.82, '#facc15']] },
  military_base: { sky: ['#1e3a8a', '#64748b', '#cbd5e1'], floor: '#64748b', tex: 'stone', props: [['helicopter', -1.8, -3.6, 0.85], ['radar_dish', 2.2, -3.0, 1.0], ['fence', 0, -2.6, 1.0]] },
};

// Map legacy names so existing themes/backdrops resolve seamlessly!
const WORLD_ALIASES = {
  backyard: 'cozy_backyard',
  forest_survival: 'pine_forest',
  construction: 'construction_site',
  machine_lab: 'physics_accelerator',
  beach_island: 'copacabana_beach',
};

function spawnWorldProp(kind, color) {
  if (kind === 'tree_green') return KIT.tree({ palette: 'green', seed: 11 });
  if (kind === 'tree_yellow') return KIT.tree({ palette: 'yellow', seed: 12 });
  if (kind === 'tree_pink') return KIT.tree({ palette: 'pink', seed: 13 });
  if (kind === 'tree_autumn') return KIT.tree({ palette: 'autumn', seed: 14 });
  if (kind === 'tree_dark') return KIT.tree({ palette: 'dark', seed: 15 });
  if (KIT[kind]) return KIT[kind](color ? { color } : {});
  const mega = buildMegaObject(kind, color ? { color } : {});
  if (mega) return mega;
  return buildHeroProp(kind, color || '#38bdf8');
}

function getFloorMap(texName, color) {
  if (texName === 'grass') return TEX.grass([8, 5]);
  if (texName === 'sand') return TEX.sand([8, 4]);
  if (texName === 'stone') return TEX.stoneTiles(color || '#cbd5e1', [10, 5]);
  if (texName === 'wood') return TEX.wood(color || '#b4783c', [6, 3], 'wfloor');
  if (texName === 'copacabana') return TEX.copacabana([6, 1]);
  return null;
}

export function hasWorldRecipe(name) {
  const k = String(name || '').toLowerCase().trim();
  return Boolean(WORLD_RECIPES[k] || WORLD_RECIPES[WORLD_ALIASES[k]]);
}

export function listWorldNames() {
  return Object.keys(WORLD_RECIPES);
}

/**
 * Builds any of the 124 worlds into `sb` (`SceneBuilder`).
 * Returns `daySky` mesh so cutaway day/night controller can toggle it cleanly.
 */
export function buildWorldFromCatalog(sb, worldName, { forCutaway = false } = {}) {
  const raw = String(worldName || 'cozy_backyard').toLowerCase().trim();
  const key = WORLD_ALIASES[raw] || (WORLD_RECIPES[raw] ? raw : 'cozy_backyard');
  const rec = WORLD_RECIPES[key];

  const [top, mid, bottom] = rec.sky;
  const daySky = skyDome({
    top,
    mid,
    bottom,
    sunDir: [0.35, 0.55, -1],
    sunColor: rec.night ? '#c4b5fd' : '#fff6d0',
    sunStrength: rec.night ? 0.25 : 0.48,
  });
  sb.backgroundLayer.add(daySky);

  if (rec.night) {
    sb.backgroundLayer.add(KIT.stars({ count: 160, seed: 55, radius: 55 }));
  }

  if (rec.hills) {
    sb.backgroundLayer.add(KIT.hills({ palette: rec.hills }));
  }

  if (rec.ocean) {
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 22),
      toonMat(rec.ocean, { map: TEX.water([8, 4], rec.night) })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.08, -15.5);
    sb.backgroundLayer.add(ocean);
  }

  const fmap = getFloorMap(rec.tex, rec.floor);
  const floorCol = fmap ? '#ffffff' : (rec.floor || '#5fbf3c');
  if (forCutaway) {
    const lawn = tm(new THREE.BoxGeometry(28, 0.24, 14), floorCol, {
      map: fmap,
      outline: false,
      pos: [0, -0.12, -7.35],
    });
    sb.floorMesh = lawn;
    sb.midgroundLayer.add(lawn);
    for (const sx of [-4.25, 4.25]) {
      sb.midgroundLayer.add(
        tm(new THREE.BoxGeometry(4.2, 0.24, 1.65), floorCol, {
          map: fmap,
          outline: false,
          pos: [sx, -0.12, 0.44],
        })
      );
    }
  } else {
    const floor = tm(new THREE.BoxGeometry(36, 0.3, 26), floorCol, {
      map: fmap,
      outline: false,
      pos: [0, -0.15, -4.5],
    });
    sb.floorMesh = floor;
    sb.midgroundLayer.add(floor);
  }

  if (rec.wall) {
    const wall = tm(new THREE.BoxGeometry(18, 8.5, 0.35), rec.wall, { t: 0.025, pos: [0, 4.1, -4.8] });
    sb.backgroundLayer.add(wall);
    // Cozy window / panel accent on interior walls
    sb.backgroundLayer.add(
      tm(new RoundedBoxGeometry(2.4, 1.5, 0.12, 2, 0.04), rec.night ? '#38bdf8' : '#bae6fd', {
        t: 0.018,
        pos: [2.6, 2.5, -4.6],
        emissive: '#38bdf8',
        emissiveIntensity: 0.22,
      })
    );
  }

  for (const [kind, px, pz, sc, col] of rec.props || []) {
    const obj = spawnWorldProp(kind, col);
    if (!obj) continue;
    obj.position.set(px, 0, pz);
    if (sc) obj.scale.multiplyScalar(sc);
    const targetLayer = pz < -3.8 ? sb.backgroundLayer : sb.midgroundLayer;
    targetLayer.add(obj);
    if (obj.userData?.megaAnim || obj.userData?.animType) {
      sb.animatedProps.push({ kind: 'mega_prop', mesh: obj, basePos: obj.position.clone() });
    }
  }

  return { daySky, isIndoorOrNight: Boolean(rec.wall || rec.night) };
}
