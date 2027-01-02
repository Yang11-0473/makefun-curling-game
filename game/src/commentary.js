// Commentary booth: a bilingual line library plus a tiny director that
// picks a fresh line per event. The lines are written the way a club
// commentator actually talks — sheet number, ice condition, weight —
// rather than slogans. English is the play-by-play, Chinese underneath.

const LINES = {
  matchStart: [
    ['Sheet 3, Tuesday league. Mill Road against North End, four ends.', '3 号冰道，周二联赛。Mill Road 对 North End，共四局。'],
    ['Ice was pebbled at six. It should run keen early, then settle.', '六点刚做完冰面颗粒，前期会滑得快，之后趋于稳定。'],
    ['Four ends, eight stones a side. Hammer decided by the toss.', '四局，每队八壶，后手由掷币决定。'],
  ],
  endStart: [
    ['End {end}. Sheet is clean, guards will matter by the fourth stone.', '第 {end} 局。冰面已清理，第四壶起保护壶就关键了。'],
    ['End {end} under way. Watch the out-turn on the left side — it held last end.', '第 {end} 局开始。留意左侧外旋线，上一局它一直很稳。'],
    ['Back for end {end}. Whoever scores gives up the hammer.', '第 {end} 局。得分的一方将交出后手。'],
  ],
  playerTurn: [
    ['Mill Road to throw. Skip is down at the far end, broom on the ice.', 'Mill Road 投壶。队长在远端，冰刷点在冰面上指示线路。'],
    ['Mill Road in the hack. They have been short on draw weight all night.', 'Mill Road 就位。他们今晚投进圆垒的力度一直偏小。'],
    ['Mill Road to throw. Plenty of room on the open side.', 'Mill Road 投壶。空当一侧空间很大。'],
  ],
  aiTurn: [
    ['North End to throw. Their skip rarely misses the broom by much.', 'North End 投壶。他们的队长很少偏离指示点太远。'],
    ['North End in the hack, calling the turn early.', 'North End 就位，很早就报出了旋转方向。'],
    ['North End to throw. Expect them to keep it in play, not chase.', 'North End 投壶。预计他们会稳扎稳打，不急于强攻。'],
  ],
  deliver: [
    ['Out of the hand, on the broom. Weight is the question now.', '出手在线路上，现在就看力度了。'],
    ['Clean release. Sweepers are watching it, not touching it yet.', '释放干净。扫冰手在观察，还没有下刷。'],
    ['Away it goes. A touch wide, but the curl should bring it back.', '投出去了。略偏外侧，但旋转应该能带回来。'],
  ],
  sweep: [
    ['Sweeping hard — they need another metre out of this.', '用力扫冰——他们需要再多滑一米。'],
    ['Brushes down. That is holding the line straighter than it looked.', '冰刷齐下，线路比预想的更直。'],
    ['They are working on it. Whether it is enough, we will see at the hog line.', '他们在努力扫。够不够，过前掷线就知道了。'],
  ],
  hit: [
    ['Contact, and both stones move. The house is rearranged.', '撞上了，两颗壶都动了，圆垒格局变了。'],
    ['Solid hit. You could hear that one from the warm room.', '撞得很实，休息室里都能听见。'],
    ['Granite on granite. Neither stone ends up where it started.', '壶碰壶，两颗都不在原来的位置了。'],
  ],
  takeout: [
    ['Takeout made, and the shooter stays. That is the shot they called.', '击打成功，投出的壶还留下了，正是他们报的战术。'],
    ['Removed. North End will have to rebuild that end from scratch.', '清除了。对方得从头重新布局这一局。'],
    ['Hit and stay. The count changes hands.', '击打并停留，得分方易主。'],
  ],
  drawGood: [
    ['Drawn to the four-foot. Shot rock, and buried enough to matter.', '投进四英尺圈。最佳位置，而且藏得够深。'],
    ['That stops right where the broom was. Hard to argue with it.', '正好停在指示点上，无可挑剔。'],
    ['Sitting one, close to the button. The reply has to be precise.', '暂居第一，离圆心很近。对方的回应必须精准。'],
  ],
  guard: [
    ['Guard is up, centre line covered. The draw behind it is the problem now.', '保护壶就位，中线被封住。难的是绕到它后面。'],
    ['That sits in front, a little tight to the house but usable.', '停在前方，离圆垒稍近，但能用。'],
  ],
  miss: [
    ['Heavy. That runs through the house and out the back.', '太重了，穿过圆垒滑出后线。'],
    ['Short of the hog line, so it comes off. No argument there.', '没过前掷线，按规则移除，没什么可争议的。'],
    ['Wide the whole way. The curl never arrived.', '全程偏外，旋转始终没起作用。'],
  ],
  score: [
    ['{team} takes {points}. Hammer changes ends.', '{team} 得 {points} 分，后手易主。'],
    ['Counted: {points} for {team}. The measure was not needed.', '计分确认：{team} 得 {points} 分，不需要量壶。'],
    ['{team} scores {points} in that end.', '{team} 这一局得 {points} 分。'],
  ],
  blank: [
    ['Blank end. Hammer stays where it is.', '空局，后手不变。'],
    ['No score. Both skips will take that and reset.', '无人得分，双方队长都会接受，重新布局。'],
  ],
  matchEnd: [
    ['That is the match. Handshakes at the hack, as usual.', '比赛结束，照例在起滑器处握手。'],
    ['Four ends done. The sheet goes back to the ice crew.', '四局打完，冰道交还给制冰人员。'],
  ],
  replay: [
    ['One more look at the contact.', '再看一次撞击瞬间。'],
    ['Replay, from the house camera.', '回放，圆垒机位。'],
  ],
};

export class CommentaryBooth {
  constructor() {
    this.lastIndex = new Map();
    this.current = null; // { tag, en, zh, age, ttl }
    this.voiceOn = false;
  }

  // Pick the next line for an event and put it on the subtitle track.
  // `vars` fills {placeholders}; `tag` is the lower-third strap label.
  say(event, tag, vars = {}, ttl = 4.2) {
    const pool = LINES[event];
    if (!pool || pool.length === 0) return null;
    let index = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && index === this.lastIndex.get(event)) {
      index = (index + 1) % pool.length;
    }
    this.lastIndex.set(event, index);
    const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) =>
      vars[key] !== undefined ? String(vars[key]) : `{${key}}`);
    this.current = {
      tag,
      en: fill(pool[index][0]),
      zh: fill(pool[index][1]),
      age: 0,
      ttl,
    };
    if (this.voiceOn) this.speak(this.current.en);
    return this.current;
  }

  update(dt) {
    if (!this.current) return;
    this.current.age += dt;
    if (this.current.age > this.current.ttl) this.current = null;
  }

  // Optional spoken play-by-play via the browser's built-in voices.
  // Off by default; only ever starts from a user toggle, so autoplay
  // policies are never tripped. Subtitles carry the show regardless.
  setVoice(on) {
    this.voiceOn = on;
    if (!on && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    return this.voiceOn;
  }

  speak(text) {
    if (typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1.04;
      utterance.pitch = 0.92;
      utterance.volume = 0.9;
      const voices = speechSynthesis.getVoices();
      const english = voices.find((v) => v.lang && v.lang.startsWith('en'));
      if (english) utterance.voice = english;
      speechSynthesis.speak(utterance);
    } catch {
      // No voice available: the subtitle track already said it.
    }
  }
}

// Rolling ticker copy, rebuilt from live match state each time it wraps.
export function tickerItems(state, teams) {
  const items = [
    'SHEET 3 · TUESDAY LEAGUE',
    `END ${Math.min(state.end, 4)} OF 4`,
    `${teams[0].name} ${state.scores[0]} — ${state.scores[1]} ${teams[1].name}`,
    `HAMMER: ${teams[state.hammer].name}`,
    'CLOSEST TO THE BUTTON COUNTS',
    'ICE PEBBLED 18:00 · RUNNING KEEN',
    `OPPOSITION: ${state.difficultyName || 'CLUB NIGHT'}`,
    '周二联赛 · 3 号冰道',
  ];
  if (state.endScores.length) {
    items.push('ENDS: ' + state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join(' · '));
  }
  return items.join('    ·    ') + '    ·    ';
}
