/* MIT — original cinematic demo with an animated courier beacon. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer);if(c)module.exports=api;else root.NESCutsceneDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E){
'use strict';
function demo(){
 const {p,bytes}=E.demo();p.name='Original Beacon Courier';p.levels[0].name='Dawn relay';
 const sprite=p.sprites.length;for(let k=0;k<3;k++)p.sprites.push({w:12,h:14,p:Array.from({length:168},(_,i)=>{const x=i%12,y=Math.floor(i/12);return y===1&&x===5?2:y>=3&&y<=10&&x>=2&&x<=9?(y===5&&x>=4&&x<=7?3:9):y===11&&Math.abs(x-5.5)<3?(k===1?2:8):y===12+k%2&&(x===4||x===7)?2:0;})});
 p.tracks.push({name:'Beacon signal',notes:[{hz:330,ms:130},{hz:440,ms:130},{hz:660,ms:230}]});
 const a=(at,x,y,visible=true)=>({at,type:'actor',x,y,sprite,frames:3,period:6,visible});
 p.cutscenes={version:1,clips:[{level:0,name:'Dawn transmission',duration:240,keys:[
 {at:0,type:'camera',x:0,y:0},a(0,16,92),{at:0,type:'caption',text:'RELAY ONLINE. A courier has arrived.'},{at:0,type:'sound',track:p.tracks.length-1},
 {at:60,type:'camera',x:96,y:0},{at:60,type:'caption',text:'Follow the beacon across the sky terraces.'},a(60,180,64),
 {at:120,type:'camera',x:208,y:0},a(120,365,116),{at:120,type:'caption',text:'Collect the tokens and activate the relay.'},{at:120,type:'sound',track:3},
 {at:180,type:'camera',x:0,y:0},a(180,48,128),{at:180,type:'caption',text:'Your turn. Good luck, courier!'},
 {at:210,type:'variable',slot:0,value:1},a(210,48,128,false),{at:235,type:'caption',text:''}
 ]},{level:1,name:'Relay approach',duration:120,keys:[{at:0,type:'camera',x:0,y:0},{at:0,type:'caption',text:'SECOND RELAY. The final signal is waiting.'},{at:0,type:'sound',track:3},{at:60,type:'camera',x:128,y:12},{at:119,type:'camera',x:0,y:0}]}]};
 S.validate(p);return {p,bytes};
}
return {demo};
});
