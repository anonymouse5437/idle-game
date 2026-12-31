const $ = id => document.getElementById(id);
const defaults = () => ({
  gold: 0, totalGold: 0, level: 1, xp: 0, kills: 0, bossKills: 0, floor: 1,
  weapon: 0, armor: 0, speed: 0, paused: false, enemyHp: 20
});
let game = (() => { try { return {...defaults(), ...JSON.parse(localStorage.getItem('realmbound-save'))}; } catch { return defaults(); } })();
let enemy = {};
let lastTick = Date.now();

function enemyForFloor(floor) {
  const boss = floor % 5 === 0;
  const names = ['Cave Goblin','Mossfang Wolf','Crypt Skeleton','Cave Spider'];
  return {
    name: boss ? `Catacomb Guardian` : names[(floor - 1) % names.length],
    maxHp: Math.round((boss ? 85 : 20) * Math.pow(1.34, floor - 1)),
    hp: 0, reward: Math.round((boss ? 65 : 12) * Math.pow(1.25, floor - 1)),
    xp: boss ? 35 : 10, boss
  };
}
function attackPower(){ return 5 + game.weapon * 2 + Math.floor((game.level - 1) * 1.5); }
function maxHp(){ return 100 + game.armor * 20; }
function save(){ localStorage.setItem('realmbound-save', JSON.stringify(game)); }
function log(message){ $('combat-log').textContent = message; }
function spawnEnemy(){ enemy = enemyForFloor(game.floor); enemy.hp = enemy.maxHp; game.enemyHp = enemy.hp; render(); }
function defeatEnemy(){
  game.gold += enemy.reward; game.totalGold += enemy.reward; game.xp += enemy.xp; game.kills++;
  if(enemy.boss) game.bossKills++;
  log(`${enemy.name} defeated! +${enemy.reward} gold · +${enemy.xp} XP`);
  while(game.xp >= game.level * 30){ game.xp -= game.level * 30; game.level++; log(`LEVEL UP! You reached level ${game.level}.`); }
  game.floor++; spawnEnemy(); save();
}
function hit(){
  if(game.paused) return;
  enemy.hp = Math.max(0, enemy.hp - attackPower());
  game.enemyHp = enemy.hp;
  const art = $('enemy-art'); art.classList.remove('hit'); void art.offsetWidth; art.classList.add('hit');
  if(enemy.hp <= 0) defeatEnemy();
  else log(`You strike ${enemy.name} for ${attackPower()} damage.`);
  render(); save();
}
function cost(type){ return Math.round(({weapon:40,armor:50,speed:75}[type]) * Math.pow(1.65, game[type])); }
function buy(type){
  const price = cost(type); if(game.gold < price) return;
  game.gold -= price; game[type]++;
  const labels = {weapon:'Weapon sharpened!',armor:'Armor reinforced!',speed:'Training improved!'};
  log(labels[type]); render(); save();
}
function render(){
  $('gold').textContent = game.gold.toLocaleString();
  $('attack').textContent = attackPower();
  $('level').textContent = game.level;
  $('hero-level-card').textContent = game.level;
  $('xp').textContent = `${game.xp} / ${game.level * 30}`;
  $('xp-label').textContent = `${game.xp} / ${game.level * 30} XP`;
  const xpPct = game.xp / (game.level * 30) * 100;
  $('xp-bar').style.width = `${xpPct}%`; $('level-bar').style.width = `${xpPct}%`; $('level-percent').textContent = `${Math.floor(xpPct)}%`;
  $('floor').textContent = game.floor; $('enemy-name').textContent = enemy.name;
  $('enemy-type').textContent = enemy.boss ? 'BOSS' : 'BEAST';
  $('enemy-hp-text').textContent = `${Math.ceil(enemy.hp)} / ${enemy.maxHp}`;
  $('enemy-hp-bar').style.width = `${Math.max(0, enemy.hp / enemy.maxHp * 100)}%`;
  $('enemy-art').style.background = enemy.boss ? 'linear-gradient(135deg,#98705c,#442b32)' : '';
  $('kills').textContent = game.kills; $('boss-kills').textContent = game.bossKills;
  $('total-gold').textContent = `${game.totalGold.toLocaleString()} G`;
  $('highest-floor').textContent = Math.max(1, game.floor);
  $('weapon-level').textContent = `Upgrade level: ${game.weapon}`;
  $('armor-level').textContent = `Upgrade level: ${game.armor}`;
  $('speed-level').textContent = `Upgrade level: ${game.speed}`;
  $('weapon-name').textContent = game.weapon ? `Tempered Sword +${game.weapon}` : 'Rusty Sword';
  $('armor-name').textContent = game.armor ? `Reinforced Coat +${game.armor}` : "Traveler's Coat";
  for(const type of ['weapon','armor','speed']){
    const btn = $(`${type}-buy`); btn.textContent = `${cost(type)} G`; btn.disabled = game.gold < cost(type);
  }
  $('next-boss-title').textContent = game.floor % 5 === 0 ? 'BOSS ENCOUNTER!' : `Boss in ${5 - game.floor % 5} floor(s)`;
  $('pause-btn').textContent = game.paused ? '▶  RESUME' : 'Ⅱ  PAUSE';
}
$('fight-btn').addEventListener('click', hit);
$('pause-btn').addEventListener('click', () => { game.paused = !game.paused; render(); save(); log(game.paused ? 'Your hero takes a breather.' : 'Back to the adventure!'); });
$('weapon-buy').addEventListener('click', () => buy('weapon'));
$('armor-buy').addEventListener('click', () => buy('armor'));
$('speed-buy').addEventListener('click', () => buy('speed'));
$('reset-btn').addEventListener('click', () => {
  if(confirm('Reset all progress and start a new adventure?')){
    game = defaults(); spawnEnemy(); log('A new adventure begins.'); save();
  }
});
function tick(){
  if(!game.paused){
    const now = Date.now();
    if(now - lastTick >= Math.max(350, 1500 - game.speed * 150)){ hit(); lastTick = now; }
  }
}
spawnEnemy();
render();
setInterval(tick, 200);
