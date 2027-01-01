import { world, system, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

/*
 * Pixel Party — classic mode
 * Set arena: hold a compass and use it on the centre of the intended floor.
 * Start game: use a clock.
 * The add-on builds the floor; no pre-built tiles are needed.
 */
const SIZE = 31;
const HALF = Math.floor(SIZE / 2);
const COLOURS = [
  "pixel_party:red", "pixel_party:orange", "pixel_party:yellow", "pixel_party:lime",
  "pixel_party:green", "pixel_party:cyan", "pixel_party:light_blue", "pixel_party:blue",
  "pixel_party:purple", "pixel_party:magenta", "pixel_party:pink", "pixel_party:white",
  "pixel_party:light_gray", "pixel_party:gray", "pixel_party:brown", "pixel_party:black"
];
const PROP = "pixel_party_arena";
let arena = undefined;
let phase = "idle";
let round = 0;
let safe = [];
let timer = 0;
let alive = new Set();
let lastStart = 0;

function tell(p, msg) { try { p.sendMessage("§d[Pixel Party] §r" + msg); } catch {} }
function title(msg, sub = "") {
  for (const p of world.getPlayers()) {
    try { p.onScreenDisplay.setTitle(msg, { subtitle: sub, fadeInDuration: 2, stayDuration: 35, fadeOutDuration: 5 }); } catch {}
  }
}
function loadArena() {
  try {
    const raw = world.getDynamicProperty(PROP);
    if (typeof raw === "string") arena = JSON.parse(raw);
  } catch {}
}
function saveArena(a) {
  arena = a;
  world.setDynamicProperty(PROP, JSON.stringify(a));
}
function blockAt(x,y,z) {
  try { return world.getDimension("overworld").getBlock({x,y,z}); } catch { return undefined; }
}
function setBlock(x,y,z,type) {
  const b = blockAt(x,y,z);
  if (b) { try { b.setType(type); } catch {} }
}
function buildArena() {
  if (!arena) return;
  const d = world.getDimension("overworld");
  const y = arena.y, cx = arena.x, cz = arena.z;
  // Clear a bounded 31x31x12 shaft below the dance floor.
  for (let x=-HALF; x<=HALF; x++) for (let z=-HALF; z<=HALF; z++) {
    for (let dy=1; dy<=12; dy++) setBlock(cx+x,y-dy,cz+z,"minecraft:air");
    setBlock(cx+x,y,cz+z,COLOURS[Math.floor(Math.random()*COLOURS.length)]);
  }
  // A dark one-block perimeter makes the play area readable.
  for (let i=-HALF-1;i<=HALF+1;i++) {
    setBlock(cx+i,y,cz-HALF-1,"minecraft:polished_blackstone_bricks");
    setBlock(cx+i,y,cz+HALF+1,"minecraft:polished_blackstone_bricks");
    setBlock(cx-HALF-1,y,cz+i,"minecraft:polished_blackstone_bricks");
    setBlock(cx+HALF+1,y,cz+i,"minecraft:polished_blackstone_bricks");
  }
  title("§dPIXEL PARTY", "Arena saved and floor generated!");
}
function colourName(id) { return id.split(":")[1].replace("_concrete","").replaceAll("_"," "); }
function announceRound() {
  const chosen = COLOURS[Math.floor(Math.random()*COLOURS.length)];
  safe = [chosen];
  if (round % 5 === 0) {
    let second = COLOURS[Math.floor(Math.random()*COLOURS.length)];
    while(second===chosen) second=COLOURS[Math.floor(Math.random()*COLOURS.length)];
    safe.push(second);
  }
  title("§eFIND: §f" + safe.map(colourName).join(" + ").toUpperCase(), "Round " + round);
}
function startGame() {
  if (!arena) { for(const p of world.getPlayers()) tell(p,"Set the arena first: use a compass on the centre of your floor."); return; }
  if (phase !== "idle") return;
  const players = world.getPlayers();
  if (players.length < 1) { return; }
  buildArena();
  alive = new Set(players.map(p=>p.id));
  round = 0; phase = "countdown"; timer = 5;
  title("§dPIXEL PARTY", "Starting in 5...");
}
function endGame(winner) {
  phase = "idle";
  title(winner ? "§6" + winner.name + " WINS!" : "§cROUND OVER", "Pixel Party");
  system.runTimeout(()=>{ if(arena) buildArena(); },100);
}
function nextRound() {
  round++;
  announceRound();
  phase = "safe";
  timer = Math.max(35, 140 - round*7);
}
function tick() {
  if (!arena || phase === "idle") return;
  if (phase === "countdown") {
    timer--;
    if(timer%20===0) title("§dPIXEL PARTY", "Starting in " + Math.ceil(timer/20) + "...");
    if(timer<=0) nextRound();
    return;
  }
  timer--;
  if (timer<=0 && phase==="safe") {
    phase="drop"; timer=30;
    // Remove every unsafe tile. Safe tiles remain for players standing on them.
    for(let x=-HALF;x<=HALF;x++) for(let z=-HALF;z<=HALF;z++) {
      const b=blockAt(arena.x+x,arena.y,arena.z+z);
      if(b && !safe.includes(b.typeId)) { try{b.setType("minecraft:air");}catch{} }
    }
    title("§cHOLD ON!", "Unsafe tiles have disappeared!");
  } else if(timer<=0 && phase==="drop") {
    // Check players against the surviving safe-colour tiles before rebuilding.
    const players=world.getPlayers();
    for(const p of players) {
      if(!alive.has(p.id)) continue;
      const loc=p.location;
      const bx=Math.floor(loc.x), bz=Math.floor(loc.z);
      const under=blockAt(bx,arena.y,bz);
      const onSafeTile=under && safe.includes(under.typeId);
      if(loc.y < arena.y-2 || !onSafeTile) {
        alive.delete(p.id); tell(p,"§cYou are out!");
        try{p.setGameMode("spectator");}catch{}
      }
    }
    const remaining=players.filter(p=>alive.has(p.id));
    if(remaining.length<=1) { endGame(remaining[0]); return; }
    buildArena();
    nextRound();
  }
  // Catch players who fall between checks.
  for(const p of world.getPlayers()) if(alive.has(p.id) && p.location.y<arena.y-4) {
    alive.delete(p.id); tell(p,"§cYou are out!"); try{p.setGameMode("spectator");}catch{}
  }
}
world.afterEvents.itemUseOn.subscribe(ev=>{
  const p=ev.source;
  if(ev.itemStack.typeId!=="minecraft:compass" && ev.itemStack.typeId!=="pixel_party:set_arena") return;
  const b=ev.block;
  const a={x:Math.floor(b.location.x),y:Math.floor(b.location.y)+1,z:Math.floor(b.location.z)};
  saveArena(a); buildArena();
  tell(p,"Arena saved at " + a.x + ", " + a.y + ", " + a.z + ". Use a clock to start.");
});
function setArenaAtPlayer(player) {
  const loc=player.location;
  const a={x:Math.floor(loc.x),y:Math.floor(loc.y)-1,z:Math.floor(loc.z)};
  saveArena(a);
  buildArena();
  tell(player,"Arena saved beneath you. The 31x31 floor has been generated.");
}
function showMainMenu(player) {
  const form=new ActionFormData()
    .title("§dPIXEL PARTY")
    .body("§fClassic mode\n\nSet up your arena, start a match, or read the rules.")
    .button("§aSet Arena Here\n§7Build the floor around you")
    .button("§dStart Match\n§7Begin a round")
    .button("§bHow to Play\n§7Read the rules")
    .button("§8Close");
  form.show(player).then(response=>{
    if(response.canceled) return;
    system.run(()=>{
      if(response.selection===0) setArenaAtPlayer(player);
      else if(response.selection===1) startGame();
      else if(response.selection===2) {
        new ActionFormData().title("§dHOW TO PLAY")
          .body("§f1. Stand where you want the centre of the arena and choose Set Arena Here.\n\n2. The add-on builds a 31x31 coloured floor.\n\n3. Find the announced colour before the other tiles vanish.\n\n4. Stay on a surviving tile to remain in the round.\n\n5. Last player standing wins.")
          .button("Back").show(player).then(()=>showMainMenu(player)).catch(()=>{});
      }
    });
  }).catch(()=>tell(player,"The Pixel Party menu could not open. Try again in a moment."));
}
world.afterEvents.itemUse.subscribe(ev=>{
  if(ev.itemStack.typeId==="minecraft:clock" || ev.itemStack.typeId==="pixel_party:start_game") showMainMenu(ev.source);
});
function giveControls(player) {
  try {
    const inv = player.getComponent("minecraft:inventory")?.container;
    if (!inv) return;
    const has = id => {
      for (let i=0;i<inv.size;i++) {
        const item=inv.getItem(i);
        if(item && item.typeId===id) return true;
      }
      return false;
    };
    if(!has("pixel_party:set_arena")) inv.addItem(new ItemStack("pixel_party:set_arena",1));
    if(!has("pixel_party:start_game")) inv.addItem(new ItemStack("pixel_party:start_game",1));
  } catch(e) {
    tell(player,"Control items unavailable. Use /give @s pixel_party:set_arena and /give @s pixel_party:start_game.");
  }
}
world.afterEvents.playerSpawn.subscribe(ev=>{
  loadArena();
  system.runTimeout(()=>giveControls(ev.player),20);
  if(ev.initialSpawn) {
    tell(ev.player,"Welcome to Pixel Party! Use Set Arena on the centre block of your empty arena floor, then use Start Game.");
    if(arena) tell(ev.player,"Saved arena found. Use Start Game when ready.");
  }
});
system.runInterval(tick,1);
