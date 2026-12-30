// Broadcast commentary booth: a bilingual line library plus a tiny
// director that picks a fresh line per event. English is the play-by-play
// voice, Chinese runs underneath as the subtitle track, exactly like a
// televised match with a translated caption feed. Lines rotate without
// immediate repeats so the booth never sounds like a stuck record.

const LINES = {
  matchStart: [
    ['Welcome to Aurora Sports — four ends, one sheet of glass, nowhere to hide.', '欢迎来到极光体育台——四局比赛，一片冰面，无处可藏。'],
    ['Good evening from the Aurora Sheet. Azure and Crimson, under the lights.', '极光冰场向您问好，蓝队与红队，灯光之下见真章。'],
    ['The house is painted, the crowd is hushed — let the curling begin.', '圆垒已画好，全场屏息——比赛开始。'],
  ],
  endStart: [
    ['A fresh end, a clean sheet. Who blinks first?', '新的一局，冰面如新，谁先眨眼？'],
    ['End {end} under way. The guards will tell the story early.', '第 {end} 局开始，前几壶的站位将决定走向。'],
    ['Back to the hack for end {end}. Every stone is a sentence in this argument.', '回到起滑器，第 {end} 局，每一壶都是一句论据。'],
  ],
  playerTurn: [
    ['Azure to throw. The skip studies the house like a chessboard.', '蓝队投壶，队长盯着圆垒，如同盯着棋盘。'],
    ['All eyes on the Azure skip now.', '全场目光聚焦蓝队队长。'],
    ['Azure steps into the hack. The arena goes quiet.', '蓝队踏上起滑器，场馆安静下来。'],
  ],
  aiTurn: [
    ['Crimson to throw — ice in the veins, this skip.', '红队投壶——这位队长，血管里流的是冰。'],
    ['The Crimson skip calls the shot. Confident, as ever.', '红队队长报出战术，一如既往地自信。'],
    ['Crimson in the hack. Expect precision, expect trouble.', '红队就位，预计精准，预计麻烦。'],
  ],
  deliver: [
    ['Away it goes — clean release, lovely line.', '出手了——释放干净，线路漂亮。'],
    ['Delivered! Now the sweepers earn their money.', '投出去了！接下来看扫冰手的本事。'],
    ['Off the hand and travelling. Weight looks honest.', '离手滑行，力度看起来很扎实。'],
  ],
  sweep: [
    ['Sweep! Sweep! They are dragging this one home!', '扫！扫！他们硬是把这一壶拖回家！'],
    ['Brushes down, ice shining — every centimetre counts!', '冰刷齐下，冰面发亮——每一厘米都要争！'],
    ['Listen to those brushes! The crowd is on its feet!', '听听这刷冰声！观众全站起来了！'],
  ],
  hit: [
    ['Contact! Granite on granite, and the house shakes!', '撞上了！花岗岩碰花岗岩，圆垒都在震！'],
    ['A crunching hit — that echoed around the arena!', '一记重撞——回声绕场三圈！'],
    ['Bang! Stones scatter like billiard balls!', '砰！冰壶四散，如同台球开球！'],
  ],
  takeout: [
    ['TAKEOUT! Removed with prejudice — what a shot!', '击打成功！干脆利落清除——好球！'],
    ['Sent packing! That rival stone is history!', '送走了！那颗对方的壶已成历史！'],
    ['Clinical. The house has been redecorated by force.', '外科手术般精准，圆垒被强行重新装修。'],
  ],
  drawGood: [
    ['And it nestles right by the button. Chef\u2019s kiss.', '稳稳停在圆心旁，堪称完美。'],
    ['Drawn to the pin! You cannot place it better by hand.', '直达圆心！用手摆都摆不了这么准。'],
    ['Sitting shot rock. The pressure flips to the other skip.', '占据最佳位置，压力来到对方队长身上。'],
  ],
  guard: [
    ['A guard goes up — a bodyguard for the house.', '保护壶就位——圆垒的保镖到了。'],
    ['Parked in front. That stone is going nowhere quietly.', '停在前方，这壶可不好惹。'],
  ],
  miss: [
    ['Oh, that one sails long. The back boards collect it.', '哎呀，滑过头了，后挡板收留了它。'],
    ['Short of the hog line — the ice giveth, the ice taketh away.', '没过前掷线——冰面给予，冰面收回。'],
    ['Wide of the mark. The skip will want that one back.', '偏离目标，队长肯定想重投这一壶。'],
  ],
  score: [
    ['{team} scores {points}! The crowd loves that!', '{team} 得 {points} 分！观众沸腾了！'],
    ['Points on the board for {team} — {points} of them!', '{team} 记分牌添分——整整 {points} 分！'],
    ['That end belongs to {team}, {points} points to the good.', '这一局属于 {team}，净得 {points} 分。'],
  ],
  blank: [
    ['A blank end. Honours even, hammer stays put.', '空局，双方无分，后手保留。'],
    ['Nobody scores. A tactical stalemate on the sheet.', '无人得分，冰面上的战术僵局。'],
  ],
  matchEnd: [
    ['That is the match! What a night of curling!', '比赛结束！多么精彩的一夜！'],
    ['Full time on the Aurora Sheet — the crowd rises as one!', '极光冰场终场哨响——全场起立！'],
  ],
  replay: [
    ['Let\u2019s see that again in the replay.', '让我们通过回放再看一次。'],
    ['One more look — the director insists.', '再看一遍——导播坚持要放。'],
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
    'AURORA SPORTS LIVE',
    `END ${Math.min(state.end, 4)} OF 4`,
    `${teams[0].name} ${state.scores[0]} — ${state.scores[1]} ${teams[1].name}`,
    `HAMMER: ${teams[state.hammer].name}`,
    'CLOSEST TO THE BUTTON SCORES',
    'SWEEP TO RUN FARTHER AND STRAIGHTER',
    `DIFFICULTY: ${state.difficultyName || 'CLUB'}`,
    '冰壶之夜 · 极光体育台直播中',
  ];
  if (state.endScores.length) {
    items.push('ENDS: ' + state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join(' · '));
  }
  return items.join('   ◆   ') + '   ◆   ';
}
