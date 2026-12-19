/* MIT — original Lantern Station with custom menus and HUD. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./npc-demo.js'):root.NESNPCDemo,c?require('./gui-system.js'):root.NESGUI);if(c)module.exports=api;else root.NESGUIDemo=api;})(typeof globalThis==='object'?globalThis:this,function(D,G){
 function demo(){const d=D.demo();d.p.gui=G.fresh();d.p.gui.screens.title.title='LANTERN STATION';d.p.gui.screens.title.bg=1;d.p.gui.screens.title.accent=2;return d;}return {demo};
});
