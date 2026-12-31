const $ = id => document.getElementById(id);
const INVENTORY_SIZE = 20;
const starterEquipment = () => ({
  weapon: {id:1,name:'Rusty Sword',type:'weapon',icon:'🗡️',rarity:'Common',attack:0,defense:0,crit:0,value:8},
  armor: {id:2,name:"Traveler's Coat",type:'armor',icon:'🧥',rarity:'Common',attack:0,defense:1,crit:0,value:8},
  charm: null
});
const defaults = () => ({
  gold:0,totalGold:0,level:1,xp:0,kills:0,bossKills:0,floor:1,
  weapon:0,armor:0,speed:0,paused:false,enemyHp:20,
  equipment:starterEquipment(),inventory:[],nextItemId:3
});
let game;
try {
  game = {...defaults(),...JSON.parse(localStorage.getItem('realmbound-save'))};
  game.equipment = game.equipment || starterEquipment();
  game.inventory = Array.isArray(game.inventory) ? game.inventory : [];
  game.nextItemId = game.nextItemId || 3;
} catch { game = defaults(); }
let enemy = {};
let selectedItemId = null;
let lastTick = Date.now();

function enemyForFloor(floor){
  const boss = floor % 5 === 0;
  const names = ['Cave Goblin','Mossfang Wolf','Crypt Skeleton','Cave Spider'];
  return {name:boss?'Catacomb Guardian':names[(floor-1)%names.length],maxHp:Math.round((boss?85:20)*Math.pow(1.34,floor-1)),hp:0,reward:Math.round((boss?65:12)*Math.pow(1.25,floor-1)),xp:boss?35:10,boss};
}
function gearAttack(){return Object.values(game.equipment).reduce((n,item)=>n+(item?.attack||0),0);}
function gearDefense(){return Object.values(game.equipment).reduce((n,item)=>n+(item?.defense||0),0);}
function gearCrit(){return Object.values(game.equipment).reduce((n,item)=>n+(item?.crit||0),0);}
function attackPower(){return 5+game.weapon*2+Math.floor((game.level-1)*1.5)+gearAttack();}
function defensePower(){return game.armor+gearDefense();}
function maxHp(){return 100+game.armor*20+defensePower()*5;}
function critChance(){return 5+gearCrit();}
function save(){localStorage.setItem('realmbound-save',JSON.stringify(game));}
function log(message){$('combat-log').textContent=message;}
function spawnEnemy(){enemy=enemyForFloor(game.floor);enemy.hp=enemy.maxHp;game.enemyHp=enemy.hp;render();}
function itemTemplate(type,rarity){
  const table={
    weapon:{Common:[['Worn Shortsword','🗡️',2,0,0,12],['Iron Dagger','🔪',3,0,0,16]],Uncommon:[['Guarded Blade','⚔️',5,0,1,35],["Hunter's Saber",'🗡️',6,0,0,38]],Rare:[['Moonsteel Edge','🌙',9,0,3,80],['Runic Greatblade','⚔️',11,0,0,90]],Epic:[['Wyrmfang','🐉',16,0,5,180]],Legendary:[['Dawnbringer','✨',24,0,8,400]]},
    armor:{Common:[['Padded Vest','🥋',0,2,0,12],['Old Chainmail','⛓️',0,3,0,16]],Uncommon:[['Iron Guard','🛡️',0,5,0,35],['Ranger Tunic','🥼',1,4,1,38]],Rare:[['Runed Plate','🛡️',1,8,2,80],['Frostbound Mail','❄️',0,10,0,90]],Epic:[['Dragon Scale','🐲',2,15,3,180]],Legendary:[['Aegis of Kings','👑',4,22,5,400]]},
    charm:{Common:[['Copper Token','🪙',1,0,1,12]],Uncommon:[['Lucky Feather','🪶',1,1,2,35]],Rare:[['Sage Pendant','🔮',3,1,4,80]],Epic:[['Starheart','💠',5,3,6,180]],Legendary:[['Sun Relic','☀️',8,5,10,400]]}
  };
  const choices=table[type][rarity];
  const data=choices[Math.floor(Math.random()*choices.length)];
  return {id:game.nextItemId++,name:data[0],icon:data[1],type,rarity,attack:data[2],defense:data[3],crit:data[4],value:data[5]};
}
function rollRarity(boss){
  const r=Math.random();
  if(boss) return r<.12?'Legendary':r<.42?'Epic':'Rare';
  return r<.04?'Epic':r<.18?'Rare':r<.48?'Uncommon':'Common';
}
function dropLoot(){
  if(!enemy.boss && Math.random()>.35) return null;
  const rarity=rollRarity(enemy.boss);
  const type=['weapon','armor','charm'][Math.floor(Math.random()*3)];
  const item=itemTemplate(type,rarity);
  if(game.inventory.length<INVENTORY_SIZE){game.inventory.push(item);return item;}
  game.gold+=item.value;game.totalGold+=item.value;
  return {...item,autoSold:true};
}
function defeatEnemy(){
  game.gold+=enemy.reward;game.totalGold+=enemy.reward;game.xp+=enemy.xp;game.kills++;
  if(enemy.boss)game.bossKills++;
  const loot=dropLoot();
  let message=`${enemy.name} defeated! +${enemy.reward} gold · +${enemy.xp} XP`;
  if(loot) message += loot.autoSold?` · Inventory full: ${loot.name} sold.`:` · Loot: ${loot.name}!`;
  while(game.xp>=game.level*30){game.xp-=game.level*30;game.level++;message+=` LEVEL UP: ${game.level}!`;}
  game.floor++;spawnEnemy();log(message);save();
}
function hit(){
  if(game.paused)return;
  let damage=attackPower();
  const critical=Math.random()*100<critChance();
  if(critical)damage=Math.round(damage*1.8);
  enemy.hp=Math.max(0,enemy.hp-damage);game.enemyHp=enemy.hp;
  const art=$('enemy-art');art.classList.remove('hit');void art.offsetWidth;art.classList.add('hit');
  if(enemy.hp<=0)defeatEnemy();else log(`${critical?'CRITICAL! ':''}You strike ${enemy.name} for ${damage} damage.`);
  render();save();
}
function cost(type){return Math.round(({weapon:40,armor:50,speed:75}[type])*Math.pow(1.65,game[type]));}
function buy(type){const price=cost(type);if(game.gold<price)return;game.gold-=price;game[type]++;log(({weapon:'Weapon sharpened!',armor:'Armor reinforced!',speed:'Training improved!'})[type]);render();save();}
function selectedItem(){return game.inventory.find(item=>item.id===selectedItemId)||null;}
function selectItem(id){selectedItemId=id;renderInventory();}
function equipSelected(){
  const item=selectedItem();if(!item)return;
  const old=game.equipment[item.type];
  game.inventory=game.inventory.filter(x=>x.id!==item.id);
  if(old)game.inventory.push(old);
  game.equipment[item.type]=item;selectedItemId=null;
  log(`${item.name} equipped.`);render();save();
}
function sellSelected(){
  const item=selectedItem();if(!item)return;
  game.inventory=game.inventory.filter(x=>x.id!==item.id);
  game.gold+=item.value;game.totalGold+=item.value;selectedItemId=null;
  log(`${item.name} sold for ${item.value} gold.`);render();save();
}
function renderInventory(){
  const grid=$('inventory-grid');grid.innerHTML='';
  $('inventory-count').textContent=`${game.inventory.length} / ${INVENTORY_SIZE}`;
  for(let i=0;i<INVENTORY_SIZE;i++){
    const item=game.inventory[i];const slot=document.createElement('button');
    slot.className='inventory-slot'+(!item?' empty':'')+(item&&item.id===selectedItemId?' selected':'');
    slot.type='button';
    if(item){slot.dataset.rarity=item.rarity;slot.title=`${item.name} · ${item.rarity}`;slot.innerHTML=`${item.icon}<span class="rarity-dot"></span>`;slot.addEventListener('click',()=>selectItem(item.id));}
    else{slot.disabled=true;slot.textContent='·';}
    grid.appendChild(slot);
  }
  const item=selectedItem();
  if(item){
    const statParts=[];if(item.attack)statParts.push(`+${item.attack} ATK`);if(item.defense)statParts.push(`+${item.defense} DEF`);if(item.crit)statParts.push(`+${item.crit}% CRIT`);
    $('item-details').innerHTML=`<div class="empty-item-icon">${item.icon}</div><div><strong>${item.name}</strong><small class="item-rarity" style="color:${rarityColor(item.rarity)}">${item.rarity.toUpperCase()} · ${item.type.toUpperCase()}</small><small>${statParts.join(' · ')||'No bonus stats'} · Sell value: ${item.value} G</small></div>`;
    $('equip-btn').disabled=false;$('equip-btn').textContent=game.equipment[item.type]?.id===item.id?'EQUIPPED':'EQUIP ITEM';$('equip-btn').disabled=game.equipment[item.type]?.id===item.id;
    $('sell-btn').disabled=false;
  }else{
    $('item-details').innerHTML='<div class="empty-item-icon">◇</div><div><strong>No item selected</strong><small>Choose an item from your inventory.</small></div>';
    $('equip-btn').disabled=true;$('equip-btn').textContent='EQUIP ITEM';$('sell-btn').disabled=true;
  }
}
function rarityColor(r){return ({Common:'#a8b0bb',Uncommon:'#78bd8a',Rare:'#76a9e8',Epic:'#bd8be8',Legendary:'#e8bd62'})[r]||'#a8b0bb';}
function render(){
  $('gold').textContent=game.gold.toLocaleString();$('attack').textContent=attackPower();$('level').textContent=game.level;$('hero-level-card').textContent=game.level;
  $('xp').textContent=`${game.xp} / ${game.level*30}`;$('xp-label').textContent=`${game.xp} / ${game.level*30} XP`;
  const xpPct=game.xp/(game.level*30)*100;$('xp-bar').style.width=`${xpPct}%`;$('level-bar').style.width=`${xpPct}%`;$('level-percent').textContent=`${Math.floor(xpPct)}%`;
  $('floor').textContent=game.floor;$('enemy-name').textContent=enemy.name;$('enemy-type').textContent=enemy.boss?'BOSS':'BEAST';
  $('enemy-hp-text').textContent=`${Math.ceil(enemy.hp)} / ${enemy.maxHp}`;$('enemy-hp-bar').style.width=`${Math.max(0,enemy.hp/enemy.maxHp*100)}%`;
  $('enemy-art').style.background=enemy.boss?'linear-gradient(135deg,#98705c,#442b32)':'';
  $('kills').textContent=game.kills;$('boss-kills').textContent=game.bossKills;$('total-gold').textContent=`${game.totalGold.toLocaleString()} G`;$('highest-floor').textContent=Math.max(1,game.floor);
  $('weapon-level').textContent=`Upgrade level: ${game.weapon}`;$('armor-level').textContent=`Upgrade level: ${game.armor}`;$('speed-level').textContent=`Upgrade level: ${game.speed}`;
  $('weapon-name').textContent=game.weapon?`Tempered Sword +${game.weapon}`:'Rusty Sword';$('armor-name').textContent=game.armor?`Reinforced Coat +${game.armor}`:"Traveler's Coat";
  for(const type of ['weapon','armor','speed']){$(`${type}-buy`).textContent=`${cost(type)} G`;$(`${type}-buy`).disabled=game.gold<cost(type);}
  $('next-boss-title').textContent=game.floor%5===0?'BOSS ENCOUNTER!':`Boss in ${5-game.floor%5} floor(s)`;
  $('pause-btn').textContent=game.paused?'▶  RESUME':'Ⅱ  PAUSE';
  $('character-hp').textContent=maxHp();$('character-attack').textContent=attackPower();$('character-defense').textContent=defensePower();$('character-crit').textContent=`${critChance()}%`;
  for(const type of ['weapon','armor','charm']){const item=game.equipment[type];$(`equipped-${type}-icon`).textContent=item?.icon||'◇';$(`equipped-${type}`).textContent=item?.name||'Empty Slot';}
  $('attack-speed-label').textContent=`1 hit / ${(Math.max(350,1500-game.speed*150)/1000).toFixed(2)} sec`;
  renderInventory();
}
$('fight-btn').addEventListener('click',hit);
$('pause-btn').addEventListener('click',()=>{game.paused=!game.paused;render();save();log(game.paused?'Your hero takes a breather.':'Back to the adventure!');});
$('weapon-buy').addEventListener('click',()=>buy('weapon'));$('armor-buy').addEventListener('click',()=>buy('armor'));$('speed-buy').addEventListener('click',()=>buy('speed'));
$('equip-btn').addEventListener('click',equipSelected);$('sell-btn').addEventListener('click',sellSelected);
$('reset-btn').addEventListener('click',()=>{if(confirm('Reset all progress and start a new adventure?')){game=defaults();selectedItemId=null;spawnEnemy();log('A new adventure begins.');save();}});
function tick(){if(!game.paused){const now=Date.now();if(now-lastTick>=Math.max(350,1500-game.speed*150)){hit();lastTick=now;}}}
spawnEnemy();render();setInterval(tick,200);
