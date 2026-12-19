import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root=process.cwd();
const blockPath="packs/behavior_pack/blocks/wild_crop.json";
const atlasPath="packs/resource_pack/textures/terrain_texture.json";
const outputDir="packs/resource_pack/textures/blocks/wild_crops";
const block=JSON.parse(fs.readFileSync(blockPath,"utf8"));
const atlas=JSON.parse(fs.readFileSync(atlasPath,"utf8"));
const cropTypes=block["minecraft:block"].description.states["tfc:wild_crop_type"];
const states=["immature","mature","dead","harvested"];
const tallCrops=new Set(["green_beans","jute","maize","papyrus","sugarcane","tomato"]);
const partsFor=crop=>tallCrops.has(crop)?["bottom","top"]:["single"];
const palettes={
 cassava:["#477b36","#91b84b","#a7a08b"],green_beans:["#397a32","#70b94b","#8d9360"],lentils:["#547d38","#a2b65b","#a28b68"],peanuts:["#477b35","#8eaa4d","#a77c4d"],soybean:["#477b36","#8fb65a","#a18a55"],
 barley:["#63813a","#d1b65d","#a49a6b"],oat:["#648442","#d6c47c","#a7a083"],rye:["#52763a","#b7a05b","#918b6a"],maize:["#397a32","#d7b63d","#8f9b59"],wheat:["#6b873c","#d9bd63","#aaa078"],
 rice:["#4d853d","#d0c17a","#a2a68b"],beet:["#4b8238","#b74e55","#9d866e"],cabbage:["#397d43","#76b65c","#8e9b72"],carrot:["#52843b","#e28b3d","#9d8c67"],garlic:["#668343","#e0d4b6","#a49b85"],onion:["#5b843d","#c49a62","#a58d70"],potato:["#527c3a","#b99a62","#9d8b70"],squash:["#4a8138","#d5a63f","#958d66"],tomato:["#397d37","#d34d43","#8b9667"],red_bell_pepper:["#3b8039","#d64a3e","#89966b"],yellow_bell_pepper:["#3b8039","#e2c43c","#92986c"],
 pumpkin:["#4b8138","#df8734","#92966b"],melon:["#3c823c","#a9bd58","#87966c"],canola:["#477f38","#e3d24c","#9d9b70"],radish:["#4a813b","#d46a78","#a39b84"],alfalfa:["#3c7d37","#a7bd55","#89966b"],jute:["#557d39","#b7a15d","#a19a7a"],papyrus:["#648344","#c7b86c","#a5a080"],sugarcane:["#48823d","#a6c16a","#9ba17c"]
};
const shapeFor=id=>["maize","sugarcane","papyrus","jute"].includes(id)?"stalk":["wheat","barley","oat","rye","rice","canola"].includes(id)?"grain":["pumpkin","melon","squash","tomato","red_bell_pepper","yellow_bell_pepper"].includes(id)?"fruit":["green_beans","lentils","peanuts","soybean"].includes(id)?"pod":["garlic","onion"].includes(id)?"bulb":["carrot","radish","beet","potato","cassava"].includes(id)?"root":"leaf";
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type);const out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length,0);t.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([t,data])),8+data.length);return out;}
function png(pixels){const raw=Buffer.alloc((16*4+1)*16);for(let y=0;y<16;y++){raw[y*65]=0;for(let x=0;x<16;x++)pixels[y*16+x].copy(raw,y*65+1+x*4);}const ih=Buffer.alloc(13);ih.writeUInt32BE(16,0);ih.writeUInt32BE(16,4);ih[8]=8;ih[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ih),chunk("IDAT",zlib.deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);}
function rgba(hex,a=255){const n=parseInt(hex.slice(1),16);return Buffer.from([(n>>16)&255,(n>>8)&255,n&255,a]);}
function makePixels(id,state,part="single"){const [leaf,fruit,dead]=palettes[id]??["#56843c","#c3ae61","#9a967e"];const shape=shapeFor(id);const transparent=Buffer.from([0,0,0,0]);const base=Array.from({length:256},()=>transparent);const leafC=rgba(state==="dead"?dead:leaf),fruitC=rgba(state==="dead"?"#8a806b":fruit),shade=rgba(state==="dead"?"#716f62":"#285b2b"),light=rgba(state==="dead"?"#b1a58a":"#a8c96a");
const put=(x,y,c)=>{if(x>=0&&x<16&&y>=0&&y<16)base[y*16+x]=c;};
const stem=state==="dead"?rgba("#827b64"):rgba("#47763a");
for(let y=5;y<15;y++)put(7+(y%3===0?1:0),y,stem);
if(shape==="stalk"){for(let y=2;y<15;y++){put(6,y,leafC);put(9,y,leafC);if(y%3===0){put(5,y-1,light);put(10,y-1,shade);}}for(let x=5;x<11;x++)put(x,3,fruitC);}
else if(shape==="grain"){for(let y=2;y<14;y++){put(5,y,leafC);put(9,y,leafC);if(y<8){put(4,y,fruitC);put(10,y+1,fruitC);} }for(let x=5;x<11;x+=2)put(x,1,fruitC);}
else if(shape==="fruit"){for(let y=6;y<13;y++)for(let x=4;x<12;x++)if((x+y)%7!==0)put(x,y,leafC);for(let y=8;y<12;y++)for(let x=6;x<10;x++)put(x,y,fruitC);put(8,5,stem);put(7,7,light);}
else if(shape==="root"){for(let y=2;y<10;y++){put(5,y,leafC);put(8,y,leafC);put(11,y,leafC);}for(let y=9;y<15;y++)for(let x=6;x<10;x++)if(Math.abs(x-8)<=Math.floor((15-y)/2)+1)put(x,y,fruitC);}
else if(shape==="pod"){for(let y=4;y<13;y++){put(5,y,stem);put(10,y,stem);put(7,y,leafC);put(8,y,leafC);if(y%3===0){put(6,y,fruitC);put(9,y,fruitC);}}put(4,6,leafC);put(11,10,leafC);}
else if(shape==="bulb"){for(let y=4;y<10;y++){put(7,y,stem);put(8,y,stem);}for(let y=9;y<15;y++)for(let x=5;x<11;x++)if((x+y)%5!==0)put(x,y,fruitC);put(6,8,leafC);put(9,7,leafC);}
else{for(let y=5;y<14;y++){for(let x=3;x<7;x++)if((x+y)%3!==0)put(x,y,leafC);for(let x=9;x<13;x++)if((x+y)%3!==1)put(x,y,leafC);}put(7,3,stem);put(8,4,stem);put(5,7,light);put(11,10,shade);}
if(state==="immature"){for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(y<8)base[y*16+x]=transparent;}
if(state==="harvested"){for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(y<11)base[y*16+x]=transparent;}
if(part==="top"){for(let y=12;y<16;y++)for(let x=0;x<16;x++)base[y*16+x]=transparent;}
if(part==="bottom"){for(let y=0;y<4;y++)for(let x=0;x<16;x++)base[y*16+x]=transparent;}
return png(base);}
const permutations=[];
for(const crop of cropTypes){
 for(const state of states){
  for(const part of partsFor(crop)){
   const key=part==="single"?`tfc_wild_${crop}_${state}`:`tfc_wild_${crop}_${state}_${part}`;
   const condition=`q.block_state('tfc:wild_crop_type') == '${crop}' && q.block_state('tfc:wild_crop_state') == '${state}' && q.block_state('tfc:wild_crop_part') == '${part}'`;
   atlas.texture_data[key]={textures:part==="single"?`textures/blocks/wild_crops/${crop}_${state}`:`textures/blocks/wild_crops/${crop}_${state}_${part}`};
   permutations.push({condition,components:{"minecraft:material_instances":{"*":{texture:key,render_method:"alpha_test_single_sided",ambient_occlusion:false,face_dimming:false}}}});
   const suffix=part==="single"?"":`_${part}`;
   const file=path.join(root,outputDir,`${crop}_${state}${suffix}.png`);
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(file,makePixels(crop,state,part));
  }
 }
}
block["minecraft:block"].permutations=permutations;
fs.writeFileSync(path.join(root,blockPath),JSON.stringify(block,null,2)+"\n");
fs.writeFileSync(path.join(root,atlasPath),JSON.stringify(atlas,null,2)+"\n");
console.log(`Generated ${permutations.length} wild-crop textures and permutations, including split upper/lower tall crops.`);
