// Commentary booth: a broadcast line library in seven languages plus
// a tiny director that picks a fresh line per event. Lines are written
// the way a club commentator talks — weight, line, hog line, hammer —
// with triggers for light/heavy deliveries, hog-line danger, freezes,
// hit-and-rolls, steals, forces and last-stone pressure. English is
// the fullest library; every language covers every event.

const LINES = {
  matchStart: { en: ["Sheet 3, Tuesday league. Mill Road against North End, four ends.", "Ice was pebbled at six. It should run keen early, then settle.", "Four ends, eight stones a side. Hammer decided by the toss.", "A good crowd in the warm room tonight, and the sheet looks honest."], zh: ["3 号冰道，周二联赛。Mill Road 对 North End，共四局。", "六点刚做完冰面颗粒，前期会滑得快，之后趋于稳定。", "四局，每队八壶，后手由掷币决定。"], ja: ["シート3、火曜リーグ。Mill Road対North End、4エンド。", "6時にペブル済み。序盤は速く、やがて落ち着きます。"], ko: ["시트 3, 화요일 리그. Mill Road 대 North End, 4엔드.", "6시에 페블을 마쳐 초반엔 빠르고 이후 안정됩니다."], de: ["Bahn 3, Dienstagsliga. Mill Road gegen North End, vier Ends.", "Um sechs wurde gepäbbelt — früh schnell, dann ruhiger."], fr: ["Piste 3, ligue du mardi. Mill Road contre North End, quatre manches.", "Glace préparée à six heures : rapide au début, puis stable."], es: ["Pista 3, liga del martes. Mill Road contra North End, cuatro ends.", "Hielo preparado a las seis: rápido al inicio, luego estable."] },
  endStart: { en: ["End {end}. Sheet is clean, guards will matter by the fourth stone.", "End {end} under way. Watch the out-turn on the left side — it held last end.", "Back for end {end}. Whoever scores gives up the hammer."], zh: ["第 {end} 局。冰面已清理，第四壶起保护壶就关键了。", "第 {end} 局开始。留意左侧外旋线，上一局它一直很稳。", "第 {end} 局。得分的一方将交出后手。"], ja: ["エンド{end}。シートはクリーン、4投目からガードが効きます。", "エンド{end}開始。左のアウトターンに注目。"], ko: ["엔드 {end}. 시트가 깨끗하고 네 번째 스톤부터 가드가 중요합니다.", "엔드 {end} 시작. 왼쪽 아웃턴을 지켜보세요."], de: ["End {end}. Bahn ist sauber, ab dem vierten Stein zählen Guards.", "End {end} läuft. Achtung auf den Out-Turn links."], fr: ["Manche {end}. Piste propre, les gardes compteront dès la quatrième pierre.", "Manche {end}. Attention à la rotation externe à gauche."], es: ["End {end}. Pista limpia; las guardias importarán desde la cuarta piedra.", "End {end}. Ojo con el giro externo por la izquierda."] },
  playerTurn: { en: ["Mill Road to throw. Skip is down at the far end, broom on the ice.", "Mill Road in the hack. They have been short on draw weight all night.", "Mill Road to throw. Plenty of room on the open side."], zh: ["Mill Road 投壶。队长在远端，冰刷点在冰面上指示线路。", "Mill Road 就位。他们今晚投进圆垒的力度一直偏小。", "Mill Road 投壶。空当一侧空间很大。"], ja: ["Mill Roadの投球。スキップは遠端でブラシを置いています。", "Mill Road、ハックへ。ドローのウェイトが今夜は軽めです。"], ko: ["Mill Road 투구. 스킵이 먼 쪽에서 브룸으로 라인을 잡습니다.", "Mill Road가 핵에 섰습니다. 오늘 드로 웨이트가 짧습니다."], de: ["Mill Road wirft. Der Skip steht hinten, Besen auf dem Eis.", "Mill Road im Hack. Ihr Draw-Gewicht war heute oft kurz."], fr: ["Mill Road lance. Le skip est au fond, balai sur la glace.", "Mill Road au hack. Leur poids de placement est court ce soir."], es: ["Lanza Mill Road. El skip marca la línea con la escoba.", "Mill Road en el hack. Su peso de draw viene corto hoy."] },
  aiTurn: { en: ["North End to throw. Their skip rarely misses the broom by much.", "North End in the hack, calling the turn early.", "North End to throw. Expect them to keep it in play, not chase."], zh: ["North End 投壶。他们的队长很少偏离指示点太远。", "North End 就位，很早就报出了旋转方向。", "North End 投壶。预计他们会稳扎稳打，不急于强攻。"], ja: ["North Endの投球。スキップはブラシを大きく外しません。", "North End、ハックへ。ターンのコールが早い。"], ko: ["North End 투구. 스킵이 브룸을 크게 벗어나지 않습니다.", "North End가 핵에 서서 회전을 일찍 콜합니다."], de: ["North End wirft. Ihr Skip verfehlt den Besen selten weit.", "North End im Hack, Turn früh gerufen."], fr: ["North End lance. Leur skip rate rarement le balai de loin.", "North End au hack, rotation annoncée tôt."], es: ["Lanza North End. Su skip rara vez se aleja de la escoba.", "North End en el hack, canta el giro temprano."] },
  deliver: { en: ["Out of the hand, on the broom. Weight is the question now.", "Clean release. Sweepers are watching it, not touching it yet.", "Away it goes. A touch wide, but the curl should bring it back.", "Released on line. The sweepers will judge it at the hog line."], zh: ["出手在线路上，现在就看力度了。", "释放干净。扫冰手在观察，还没有下刷。", "投出去了。略偏外侧，但旋转应该能带回来。"], ja: ["手から離れてライン上。あとはウェイトです。", "きれいなリリース。スイーパーはまだ触れていません。"], ko: ["손을 떠나 라인 위입니다. 이제 웨이트가 관건입니다.", "깔끔한 릴리스. 스위퍼는 아직 지켜만 봅니다."], de: ["Aus der Hand, auf der Linie. Jetzt zählt das Gewicht.", "Saubere Abgabe. Die Wischer schauen noch nur zu."], fr: ["Lâchée sur la ligne. Tout se joue au poids maintenant.", "Lâcher propre. Les balayeurs observent sans toucher."], es: ["Sale de la mano en línea. Ahora manda el peso.", "Suelta limpia. Los barrenderos aún solo miran."] },
  deliverLight: { en: ["That looks light out of the hand — sweepers will have work to do.", "A touch underthrown. They will need the brushes all the way.", "Light. The call from the far end is already \"hurry\"."], zh: ["出手就偏轻——扫冰手有的忙了。", "力度稍小，得一路扫到底。", "偏轻。远端已经在喊「快扫」了。"], ja: ["手から軽い。スイーパーの仕事が増えます。", "少し弱い。最後までブラシが必要です。"], ko: ["손에서부터 가볍습니다. 스위퍼가 바빠지겠네요.", "조금 약합니다. 끝까지 쓸어야 합니다."], de: ["Das sieht leicht aus — Arbeit für die Wischer.", "Etwas unterworfen. Bürsten bis zum Schluss."], fr: ["Ça semble léger — du travail pour les balayeurs.", "Un peu faible. Il faudra balayer jusqu’au bout."], es: ["Parece floja: trabajo para los barrenderos.", "Un poco corta. Habrá que barrer hasta el final."] },
  deliverHeavy: { en: ["Heavy out of the hand. Sweepers off it, let it curl.", "That has plenty on it — maybe too much.", "Firm weight. This one is going through the house unless it catches something."], zh: ["出手偏重。扫冰手停手，让它自然弯。", "力度很足——也许太足了。", "力度很猛。不碰到东西的话会穿过圆垒。"], ja: ["手から重い。スイープを止めて曲げさせます。", "勢い十分——むしろ強すぎるかも。"], ko: ["손에서부터 무겁습니다. 스위핑을 멈추고 휘게 두세요.", "힘이 충분합니다 — 어쩌면 너무 셉니다."], de: ["Schwer aus der Hand. Wischer weg, curlen lassen.", "Da ist viel drauf — vielleicht zu viel."], fr: ["Lourde au départ. Balayeurs à l’écart, laissez courber.", "Beaucoup de poids — peut-être trop."], es: ["Pesada al salir. Barrenderos fuera, que curve.", "Lleva mucho peso, quizá demasiado."] },
  sweep: { en: ["Sweeping hard — they need another metre out of this.", "Brushes down. That is holding the line straighter than it looked.", "They are working on it. Whether it is enough, we will see at the hog line.", "\"Hurry, hurry hard\" — the whole rink can hear that call."], zh: ["用力扫冰——他们需要再多滑一米。", "冰刷齐下，线路比预想的更直。", "他们在努力扫。够不够，过前掷线就知道了。"], ja: ["強くスイープ——あと1メートル必要です。", "ブラシが下りて、ラインがまっすぐ保たれています。"], ko: ["세게 스위핑합니다 — 1미터가 더 필요합니다.", "브러시가 내려가 라인이 곧게 유지됩니다."], de: ["Hartes Wischen — sie brauchen noch einen Meter.", "Bürsten unten. Die Linie bleibt gerader als gedacht."], fr: ["Balayage intense — il faut encore un mètre.", "Balais au sol. La ligne tient plus droite que prévu."], es: ["Barrido fuerte: necesitan un metro más.", "Escobas abajo. La línea se mantiene recta."] },
  hogLine: { en: ["It needs to get there — sweepers working to drag it over the hog line.", "Close to the hog line now. This is where sweeping earns its keep."], zh: ["得过线才行——扫冰手在努力把它拖过前掷线。", "接近前掷线了，扫冰的价值就在这里。"], ja: ["届かないと困ります。ホッグラインを越えるようスイープ中。", "ホッグライン間近。スイープの真価が出ます。"], ko: ["넘어가야 합니다. 호그 라인을 넘기려 스위핑 중입니다.", "호그 라인에 가깝습니다. 스위핑이 빛나는 순간입니다."], de: ["Es muss rüber — die Wischer ziehen es über die Hog Line.", "Knapp an der Hog Line. Hier zahlt sich Wischen aus."], fr: ["Il faut passer — les balayeurs la tirent au-delà de la ligne.", "Près de la ligne rouge. C’est là que balayer compte."], es: ["Tiene que llegar: barren para pasar la línea roja.", "Cerca de la línea roja. Ahí el barrido se gana el sueldo."] },
  hit: { en: ["Contact, and both stones move. The house is rearranged.", "Solid hit. You could hear that one from the warm room.", "Granite on granite. Neither stone ends up where it started."], zh: ["撞上了，两颗壶都动了，圆垒格局变了。", "撞得很实，休息室里都能听见。", "壶碰壶，两颗都不在原来的位置了。"], ja: ["接触、両方動きました。ハウスが組み替わります。", "しっかりしたヒット。暖房室まで聞こえました。"], ko: ["접촉, 두 스톤 모두 움직입니다. 하우스가 재배열됩니다.", "단단한 히트. 휴게실까지 들렸습니다."], de: ["Kontakt, beide Steine bewegen sich. Das Haus wird neu sortiert.", "Satter Treffer. Den hörte man bis in den Aufenthaltsraum."], fr: ["Contact, les deux pierres bougent. La maison est réorganisée.", "Impact solide, entendu jusqu’au vestiaire."], es: ["Contacto, se mueven ambas. La casa se reordena.", "Golpe sólido, se oyó hasta en la sala."] },
  takeout: { en: ["Takeout made, and the shooter stays. That is the shot they called.", "Removed. The other end will have to rebuild from scratch.", "Hit and stay. The count changes hands."], zh: ["击打成功，投出的壶还留下了，正是他们报的战术。", "清除了。对方得从头重新布局这一局。", "击打并停留，得分方易主。"], ja: ["テイクアウト成功、投げた石も残りました。コール通りです。", "除去完了。相手は組み立て直しです。"], ko: ["테이크아웃 성공, 던진 스톤도 남았습니다. 콜한 대로입니다.", "제거됐습니다. 상대는 처음부터 다시 짜야 합니다."], de: ["Takeout geschafft, der Schütze bleibt. Genau der gerufene Schuss.", "Entfernt. Die andere Seite muss neu aufbauen."], fr: ["Sortie réussie, la pierre lancée reste. Exactement le coup annoncé.", "Retirée. Il faudra tout reconstruire."], es: ["Takeout logrado y la lanzada se queda. Tal como se cantó.", "Eliminada. Habrá que reconstruir el end."] },
  hitRoll: { en: ["Hit and roll — shooter tucks in behind the guard. Lovely weight.", "Contact, and it rolls to cover. That is a skip’s shot."], zh: ["击打后滚动——投出的壶躲到保护壶后面，力度漂亮。", "撞上后滚到掩护位，这是队长级的投壶。"], ja: ["ヒット＆ロール。ガードの後ろに隠れました。見事なウェイト。", "接触してカバーへロール。スキップのショットです。"], ko: ["히트 앤 롤 — 가드 뒤로 숨었습니다. 멋진 웨이트입니다.", "접촉 후 커버로 굴렀습니다. 스킵의 샷입니다."], de: ["Hit and Roll — der Stein versteckt sich hinter dem Guard.", "Kontakt, und er rollt in Deckung. Ein Skip-Schuss."], fr: ["Touche et roule — elle se cache derrière la garde.", "Contact, puis elle roule à couvert. Coup de skip."], es: ["Golpe y rueda: se esconde tras la guardia.", "Contacto y rueda a cubierto. Tiro de skip."] },
  drawGood: { en: ["Drawn to the four-foot. Shot rock, and buried enough to matter.", "That stops right where the broom was. Hard to argue with it.", "Sitting one, close to the button. The reply has to be precise."], zh: ["投进四英尺圈。最佳位置，而且藏得够深。", "正好停在指示点上，无可挑剔。", "暂居第一，离圆心很近。对方的回应必须精准。"], ja: ["フォーフィートへドロー。ショットロックで、十分に隠れています。", "ブラシの位置でぴたり。文句なしです。"], ko: ["포피트에 드로. 샷 록이며 충분히 숨어 있습니다.", "브룸 위치에 정확히 멈췄습니다. 흠잡을 데 없습니다."], de: ["Draw in den Vierfuß. Shot Rock, und gut versteckt.", "Stoppt genau am Besen. Da gibt es nichts zu meckern."], fr: ["Placement dans le quatre-pieds. Pierre maîtresse, bien cachée.", "Elle s’arrête juste au balai. Irréprochable."], es: ["Draw al círculo de cuatro pies. Piedra maestra y bien escondida.", "Para justo en la escoba. Impecable."] },
  drawShort: { en: ["It dies in front of the house — a guard, though not the called one.", "Short. That never really threatened the button."], zh: ["停在圆垒前方——成了保护壶，只是没报这个。", "太轻，根本没威胁到圆心。"], ja: ["ハウス手前で止まりました。意図せぬガードです。", "短い。ボタンには届きませんでした。"], ko: ["하우스 앞에서 멈췄습니다. 의도치 않은 가드입니다.", "짧습니다. 버튼을 위협하지 못했습니다."], de: ["Er stirbt vor dem Haus — ein Guard, aber nicht der gerufene.", "Kurz. Der Button war nie in Gefahr."], fr: ["Elle meurt devant la maison — une garde, mais pas celle annoncée.", "Courte. Le bouton n’a jamais été menacé."], es: ["Muere delante de la casa: guardia, pero no la cantada.", "Corta. Nunca amenazó el botón."] },
  drawLong: { en: ["Through the house to the back ring. Counting, but exposed.", "Heavy draw — it holds the back of the house, nothing more."], zh: ["穿到圆垒后圈。还在得分位，但暴露在外。", "投重了，只占住圆垒后部。"], ja: ["ハウスを抜けてバックリングへ。得点圏内ですが無防備です。", "重いドロー。ハウス後方を保つのみ。"], ko: ["하우스를 지나 백 링까지. 득점권이지만 노출됐습니다.", "무거운 드로. 하우스 뒤쪽만 지킵니다."], de: ["Durchs Haus in den hinteren Ring. Zählt, aber offen.", "Schwerer Draw — nur die Rückseite des Hauses."], fr: ["À travers la maison jusqu’à l’anneau arrière. Compte, mais exposée.", "Placement lourd : l’arrière de la maison, sans plus."], es: ["Atraviesa hasta el anillo trasero. Cuenta, pero expuesta."] },
  guard: { en: ["Guard is up, centre line covered. The draw behind it is the problem now.", "That sits in front, a little tight to the house but usable.", "Centre guard. Everything now plays around that stone."], zh: ["保护壶就位，中线被封住。难的是绕到它后面。", "停在前方，离圆垒稍近，但能用。", "中线保护壶，接下来都得绕着它打。"], ja: ["ガードが立ち、センターラインを塞ぎました。後ろへのドローが鍵です。", "手前に止まりました。ハウスに少し近いが使えます。"], ko: ["가드가 서서 센터 라인을 막았습니다. 뒤로 드로하는 게 과제입니다.", "앞에 멈췄습니다. 하우스에 조금 가깝지만 쓸 만합니다."], de: ["Guard steht, Mittellinie zu. Der Draw dahinter ist jetzt das Problem.", "Er liegt vorne, etwas eng am Haus, aber brauchbar."], fr: ["Garde en place, ligne centrale couverte. Le placement derrière devient le problème.", "Elle est devant, un peu près de la maison mais utilisable."], es: ["Guardia puesta, línea central cubierta. El draw detrás es el problema.", "Queda delante, algo cerca de la casa pero útil."] },
  freeze: { en: ["Frozen right onto it. That is very hard to move now.", "Drawn up touching — a freeze, and a problem for the reply."], zh: ["紧贴冻住了，现在很难把它移开。", "投到贴住——冻壶，对方难回应了。"], ja: ["ぴたりとフリーズ。もう動かしにくい。", "触れて止まりました。フリーズで返しが難しい。"], ko: ["딱 붙어 프리즈됐습니다. 이제 움직이기 어렵습니다.", "닿아서 멈췄습니다. 프리즈라 대응이 어렵습니다."], de: ["Direkt angefroren. Den bewegt jetzt kaum jemand.", "Berührend gestoppt — ein Freeze, ein Problem für die Antwort."], fr: ["Gelée contre elle. Très difficile à déplacer maintenant.", "Arrêtée au contact : un gel, un vrai problème."], es: ["Congelada contra ella. Muy difícil de mover ahora."] },
  missHeavy: { en: ["Heavy. That runs through the house and out the back.", "Too much weight — through everything and gone."], zh: ["太重了，穿过圆垒滑出后线。", "力度过大，什么都没碰到就出去了。"], ja: ["重すぎ。ハウスを抜けて後ろへ出ました。", "ウェイト過多。そのまま消えました。"], ko: ["무겁습니다. 하우스를 통과해 뒤로 나갔습니다.", "웨이트가 너무 셉니다. 그대로 사라졌습니다."], de: ["Zu schwer. Durchs Haus und hinten raus.", "Zu viel Gewicht — durch alles durch und weg."], fr: ["Trop lourde. Elle traverse la maison et sort derrière.", "Trop de poids : elle traverse tout et disparaît."], es: ["Pesada. Atraviesa la casa y sale por detrás.", "Demasiado peso: pasa de largo y se va."] },
  missHog: { en: ["Short of the hog line, so it comes off. No argument there.", "Hogged. The sweepers could not drag that one over."], zh: ["没过前掷线，按规则移除，没什么可争议的。", "没过线，扫冰手也没能把它拖过去。"], ja: ["ホッグライン手前で除去。議論の余地なし。", "ホッグ。スイーパーでも越えられませんでした。"], ko: ["호그 라인 앞에서 제거됩니다. 이견 없습니다.", "호그됐습니다. 스위퍼도 넘기지 못했습니다."], de: ["Vor der Hog Line gestoppt, also raus. Keine Diskussion.", "Gehoggt. Die Wischer konnten ihn nicht rüberziehen."], fr: ["Arrêtée avant la ligne rouge, retirée. Sans discussion.", "Trop courte : les balayeurs n’ont pas pu la passer."], es: ["Corta de la línea roja, se retira. Sin discusión.", "No llegó: ni barriendo pudo pasar."] },
  missWide: { en: ["Wide the whole way. The curl never arrived.", "Off line from the hand, and it never came back."], zh: ["全程偏外，旋转始终没起作用。", "出手就偏线，再也没回来。"], ja: ["ずっと外側。カールが来ませんでした。", "手からラインを外れ、戻りませんでした。"], ko: ["내내 바깥쪽입니다. 컬이 오지 않았습니다.", "손에서부터 라인을 벗어나 돌아오지 않았습니다."], de: ["Die ganze Zeit weit. Der Curl kam nie.", "Von der Hand daneben, nie zurückgekommen."], fr: ["Large tout du long. La courbe n’est jamais venue.", "Fuera de línea desde la mano, nunca volvió."], es: ["Ancha todo el camino. La curva nunca llegó."] },
  countChange: { en: ["And the count changes hands with that one.", "Shot rock changes. The whole end turns on shots like that."], zh: ["这一壶让得分权易主了。", "最佳位置易主，这一局就靠这样的壶扭转。"], ja: ["その1投でカウントが入れ替わりました。", "ショットロック交代。エンドの流れが変わります。"], ko: ["그 스톤으로 카운트가 바뀌었습니다.", "샷 록이 바뀌었습니다. 엔드의 흐름이 달라집니다."], de: ["Und der Punkt wechselt mit diesem Stein.", "Shot Rock wechselt. Solche Schüsse drehen ein End."], fr: ["Et le point change de camp sur celle-là.", "La pierre maîtresse change. Voilà qui retourne une manche."], es: ["Y el punto cambia de manos con esa.", "Cambia la piedra maestra. Así se gira un end."] },
  lastStone: { en: ["Last stone of the end, and everything rides on it.", "Hammer stone. The skip takes a long look at the house.", "One stone left. Make it count, or hand the points over."], zh: ["本局最后一壶，全看它了。", "后手壶。队长久久看着圆垒。", "只剩一壶，打好得分，打不好送分。"], ja: ["エンド最後の1投、すべてが懸かっています。", "ハンマーの1投。スキップがハウスをじっと見ます。"], ko: ["엔드 마지막 스톤, 모든 것이 걸렸습니다.", "해머 스톤. 스킵이 하우스를 오래 바라봅니다."], de: ["Letzter Stein des Ends, alles hängt daran.", "Hammerstein. Der Skip schaut lange ins Haus."], fr: ["Dernière pierre de la manche, tout se joue là.", "Pierre du marteau. Le skip observe longuement la maison."], es: ["Última piedra del end, todo depende de ella.", "Piedra del martillo. El skip mira la casa con calma."] },
  score: { en: ["{team} takes {points}. Hammer changes ends.", "Counted: {points} for {team}. The measure was not needed.", "{team} scores {points} in that end."], zh: ["{team} 得 {points} 分，后手易主。", "计分确认：{team} 得 {points} 分，不需要量壶。", "{team} 这一局得 {points} 分。"], ja: ["{team}が{points}点。ハンマーが移ります。", "確定：{team} {points}点。計測不要でした。"], ko: ["{team} {points}점. 해머가 넘어갑니다.", "확정: {team} {points}점. 측정은 필요 없었습니다."], de: ["{team} nimmt {points}. Hammer wechselt.", "Gezählt: {points} für {team}. Kein Maß nötig."], fr: ["{team} prend {points}. Le marteau change de camp.", "Compté : {points} pour {team}. Pas besoin de mesurer."], es: ["{team} se lleva {points}. Cambia el martillo.", "Contado: {points} para {team}. Sin medir."] },
  scoreTwo: { en: ["Two points, and with the hammer that is a proper end.", "{team} takes two. That is hammer efficiency, club style."], zh: ["得两分，握着后手这局打得漂亮。", "{team} 得两分，后手效率拉满。"], ja: ["2点。ハンマーを持っての上出来なエンドです。", "{team}が2点。ハンマーを活かしました。"], ko: ["2점. 해머를 쥐고 제대로 된 엔드입니다.", "{team} 2점. 해머를 잘 살렸습니다."], de: ["Zwei Punkte — mit Hammer ein richtig gutes End.", "{team} nimmt zwei. Hammer-Effizienz, Clubstil."], fr: ["Deux points : avec le marteau, belle manche.", "{team} prend deux points. Marteau bien exploité."], es: ["Dos puntos: con el martillo, un end como se debe.", "{team} se lleva dos. Martillo bien aprovechado."] },
  steal: { en: ["A steal — points without the hammer. That one stings.", "{team} steals {points}. The hammer team never got the house back."], zh: ["偷分成功——没后手也得分，这下疼了。", "{team} 偷得 {points} 分，后手方始终没夺回圆垒。"], ja: ["スティール。ハンマーなしの得点は痛い。", "{team}が{points}点を盗みました。"], ko: ["스틸입니다. 해머 없이 득점하면 아프죠.", "{team}가 {points}점을 훔쳤습니다."], de: ["Ein Steal — Punkte ohne Hammer. Das tut weh.", "{team} stiehlt {points}. Das Hammerteam kam nie zurück."], fr: ["Un vol : des points sans le marteau. Ça pique.", "{team} vole {points} points. Le marteau n’a rien pu faire."], es: ["Un robo: puntos sin martillo. Eso duele.", "{team} roba {points}. El martillo nunca recuperó la casa."] },
  force: { en: ["Forced to one. The defence will take that every time.", "Just the single with hammer — a small win for the other end."], zh: ["被迫只得一分，防守方完全接受。", "握后手只得一分，另一方小胜。"], ja: ["1点に抑えられました。守備側は大歓迎です。", "ハンマーで1点のみ。相手の小さな勝利です。"], ko: ["1점으로 묶였습니다. 수비 쪽은 만족합니다.", "해머로 1점뿐. 상대의 작은 승리입니다."], de: ["Auf einen gezwungen. Die Verteidigung nimmt das gern.", "Nur der eine mit Hammer — kleiner Sieg für die andere Seite."], fr: ["Forcée à un point. La défense accepte volontiers.", "Un seul point avec le marteau : petite victoire adverse."], es: ["Forzado a uno. La defensa lo firma.", "Solo uno con martillo: pequeña victoria rival."] },
  blank: { en: ["Blank end. Hammer stays where it is.", "No score. Both skips will take that and reset."], zh: ["空局，后手不变。", "无人得分，双方队长都会接受，重新布局。"], ja: ["ブランクエンド。ハンマーはそのまま。", "無得点。両スキップとも受け入れて仕切り直しです。"], ko: ["블랭크 엔드. 해머는 그대로입니다.", "무득점. 양쪽 스킵 모두 받아들이고 다시 시작합니다."], de: ["Blank End. Hammer bleibt.", "Kein Punkt. Beide Skips nehmen das und resetten."], fr: ["Manche blanche. Le marteau reste.", "Aucun point. Les deux skips acceptent et repartent."], es: ["End en blanco. El martillo se queda.", "Sin puntos. Ambos skips lo aceptan y reinician."] },
  matchEnd: { en: ["That is the match. Handshakes at the hack, as usual.", "Four ends done. The sheet goes back to the ice crew."], zh: ["比赛结束，照例在起滑器处握手。", "四局打完，冰道交还给制冰人员。"], ja: ["試合終了。いつも通りハックで握手です。", "4エンド終了。シートは製氷チームへ戻ります。"], ko: ["경기 종료. 평소처럼 핵에서 악수합니다.", "4엔드 종료. 시트는 제빙팀에게 돌아갑니다."], de: ["Das war das Spiel. Händeschütteln am Hack, wie immer.", "Vier Ends vorbei. Die Bahn geht zurück ans Eisteam."], fr: ["Match terminé. Poignées de main au hack, comme toujours.", "Quatre manches jouées. La piste retourne à l’équipe de glace."], es: ["Fin del partido. Apretones de manos en el hack, como siempre.", "Cuatro ends jugados. La pista vuelve al equipo de hielo."] },
  replay: { en: ["One more look at the contact.", "Replay, from the house camera."], zh: ["再看一次撞击瞬间。", "回放，圆垒机位。"], ja: ["接触をもう一度。", "リプレイ、ハウスカメラから。"], ko: ["접촉 장면을 다시 봅니다.", "리플레이, 하우스 카메라입니다."], de: ["Noch einmal der Kontakt.", "Wiederholung, Hauskamera."], fr: ["Encore un regard sur le contact.", "Ralenti, caméra de la maison."], es: ["Otra mirada al contacto.", "Repetición, cámara de la casa."] },
};

export class CommentaryBooth {
  constructor() {
    this.lastIndex = new Map();
    this.current = null; // { tagKey, tagVars, text, age, ttl, accent }
    this.voiceOn = false;
  }

  // Pick the next line for an event in the interface language.
  say(event, tagKey, tagVars = {}, vars = {}, ttl = 4.2, lang = "en") {
    const entry = LINES[event];
    if (!entry) return null;
    const pool = entry[lang] || entry.en;
    if (!pool || pool.length === 0) return null;
    const seenKey = `${event}:${lang}`;
    let index = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && index === this.lastIndex.get(seenKey)) {
      index = (index + 1) % pool.length;
    }
    this.lastIndex.set(seenKey, index);
    const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) =>
      vars[key] !== undefined ? String(vars[key]) : `{${key}}`);
    this.current = { tagKey, tagVars, text: fill(pool[index]), age: 0, ttl };
    if (this.voiceOn) this.speak(this.current.text, lang);
    return this.current;
  }

  update(dt) {
    if (!this.current) return;
    this.current.age += dt;
    if (this.current.age > this.current.ttl) this.current = null;
  }

  setVoice(on) {
    this.voiceOn = on;
    if (!on && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    return this.voiceOn;
  }

  speak(text, lang = "en") {
    if (typeof speechSynthesis === "undefined") return;
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const codes = { en: "en-US", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR", de: "de-DE", fr: "fr-FR", es: "es-ES" };
      utterance.lang = codes[lang] || "en-US";
      utterance.rate = 1.04;
      utterance.pitch = 0.92;
      utterance.volume = 0.9;
      const voices = speechSynthesis.getVoices();
      const match = voices.find((v) => v.lang && v.lang.startsWith(lang));
      if (match) utterance.voice = match;
      speechSynthesis.speak(utterance);
    } catch { /* subtitles carry the show */ }
  }
}

// Rolling ticker copy, rebuilt from live match state each wrap.
const TICKER = {
  en: ["SHEET 3 · TUESDAY LEAGUE", "CLOSEST TO THE BUTTON COUNTS", "ICE PEBBLED 18:00 · RUNNING KEEN"],
  zh: ["3 号冰道 · 周二联赛", "离圆心最近者得分", "18:00 做完冰面颗粒 · 冰面偏滑"],
  ja: ["シート3 · 火曜リーグ", "ボタンに最も近い方が得点", "18:00ペブル済み · 速い氷"],
  ko: ["시트 3 · 화요일 리그", "버튼에 가장 가까운 쪽이 득점", "18:00 페블 완료 · 빠른 얼음"],
  de: ["BAHN 3 · DIENSTAGSLIGA", "AM NÄCHSTEN AM BUTTON ZÄHLT", "18:00 GEPÄBBELT · SCHNELLES EIS"],
  fr: ["PISTE 3 · LIGUE DU MARDI", "LA PLUS PROCHE DU BOUTON MARQUE", "GLACE PRÉPARÉE À 18 H · RAPIDE"],
  es: ["PISTA 3 · LIGA DEL MARTES", "CUENTA LA MÁS CERCANA AL BOTÓN", "HIELO A LAS 18:00 · RÁPIDO"],
};

export function tickerItems(state, teams, lang = "en", endLabel = "END", hammerLabel = "HAMMER") {
  const copy = TICKER[lang] || TICKER.en;
  const items = [
    copy[0],
    `${endLabel} ${Math.min(state.end, 4)} / 4`,
    `${teams[0].name} ${state.scores[0]} — ${state.scores[1]} ${teams[1].name}`,
    `${hammerLabel}: ${teams[state.hammer].name}`,
    copy[1], copy[2],
  ];
  if (state.endScores.length) {
    items.push(state.endScores.map((e, i) => `E${i + 1} ${e[0]}-${e[1]}`).join(" · "));
  }
  return items.join("    ·    ") + "    ·    ";
}
