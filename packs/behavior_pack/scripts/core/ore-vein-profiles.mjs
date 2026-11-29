/**
 * TFC v3.2.26 configured-feature vein catalogue.
 * Source parameters are retained verbatim for auditing. They are NOT Bedrock
 * spawn probabilities; Bedrock placement requires a separately calibrated
 * world-height mapping and feature attempt model.
 */
const SEDIMENTARY = Object.freeze(["shale","claystone","limestone","conglomerate","dolomite","chert","chalk"]);
const INTRUSIVE = Object.freeze(["granite","diorite","gabbro"]);
const EXTRUSIVE = Object.freeze(["rhyolite","basalt","andesite","dacite"]);
const METAMORPHIC = Object.freeze(["quartzite","slate","phyllite","schist","gneiss","marble"]);
const ALL_ROCKS = Object.freeze([...INTRUSIVE,...EXTRUSIVE,...SEDIMENTARY,...METAMORPHIC]);
const make = (id,type,rarity,density,minY,maxY,size,hostRocks,extra={}) => Object.freeze({
  id,type,rarity,density,minY,maxY,size,hostRocks:Object.freeze([...hostRocks]),...extra
});
const BASE_ORE_VEIN_PROFILES = [
 make("amethyst","disc",25,0.20,40,60,8,[...SEDIMENTARY,...METAMORPHIC]),
 make("bituminous_coal","disc",210,0.90,-35,-12,50,SEDIMENTARY),
 make("borax","disc",40,0.20,40,100,23,["claystone","limestone","shale"]),
 make("cinnabar","cluster",14,0.60,-70,10,18,["quartzite","phyllite","gneiss","schist"]),
 make("cryolite","cluster",16,0.70,-70,-10,18,["granite","diorite"]),
 make("diamond","pipe",30,0.15,-64,100,null,["gabbro"]),
 make("diorite_dike","pipe",300,0.98,-64,180,null,ALL_ROCKS,{intrusionRock:"diorite"}),
 make("emerald","pipe",80,0.15,-64,100,null,["granite","diorite","gabbro"]),
 make("fake_native_gold","cluster",16,0.35,-50,70,15,[...EXTRUSIVE,...INTRUSIVE]),
 make("gabbro_dike","pipe",300,0.98,-64,180,null,ALL_ROCKS,{intrusionRock:"gabbro"}),
 make("gabbro_garnierite","cluster",20,0.60,-80,0,30,["gabbro"]),
 make("granite_dike","pipe",300,0.98,-64,180,null,ALL_ROCKS,{intrusionRock:"granite"}),
 make("graphite","cluster",20,0.40,-30,60,20,["gneiss","marble","quartzite","schist"]),
 make("gravel","disc",30,0.98,-64,100,44,ALL_ROCKS),
 make("gypsum","disc",70,0.30,40,100,25,SEDIMENTARY),
 make("halite","disc",110,0.85,-45,-12,35,SEDIMENTARY),
 make("kaolin_disc","kaolin_disc",40,1.00,75,110,18,[],{biomeTags:["tfc:kaolin_clay_spawns_in"],indicator:{depth:35,spread:5,rarity:10,undergroundRarity:1,undergroundCount:0,blocks:[{block:"tfc:plant/blood_lily"}]}}),
 make("lapis_lazuli","cluster",30,0.12,-20,80,30,["limestone","marble"]),
 make("lignite","disc",160,0.85,-20,-8,40,SEDIMENTARY),
 make("normal_bismuthinite","cluster",45,0.60,-80,20,40,INTRUSIVE),
 make("normal_garnierite","cluster",25,0.30,-80,0,18,INTRUSIVE),
 make("normal_malachite","cluster",45,0.50,-30,70,30,["marble","limestone","chalk","dolomite"]),
 make("normal_native_gold","cluster",90,0.25,0,70,15,[...EXTRUSIVE,...INTRUSIVE]),
 make("normal_native_silver","cluster",25,0.60,-80,20,25,["granite","diorite","gneiss","schist"]),
 make("normal_sphalerite","cluster",45,0.60,-80,20,40,INTRUSIVE),
 make("normal_tetrahedrite","cluster",40,0.50,-30,70,30,["quartzite","slate","phyllite","schist","gneiss","marble"]),
 make("opal","disc",25,0.20,40,60,8,[...SEDIMENTARY,...EXTRUSIVE]),
 make("rich_native_gold","cluster",50,0.50,-80,20,40,INTRUSIVE),
 make("saltpeter","disc",110,0.40,40,100,35,SEDIMENTARY),
 make("sulfur","disc",4,0.25,-64,-45,18,[...INTRUSIVE,...METAMORPHIC]),
 make("surface_bismuthinite","cluster",32,0.30,40,130,20,SEDIMENTARY),
 make("surface_cassiterite","cluster",5,0.40,80,180,15,INTRUSIVE),
 make("surface_hematite","cluster",45,0.40,10,90,20,EXTRUSIVE),
 make("surface_limonite","cluster",90,0.40,10,90,20,SEDIMENTARY),
 make("surface_magnetite","cluster",90,0.40,10,90,20,SEDIMENTARY),
 make("surface_malachite","cluster",32,0.25,40,130,20,["marble","limestone","chalk","dolomite"]),
 make("surface_native_copper","cluster",24,0.25,40,130,20,EXTRUSIVE),
 make("surface_native_silver","cluster",15,0.20,90,180,10,["granite","diorite"]),
 make("surface_sphalerite","cluster",30,0.30,40,130,20,EXTRUSIVE),
 make("surface_tetrahedrite","cluster",7,0.25,90,170,20,["quartzite","slate","phyllite","schist","gneiss","marble"]),
 make("sylvite","disc",60,0.35,40,100,35,["shale","claystone","chert"])
];
const SOURCE_GEOMETRY = Object.freeze({
 amethyst:{height:4}, bituminous_coal:{height:3,projectToSurface:true,projectOffset:true},
 borax:{height:3}, cinnabar:{}, cryolite:{},
 diamond:{height:60,radius:5,minSkew:5,maxSkew:13,minSlant:0,maxSlant:2,sign:0},
 diorite_dike:{height:150,radius:18,minSkew:7,maxSkew:20,minSlant:2,maxSlant:5,sign:0},
 emerald:{height:60,radius:5,minSkew:5,maxSkew:13,minSlant:0,maxSlant:2,sign:0},
 fake_native_gold:{},gabbro_dike:{height:150,radius:18,minSkew:7,maxSkew:20,minSlant:2,maxSlant:5,sign:0},
 gabbro_garnierite:{},granite_dike:{height:150,radius:18,minSkew:7,maxSkew:20,minSlant:2,maxSlant:5,sign:0},
 graphite:{},gravel:{height:2},gypsum:{height:5},halite:{height:4,projectToSurface:true,projectOffset:true},
 kaolin_disc:{height:6},lapis_lazuli:{},lignite:{height:2,projectToSurface:true,projectOffset:true},
 normal_bismuthinite:{},normal_garnierite:{},normal_malachite:{},normal_native_gold:{},normal_native_silver:{},normal_sphalerite:{},normal_tetrahedrite:{},
 opal:{height:4},rich_native_gold:{},saltpeter:{height:5},sulfur:{height:5,nearLava:true},
 surface_bismuthinite:{},surface_cassiterite:{},surface_hematite:{},surface_limonite:{},surface_magnetite:{},surface_malachite:{},
 surface_native_copper:{},surface_native_silver:{},surface_sphalerite:{},surface_tetrahedrite:{},sylvite:{height:5}
});
export const TFC_ORE_VEIN_PROFILES = Object.freeze(BASE_ORE_VEIN_PROFILES.map(profile => Object.freeze({...profile,...SOURCE_GEOMETRY[profile.id]})));
const BY_ID = new Map(TFC_ORE_VEIN_PROFILES.map(profile=>[profile.id,profile]));
export function getOreVeinProfile(id){return BY_ID.get(String(id??"").toLowerCase())??null;}
export function getOreVeinProfiles(){return TFC_ORE_VEIN_PROFILES;}
/**
 * sourceY is the Java TFC source-coordinate Y value from the v3.2.26 data.
 * Do not pass Bedrock Y directly: the two world-generation coordinate models
 * need an explicit project-level conversion before runtime generation.
 */
export function getEligibleOreVeinProfiles({hostRock,sourceY,biomeTags=[]}={}){
 const y=Number(sourceY),rock=String(hostRock??"").toLowerCase();
 if(!Number.isFinite(y))return [];
 const tags=new Set(Array.isArray(biomeTags)?biomeTags.map(String):[]);
 return TFC_ORE_VEIN_PROFILES.filter(profile=>
  y>=profile.minY&&y<=profile.maxY&&
  (profile.hostRocks.length===0?profile.biomeTags?.some(tag=>tags.has(tag)):profile.hostRocks.includes(rock))
 );
}
