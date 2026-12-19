// 神様年表（/timeline/deities）の内容。#102
// 神話の順番は『古事記』を軸にし、『日本書紀』などにだけ出てくる話はその旨を書く。
// deities は [祭神ページの slug, 名前]。祭神ページがない（公開中の神社がない）神様は、リンクなしで名前だけ出す。

export type DeityRef = readonly [slug: string, name: string];
export type DeityEvent = {
  /** 時期。神話には年がないので出さない */
  when?: string;
  title: string;
  text: string;
  deities: readonly DeityRef[];
};
export type DeityChapter = { id: string; title: string; note?: string; events: readonly DeityEvent[] };

export const DEITY_CHAPTERS: readonly DeityChapter[] = [
  {
    id: "beginning",
    title: "天地のはじまり",
    events: [
      {
        title: "高天原に最初の神々が現れる",
        text: "天と地が分かれたとき、天之御中主神、高皇産霊神、神皇産霊神の順に神が現れた。この三柱は造化三神と呼ばれる。",
        deities: [["amenominakanushinokami", "天之御中主神"], ["takamimusuhinokami", "高皇産霊神"], ["kamimusuhinokami", "神皇産霊神"]],
      },
      {
        title: "国土の神が生まれ、男女の神へ続く",
        text: "国の土台となる国常立神に続いて神々が現れ、最後に伊邪那岐命と伊邪那美命が生まれた。『日本書紀』の本文では、国常立神がいちばん初めの神とされる。",
        deities: [["kuninotokotachinokami", "国常立神"]],
      },
    ],
  },
  {
    id: "birth",
    title: "国生みと神生み",
    events: [
      {
        title: "日本の島々が生まれる",
        text: "伊邪那岐命と伊邪那美命が天の浮橋から矛で海をかき混ぜ、できた島に降りて夫婦となった。淡路島をはじめ、日本の島々を次々に生んでいく。",
        deities: [["izanaginomikoto", "伊邪那岐命"], ["izanaminomikoto", "伊邪那美命"]],
      },
      {
        title: "海・山・木・野の神が生まれる",
        text: "島を生み終えた二柱は、続いて自然をつかさどる神々を生んだ。",
        deities: [["oowatatsuminomikoto", "大綿津見命"], ["ooyamazuminomikoto", "大山祇命"], ["kukunochinokami", "久久能智神"], ["kayanohimenokami", "鹿屋野比売神"]],
      },
      {
        title: "火の神が生まれ、伊邪那美命が亡くなる",
        text: "火の神を生んだ伊邪那美命は、やけどがもとで黄泉の国へ去った。病に伏せる間にも、鉱山、土、水、ものを生み育てる力の神が生まれている。",
        deities: [["homusubinomikoto", "火産霊命"], ["kanayamahikonomikoto", "金山彦命"], ["kanayamahimenomikoto", "金山比咩命"], ["haniyamahimenokami", "埴山毘売神"], ["mizuhanomenomikoto", "罔象女命"], ["wakumusubinokami", "稚産霊神"]],
      },
      {
        title: "斬られた火の神から武の神が生まれる",
        text: "悲しんだ伊邪那岐命は火の神を斬った。その血や体から、のちに国譲りで活躍する武甕槌命や、水の神の高龗神、闇龗神が現れた。",
        deities: [["takemikazuchinomikoto", "武甕槌命"], ["takaokaminokami", "高龗神"], ["kuraokaminokami", "闇龗神"]],
      },
      {
        title: "黄泉の国での別れ",
        text: "妻を追って黄泉の国へ行った伊邪那岐命は、見てはいけない姿を見て逃げ帰る。『日本書紀』の一書では、黄泉との境で菊理媛尊が二柱の間をとりなしたとされる。",
        deities: [["kukurihimenomikoto", "菊理媛尊"]],
      },
    ],
  },
  {
    id: "three",
    title: "三貴子の誕生と天岩戸",
    events: [
      {
        title: "禊から海の神々が生まれる",
        text: "黄泉のけがれを落とすため、伊邪那岐命は水辺で身を清めた。このとき、海の守り神である綿津見三神と住吉三神が現れた。",
        deities: [["sokotsuwatatsuminokami", "底津綿津見神"], ["nakatsuwatatsuminokami", "中津綿津見神"], ["uwatsuwatatsuminokami", "上津綿津見神"], ["sokotsutsunoonomikoto", "底筒男命"], ["nakatsutsunoonomikoto", "中筒男命"], ["uwatsutsunoonomikoto", "表筒男命"]],
      },
      {
        title: "天照大御神・月読命・須佐之男命が生まれる",
        text: "禊の最後に、左の目から天照大御神、右の目から月読命、鼻から須佐之男命が生まれた。それぞれ高天原、夜の国、海原を任される。",
        deities: [["amaterasuoomikami", "天照大御神"], ["tsukuyominomikoto", "月読命"], ["susanoonomikoto", "須佐之男命"]],
      },
      {
        title: "誓約で宗像三女神が生まれる",
        text: "高天原に来た須佐之男命は、悪い心がないことを天照大御神との誓約で示した。このとき宗像三女神と、天忍穂耳命たち五柱の男神が生まれた。",
        deities: [["tagorihimenomikoto", "田心姫命"], ["tagitsuhimenomikoto", "湍津姫命"], ["ichikishimahimenomikoto", "市杵島姫命"], ["amenooshihomiminomikoto", "天忍穂耳命"], ["amenohohinomikoto", "天菩日命"], ["amatsuhikonenomikoto", "天津彦根命"]],
      },
      {
        title: "天照大御神が天岩戸に隠れる",
        text: "須佐之男命の乱暴に天照大御神が岩戸へこもり、世の中は闇に包まれた。八意思兼命が策を練り、天宇受売命が舞い、天手力雄神が岩戸を開いて光が戻る。",
        deities: [["yagokoroomoikanenomikoto", "八意思兼命"], ["amenokoyanenomikoto", "天児屋根命"], ["amenofutodamanomikoto", "天太玉命"], ["amenouzumenomikoto", "天宇受売命"], ["amenotajikaraonokami", "天手力雄神"]],
      },
    ],
  },
  {
    id: "izumo",
    title: "出雲の物語",
    events: [
      {
        title: "須佐之男命がヤマタノオロチを退治する",
        text: "高天原を追われて出雲に降りた須佐之男命は、足名椎命と手名椎命の娘、櫛稲田姫命を大蛇から救い、妻に迎えた。",
        deities: [["susanoonomikoto", "須佐之男命"], ["kushinadahimenomikoto", "櫛稲田姫命"], ["ashinazuchinomikoto", "足名椎命"], ["tenazuchinomikoto", "手名椎命"]],
      },
      {
        title: "須佐之男命の子どもたちが広がる",
        text: "須佐之男命の子には、お稲荷さんとして知られる宇迦之御魂神や、木の種をまいて山を緑にしたと『日本書紀』に伝わる五十猛命がいる。",
        deities: [["ukanomitamanokami", "宇迦之御魂神"], ["isotakerunomikoto", "五十猛命"]],
      },
      {
        title: "因幡の白兎と大国主大神",
        text: "傷ついた兎を助けた大国主大神は、兎の予言どおりに姫と結ばれる。兄たちに何度も命をねらわれながら、やがて国の主となった。",
        deities: [["ookuninushinoookami", "大国主大神"], ["hakutoshin", "白兎神"]],
      },
      {
        title: "少彦名命とともに国をつくる",
        text: "海の向こうから来た小さな神、少彦名命と力を合わせて国づくりを進めた。少彦名命が去ったあとは、三輪山に祀られる大物主大神が助けたという。",
        deities: [["sukunahikonanomikoto", "少彦名命"], ["oomononushinoookami", "大物主大神"]],
      },
    ],
  },
  {
    id: "kuniyuzuri",
    title: "国譲り",
    events: [
      {
        title: "高天原から使者が送られる",
        text: "天照大御神は、地上を自分の子孫が治めるべきだと考えた。はじめに送った天菩日命は、大国主大神に心を寄せて戻らなかった。",
        deities: [["amenohohinomikoto", "天菩日命"]],
      },
      {
        title: "武甕槌命が国譲りを迫る",
        text: "武甕槌命が出雲の浜に降り、国を譲るよう求めた。『古事記』では天鳥船命、『日本書紀』では経津主命がともに遣わされる。",
        deities: [["takemikazuchinomikoto", "武甕槌命"], ["futsunushinomikoto", "経津主命"], ["amenotorifunenomikoto", "天鳥船命"]],
      },
      {
        title: "大国主大神が国を譲る",
        text: "子の事代主命は受け入れ、建御名方神は力比べに敗れて諏訪まで退いた。大国主大神は、立派な宮に祀られることを条件に国を譲る。出雲大社の始まりの物語。",
        deities: [["kotoshironushinomikoto", "事代主命"], ["takeminakatanokami", "建御名方神"], ["ookuninushinoookami", "大国主大神"]],
      },
    ],
  },
  {
    id: "tenson",
    title: "天孫降臨と日向の神々",
    events: [
      {
        title: "瓊瓊杵尊が地上に降りる",
        text: "天照大御神の孫、瓊瓊杵尊が三種の神器をたずさえ、日向の高千穂に降りた。道案内をしたのが猿田彦大神で、みちひらきの神とされる由来になっている。",
        deities: [["niniginomikoto", "瓊瓊杵尊"], ["sarutahikonoookami", "猿田彦大神"]],
      },
      {
        title: "木花咲耶姫命が火の中で子を産む",
        text: "大山祇命の娘、木花咲耶姫命は瓊瓊杵尊と結ばれる。身ごもったことを疑われると、火を放った産屋で無事に子を産み、潔白を示した。",
        deities: [["konohanasakuyahimenomikoto", "木花咲耶姫命"], ["ooyamazuminomikoto", "大山祇命"]],
      },
      {
        title: "海幸彦と山幸彦",
        text: "山幸彦こと彦火火出見尊は、なくした兄の釣り針を探し、鹽土老翁神に導かれて海の宮へ向かう。そこで海の神の娘、豊玉姫命と結ばれた。",
        deities: [["hikohohodeminomikoto", "彦火火出見尊"], ["shiotsuchiojinokami", "鹽土老翁神"], ["toyotamahimenomikoto", "豊玉姫命"]],
      },
      {
        title: "鸕鶿草葺不合尊が生まれる",
        text: "豊玉姫命は海へ帰り、残された子は妹の玉依姫命が育てた。二柱はのちに夫婦となり、その末の子が神武天皇になる。",
        deities: [["ugayafukiaezunomikoto", "鸕鶿草葺不合尊"], ["tamayorihimenomikoto", "玉依姫命"]],
      },
    ],
  },
  {
    id: "jimmu",
    title: "神武天皇の東征",
    events: [
      {
        title: "日向から大和へ向かう",
        text: "のちの神武天皇は、兄の彦五瀬命たちと日向を船出した。彦五瀬命は戦いの傷がもとで、紀伊の地で亡くなる。",
        deities: [["jinmutennou", "神武天皇"], ["hikoitsusenomikoto", "彦五瀬命"]],
      },
      {
        title: "八咫烏に導かれて熊野を越える",
        text: "熊野で力を失った一行は、武甕槌命が降ろした剣で立ち直り、八咫烏の案内で山を越えた。八咫烏は賀茂建角身命の化身とも伝わる。",
        deities: [["futsunomitamanoookami", "布都御魂大神"], ["kamotaketsunuminomikoto", "賀茂建角身命"]],
      },
      {
        when: "紀元前660年（伝承）",
        title: "橿原で即位し、初代天皇となる",
        text: "大和を治めていた饒速日尊の一族も従い、神武天皇が橿原宮で即位した。年は『日本書紀』の記述から数えたもの。饒速日尊の子、宇摩志麻治命は物部氏の祖とされる。",
        deities: [["jinmutennou", "神武天皇"], ["himetataraisuzuhimekougou", "媛蹈鞴五十鈴媛皇后"], ["nigihayahinomikoto", "饒速日尊"], ["umashimajinomikoto", "宇摩志麻治命"]],
      },
    ],
  },
  {
    id: "legend",
    title: "古代の天皇と英雄",
    note: "ここからは『古事記』『日本書紀』に書かれた天皇の時代ごとに並べています。年代がはっきりしない、伝承の時代です。",
    events: [
      {
        when: "第10代 崇神天皇の時代",
        title: "四道将軍が各地へ向かう",
        text: "大彦命、建沼河別命、大吉備津彦命らが各地を平定するために遣わされた。大吉備津彦命は、桃太郎のモデルともいわれる。",
        deities: [["oobikonomikoto", "大彦命"], ["takenunakawawakenomikoto", "建沼河別命"], ["ookibitsuhikonomikoto", "大吉備津彦命"]],
      },
      {
        when: "第11代 垂仁天皇の時代",
        title: "倭姫命が伊勢の地を定める",
        text: "天照大御神を祀る場所を探して各地をめぐった倭姫命が、五十鈴川のほとりに宮を定めた。伊勢神宮の内宮の始まりと伝わる。",
        deities: [["yamatohimenomikoto", "倭姫命"], ["amaterasuoomikami", "天照大御神"]],
      },
      {
        when: "第12代 景行天皇の時代",
        title: "日本武尊の西征と東征",
        text: "天皇の子、日本武尊は西へ東へと戦いの旅を続け、都に帰る途中で亡くなった。妃の宮簀媛命は、残された草薙神剣を熱田に祀ったという。",
        deities: [["yamatotakerunomikoto", "日本武尊"], ["miyasuhimenomikoto", "宮簀媛命"]],
      },
      {
        when: "第14代 仲哀天皇の時代",
        title: "神功皇后が海を渡る",
        text: "仲哀天皇（足仲彦命）の死後、后の神功皇后（息長帯比売命）が住吉三神の導きで海を渡ったと伝わる。長く仕えた武内宿禰命が支えた。",
        deities: [["tarashinakatsuhikonomikoto", "足仲彦命"], ["okinagatarashihimenomikoto", "息長帯比売命"], ["takenouchinosukunenomikoto", "武内宿禰命"]],
      },
      {
        when: "第15代 応神天皇の時代",
        title: "八幡さまとなる応神天皇",
        text: "神功皇后の子、応神天皇（誉田別命）は、のちに八幡大神として信仰を集め、全国の八幡宮に祀られるようになった。",
        deities: [["hondawakenomikoto", "誉田別命"]],
      },
      {
        when: "第16代 仁徳天皇の時代",
        title: "民のかまどの煙を見た仁徳天皇",
        text: "かまどの煙が少ないことから民の貧しさを知り、しばらく税を取らなかったという話が伝わる。",
        deities: [["nintokutennou", "仁徳天皇"]],
      },
    ],
  },
  {
    id: "ancient",
    title: "人が神になる時代（飛鳥〜平安）",
    note: "ここからは、亡くなったあとに神様として祀られた実在の人物です。",
    events: [
      {
        when: "645年",
        title: "大化の改新を進めた天智天皇と藤原鎌足公",
        text: "中大兄皇子（のちの天智天皇）と中臣鎌足（のちの藤原鎌足）が蘇我氏を倒し、国のしくみを改めた。二人は近江神宮と談山神社に祀られている。",
        deities: [["tenjitennou", "天智天皇"], ["fujiwaranokamatarikou", "藤原鎌足公"]],
      },
      {
        when: "769年",
        title: "和気清麻呂公が宇佐の神託を伝える",
        text: "僧の道鏡を天皇にという動きに対し、宇佐で受けた神託を持ち帰って止めた。姉の広虫姫とともに、京都の護王神社に祀られている。",
        deities: [["wakenokiyomarokou", "和気清麻呂公"], ["wakenohiromushihime", "和気広虫姫"]],
      },
      {
        when: "794年",
        title: "桓武天皇が平安京に都を移す",
        text: "京都の始まりをつくった天皇として、遷都から1100年の節目に平安神宮に祀られた。",
        deities: [["kanmutennou", "桓武天皇"]],
      },
      {
        when: "903年",
        title: "菅原道真公が太宰府で亡くなる",
        text: "無実の罪で都を追われたまま亡くなった。その後に続いた災いが祟りと恐れられて天神として祀られ、やがて学問の神様になった。",
        deities: [["sugawaranomichizanekou", "菅原道真公"]],
      },
      {
        when: "940年",
        title: "平将門命が関東で討たれる",
        text: "関東で朝廷に反旗をひるがえし、藤原秀郷公らに討たれた。将門命は神田明神に、秀郷公は唐澤山神社に祀られている。",
        deities: [["tairanomasakadonomikoto", "平将門命"], ["fujiwaranohidesatokou", "藤原秀郷公"]],
      },
      {
        when: "1005年",
        title: "陰陽師の安倍晴明公が亡くなる",
        text: "天文と占いで朝廷に仕えた。2年後、屋敷の跡に晴明神社が建てられたと伝わる。",
        deities: [["abenoseimeikou", "安倍晴明公"]],
      },
      {
        when: "1164年",
        title: "崇徳天皇が讃岐で亡くなる",
        text: "保元の乱に敗れて讃岐へ流され、都に戻れないまま亡くなった。明治になって京都に神霊が迎えられ、白峯神宮に祀られた。",
        deities: [["sutokutennou", "崇徳天皇"]],
      },
      {
        when: "1185年",
        title: "安徳天皇が壇ノ浦に沈む",
        text: "源平の最後の戦いで、幼い安徳天皇は祖母の二位尼に抱かれて海に入った。下関の赤間神宮に祀られている。",
        deities: [["antokutennou", "安徳天皇"], ["niinoama", "二位尼"]],
      },
    ],
  },
  {
    id: "medieval",
    title: "武士の時代（鎌倉〜戦国）",
    events: [
      {
        when: "1192年",
        title: "源頼朝卿が征夷大将軍になる",
        text: "鎌倉に武士の政権を開いた。源氏の氏神だった八幡神を敬い、鶴岡八幡宮を今の地に整えている。",
        deities: [["minamotonoyoritomokyou", "源頼朝卿"]],
      },
      {
        when: "1221年",
        title: "承久の乱で三人の上皇が流される",
        text: "鎌倉幕府に敗れた後鳥羽上皇は隠岐、順徳上皇は佐渡へ流され、土御門上皇も都を離れた。三人は水無瀬神宮に祀られている。",
        deities: [["gotobatennou", "後鳥羽天皇"], ["tsuchimikadotennou", "土御門天皇"], ["juntokutennou", "順徳天皇"]],
      },
      {
        when: "1336年",
        title: "楠木正成公が湊川で戦死する",
        text: "後醍醐天皇に尽くし、足利尊氏の大軍に敗れた。同じ年、後醍醐天皇は吉野に移って南朝を開く。湊川神社と吉野神宮に祀られている。",
        deities: [["kusunokimasashigekou", "楠木正成公"], ["godaigotennou", "後醍醐天皇"]],
      },
      {
        when: "1338年",
        title: "北畠顕家公と新田義貞公が戦死する",
        text: "南朝を支えた二人の武将が、同じ年に相次いで倒れた。のちに顕家公は霊山神社や阿部野神社に、義貞公は藤島神社に祀られた。",
        deities: [["kitabatakeakiiekou", "北畠顕家公"], ["nittayoshisadakou", "新田義貞公"]],
      },
      {
        when: "1573年・1578年",
        title: "武田信玄公と上杉謙信公が亡くなる",
        text: "川中島で何度も争った二人の戦国大名。信玄公は甲府の武田神社、謙信公は米沢の上杉神社に祀られている。",
        deities: [["takedashingenkou", "武田信玄公"], ["uesugikenshinkou", "上杉謙信公"]],
      },
      {
        when: "1582年",
        title: "織田信長公が本能寺で倒れる",
        text: "天下統一を目前に、家臣の明智光秀に討たれた。明治になって、信長公を祀る神社が建てられた。",
        deities: [["odanobunagakou", "織田信長公"]],
      },
      {
        when: "1598年",
        title: "豊臣秀吉公が亡くなる",
        text: "翌年、朝廷から「豊国大明神」の神号を受け、京都の豊国神社に祀られた。",
        deities: [["toyotomihideyoshikou", "豊臣秀吉公"]],
      },
      {
        when: "1599年・1611年",
        title: "前田利家公と加藤清正公が亡くなる",
        text: "加賀百万石の礎を築いた利家公は金沢の尾山神社、熊本城を築いた清正公は熊本の加藤神社に祀られている。",
        deities: [["maedatoshiiekou", "前田利家公"], ["katoukiyomasakou", "加藤清正公"]],
      },
    ],
  },
  {
    id: "modern",
    title: "江戸から昭和へ",
    events: [
      {
        when: "1616年",
        title: "徳川家康公が亡くなり、東照大権現となる",
        text: "遺言により久能山に葬られ、翌年に日光へ移された。神号は「東照大権現」。各地に東照宮が建てられていく。",
        deities: [["tokugawaieyasukou", "徳川家康公"]],
      },
      {
        when: "1701年",
        title: "徳川光圀公が亡くなる",
        text: "水戸黄門として親しまれる水戸藩2代藩主。9代藩主の斉昭公とともに、水戸の常磐神社に祀られている。",
        deities: [["tokugawamitsukunikou", "徳川光圀公"], ["tokugawanariakikou", "徳川斉昭公"]],
      },
      {
        when: "1703年",
        title: "赤穂浪士の討ち入り",
        text: "大石内蔵助たちが主君の仇を討った（旧暦では元禄15年12月）。赤穂の大石神社に、四十七義士として祀られている。",
        deities: [["ooishikuranosukeyoshio", "大石内蔵助良雄"], ["akoushijuushichigishi", "赤穂四十七義士"]],
      },
      {
        when: "1856年",
        title: "二宮尊徳翁が亡くなる",
        text: "薪を背負って本を読む姿で知られる二宮金次郎。多くの村を立て直した人物として、小田原の報徳二宮神社に祀られている。",
        deities: [["ninomiyasontokuou", "二宮尊徳翁"]],
      },
      {
        when: "1858年",
        title: "島津斉彬公が亡くなる",
        text: "西洋の技術をいち早く取り入れ、西郷隆盛を見いだした薩摩藩主。鹿児島の照國神社に祀られている。",
        deities: [["shimazunariakirakou", "島津斉彬公"]],
      },
      {
        when: "1912年",
        title: "明治天皇が崩御し、乃木希典命が殉じる",
        text: "大葬の日に、乃木希典命と妻の静子命があとを追った。明治天皇は昭憲皇太后とともに明治神宮に、乃木夫妻は乃木神社に祀られている。",
        deities: [["meijitennou", "明治天皇"], ["shoukenkoutaigou", "昭憲皇太后"], ["nogimaresukenomikoto", "乃木希典命"], ["nogishizukonomikoto", "乃木静子命"]],
      },
      {
        when: "1934年",
        title: "東郷平八郎命が亡くなる",
        text: "日露戦争の日本海海戦で連合艦隊を率いた。没後に全国から声が集まり、原宿に東郷神社が建てられた。",
        deities: [["tougouheihachirounomikoto", "東郷平八郎命"]],
      },
    ],
  },
];
