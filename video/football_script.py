"""Film «Днепр — Муравейник» (id 701): a pro club against a yard team.

Voices: FK the match commentator, FG Grechka (captain, striker), FN Nazar Cherpak (defender),
FM Mark Milov (goalkeeper), FD David Kutsevol (midfield), FC the Dnipro coach, FDN a Dnipro player,
FALL the whole yard team.
"""
from script import B, CONFIG, PARTS
from voice import VOICES

Y, R, O, BL, G = "yellow", "red", "orange", "blue", "green"

VOICES.update({
    "FK": ("aidar", 1.08, (), -40, "stadium"),
    "FG": ("eugene", 1.0, (), 150, "dry"),
    "FN": ("aidar", 1.06, (), 230, "dry"),
    "FM": ("eugene", 1.04, (), 250, "dry"),
    "FD": ("eugene", 0.98, (), 190, "dry"),
    "FC": ("aidar", 0.95, (), -220, "old"),
    "FDN": ("aidar", 1.0, (), -80, "dry"),
    "FALL": ("eugene", 1.0, ("aidar",), 220, "dry"),
})


def sc(h, a, minute):
    return dict(home="ДНП", away="МУР", hs=h, as_=a, minute=minute)


def ch(who, expr, bg="pitch", **kw):
    return ("f_char", dict(who=who, expr=expr, bg=bg, **kw))


def pitch(action, **kw):
    return ("f_pitch", dict(action=action, crowd=True, **kw))


FILM = [
    B(("f_poster", {}),
      ("FK", "Это история о том, как обычный двор вышел против [профессионалов]."), pad=0.6, sfx=[("horn", 0.2)]),
    B(("f_stadium", dict(crowd=True)),
      ("FK", "Добрый вечер! Клуб «Днепр» принимает сборную двора [«Муравейник»]!"),
      score=sc(0, 0, "0'"), sfx=[("crowd", 0.0), ("horn", 1.5)]),
    B(("f_lineup", dict(who="mark", role="ВРАТАРЬ", name="МАРК МИЛОВ", num=1)),
      ("FK", "В воротах — Марк Милов. Ловит всё. Кроме [автобуса].")),
    B(("f_lineup", dict(who="nazar", role="ЗАЩИТНИК", name="НАЗАР ЧЕРПАК", num=4)),
      ("FK", "В защите — Назар Черпак. Отбирает любой [мяч]. Вообще любой.")),
    B(("f_lineup", dict(who="david", role="ПОЛУЗАЩИТНИК", name="ДАВИД КУЦЕВОЛ", num=10)),
      ("FK", "В центре — Давид Куцевол. Пасы — как по [линейке].")),
    B(("f_lineup", dict(who="grechka", role="КАПИТАН · НАПАДАЮЩИЙ", name="ГРЕЧКА", num=9)),
      ("FK", "И капитан. Нападающий. {Гречка}. Сила — как у каши на завтрак.")),
    B(("f_locker", dict(mood="normal")),
      ("FG", "Пацаны. Они профи. А мы с вами — [Муравейник]."), header="РАЗДЕВАЛКА"),
    B(ch("grechka", "determined", "locker"),
      ("FG", "Муравей поднимает в пятьдесят раз больше своего веса. Сегодня мы поднимем {кубок}!")),
    B(("f_locker", dict(mood="shout")),
      ("FALL", "[Муравейник]!"), sfx=[("cheer", 0.2)]),
    B(pitch("kickoff"),
      ("FK", "Свисток! Матч [начался]!"), score=sc(0, 0, "1'"), sfx=[("whistle", 0.1), ("kick", 1.2)]),
    B(pitch("dn_goal"),
      ("FK", "Двенадцатая минута. Удар... и {гол}. Один — ноль в пользу [«Днепра»]."), score=sc(1, 0, "12'"),
      sfx=[("kick", 0.6), ("net", 1.3), ("groan", 1.4)]),
    B(("f_board", dict(h=2, a=0, minute="45'")),
      ("FK", "А к перерыву — уже два — [ноль]. Не в пользу двора."), sfx=[("whistle_long", 0.1)]),
    B(ch("dn1", "smirk"),
      ("FDN", "Детский сад. Идите домой, [муравьишки].")),
    B(("f_locker", dict(mood="sad")),
      ("FN", "Они быстрее. Они выше. Что нам {делать}?"), header="ПЕРЕРЫВ"),
    B(ch("david", "determined", "locker"),
      ("FD", "Они играют красиво. А мы будем играть как муравьи. Все [вместе]. Все — на мяч.")),
    B(ch("mark", "smile", "locker"),
      ("FM", "А я закрою ворота. На {замок}.")),
    B(pitch("swarm"),
      ("FK", "Второй тайм! И «Муравейник» начал... [роиться]!"), score=sc(2, 0, "55'"), sfx=[("run", 0.3)]),
    B(pitch("tackle"),
      ("FK", "Черпак! Подкат! Мяч — [наш]!"), score=sc(2, 0, "60'"), sfx=[("kick", 0.9), ("crowd", 1.0)]),
    B(pitch("pass"),
      ("FK", "Куцевол видит Гречку... Пас через всё [поле]!"), score=sc(2, 0, "61'"), sfx=[("kick", 0.4)]),
    B(pitch("grechka_goal"),
      ("FK", "Гречка! Удар! {Гол}! Два — один!"), score=sc(2, 1, "61'"),
      sfx=[("kick", 0.3), ("net", 0.9), ("cheer", 1.0)]),
    B(pitch("penalty"),
      ("FK", "Восьмидесятая минута. Пенальти в ворота [«Муравейника»]..."), score=sc(2, 1, "80'"),
      sfx=[("whistle", 0.1), ("groan", 0.5)]),
    B(pitch("save"),
      ("FK", "Удар... Милов! Летит! {Сейв}! Невероятно!"), score=sc(2, 1, "80'"),
      sfx=[("kick", 0.3), ("slowmo", 0.4), ("cheer", 2.2)]),
    B(pitch("header"),
      ("FK", "Угловой. Черпак выпрыгивает выше всех... Головой! Два — [два]!"), score=sc(2, 2, "88'"),
      sfx=[("kick", 0.5), ("net", 2.6), ("cheer", 2.7)]),
    B(("f_board", dict(h=2, a=2, minute="90+3'")),
      ("FK", "Девяносто третья минута. Последняя [атака]."), sfx=[("drum", 0.2)]),
    B(pitch("bicycle"),
      ("FK", "Куцевол навешивает... Гречка! Через [себя]!"), score=sc(2, 2, "90+3'"),
      sfx=[("kick", 1.9), ("slowmo", 1.6)]),
    B(("f_goal", {}),
      ("FK", "{Гол}! Два — три! Двор обыграл [«Днепр»]!"), score=sc(2, 3, "90+3'"),
      sfx=[("net", 0.1), ("cheer", 0.2), ("horn", 0.8)]),
    B(pitch("celebrate"),
      ("FALL", "Муравейник! [Муравейник]!"), sfx=[("cheer", 0.0), ("drum", 0.3), ("whistle_long", 1.6)]),
    B(ch("coach_d", "smile"),
      ("FC", "Пацаны... Вы где так научились? Приходите к нам на [просмотр]."), stickers=[("ТРЕНЕР «ДНЕПРА»", BL, 0.2)]),
    B(ch("grechka", "smirk"),
      ("FG", "Подумаем. Но сначала — [ужин].")),
    B(("f_cup", {}),
      ("FK", "А на ужин в «Муравейнике» в тот вечер была... {гречка}."), sfx=[("cheer", 0.2)]),
    B(("f_cup", dict(end=True)), hold=2.4, pad=0.2, endcard="КОНЕЦ"),
]

PARTS[701] = FILM
CONFIG[701] = dict(name="dnepr_muraveynik", speed=1.04, pad_scale=0.55, bpm=112, music_gain=0.9, caption_y=1770)


# ================================================================== sequels: part 2 and the final (702, 703)

VOICES.update({
    "FI": ("aidar", 1.1, (), 260, "dry"),
    "FA": ("eugene", 0.98, (), 280, "dry"),
    "FBG": ("baya", 1.05, (), -150, "old"),
})

PART2 = [
    B(("f_poster", dict(sub="ЧАСТЬ 2 · НОВЫЕ МУРАВЬИ")),
      ("FK", "После той победы про «Муравейник» узнал весь [город]."), pad=0.6, sfx=[("horn", 0.2)]),
    B(("f_phone", {}),
      ("FK", "А через день пришло сообщение. От тренера [«Днепра»]."), sfx=[("notify", 0.2)]),
    B(ch("grechka", "worried", "yard"),
      ("FG", "Финал Кубка города. Нужно шесть игроков. А нас — {четверо}.")),
    B(ch("david", "curious", "yard"),
      ("FD", "Значит, устроим [просмотр]. Прямо во дворе.")),
    B(("f_yard", dict(variant="window")),
      ("FK", "Первый кандидат ударил по мячу... и попал в окно бабы [Гали]."),
      sfx=[("kick", 1.0), ("glass", 1.8)]),
    B(("f_yard", dict(variant="window", granny=True)),
      ("FBG", "Это кто там такой [меткий]?! А ну иди сюда!")),
    B(("f_yard", dict(variant="slow")),
      ("FK", "Второй бежал так медленно, что его обогнал {голубь}.")),
    B(("f_yard", dict(variant="ivan")),
      ("FK", "А потом во двор забежал он. И обогнал [маршрутку]."), sfx=[("run", 0.2), ("engine", 0.0)]),
    B(("f_lineup", dict(who="ivan", role="САМЫЙ БЫСТРЫЙ ВО ДВОРЕ", name="ИВАН МАРЯНИЧЕНКО", num=7)),
      ("FI", "Я вообще за хлебом бежал. Но могу и за [мячом]!")),
    B(("f_yard", dict(variant="artyom")),
      ("FK", "Это видел Артём Гаврюшин. Он попросил мяч... и закрутил его вокруг {гаража}."),
      sfx=[("kick", 1.6), ("net", 3.6)]),
    B(("f_lineup", dict(who="artyom", role="МАСТЕР ШТРАФНЫХ", name="АРТЁМ ГАВРЮШИН", num=8)),
      ("FA", "Физика. Чуть-чуть подкрутить — и мяч сам найдёт [ворота].")),
    B(("f_yard", dict(variant="team")),
      ("FG", "Шесть муравьёв. Теперь мы — [команда]!"), ("FALL", "[Муравейник]!"), sfx=[("cheer", 2.0)]),
    B(("f_training", {}),
      ("FK", "Целую неделю они тренировались. С утра и до самой [ночи]."), sfx=[("drum", 0.1)]),
    B(("f_yard", dict(variant="injury")),
      ("FK", "А вечером перед финалом Гречка спрыгнул с турника... и подвернул {ногу}."),
      sfx=[("kick", 2.6), ("groan", 2.8)], header="ВЕЧЕР ПЕРЕД ФИНАЛОМ"),
    B(ch("grechka", "sad", "night"),
      ("FG", "Пацаны... Я завтра не [смогу] играть.")),
    B(ch("nazar", "shock", "night"),
      ("FN", "Без капитана? В {финале}?")),
    B(ch("nazar", "shock", "night"), hold=1.8, pad=0.2, endcard="ЧТО БУДЕТ В ФИНАЛЕ?"),
]

PART3 = [
    B(("f_stadium", dict(crowd=True)),
      ("FK", "Финал Кубка города! Академия «Днепра» против... [«Муравейника»]!"),
      score=sc(0, 0, "0'"), chip="ФИНАЛ", sfx=[("crowd", 0.0), ("horn", 1.4)]),
    B(("f_bench", {}),
      ("FK", "Капитан Гречка — на скамейке. С перевязанной [ногой].")),
    B(ch("grechka", "determined", "pitch"),
      ("FG", "Ваня. Сегодня повязка — {твоя}.")),
    B(("f_lineup", dict(who="ivan_cap", role="НОВЫЙ КАПИТАН", name="ИВАН МАРЯНИЧЕНКО", num=7)),
      ("FI", "Я... я не [подведу]!")),
    B(pitch("kickoff"),
      ("FK", "Свисток! [Поехали]!"), score=sc(0, 0, "1'"), sfx=[("whistle", 0.1), ("kick", 1.2)]),
    B(pitch("dn_goal"),
      ("FK", "Двадцатая минута. Академия забивает. {Один} — ноль."), score=sc(1, 0, "20'"),
      sfx=[("kick", 0.6), ("net", 1.3), ("groan", 1.4)]),
    B(pitch("sprint"),
      ("FK", "Маряниченко! Убегает от двоих! Он быстрее [мяча]!"), score=sc(1, 0, "35'"),
      sfx=[("run", 0.1), ("crowd", 0.8)]),
    B(pitch("header"),
      ("FK", "Прострел... Черпак головой! Один — [один]!"), score=sc(1, 1, "36'"),
      sfx=[("kick", 0.5), ("net", 2.6), ("cheer", 2.7)]),
    B(pitch("foul"),
      ("FK", "Семидесятая минута. Фол на Гаврюшине! [Штрафной]!"), score=sc(1, 1, "70'"),
      sfx=[("whistle", 0.9), ("groan", 1.0)]),
    B(pitch("wall"),
      ("FK", "В стенке — четверо. Вратарь закрыл ближний [угол]."), score=sc(1, 1, "71'")),
    B(ch("artyom", "smirk"),
      ("FA", "Чуть-чуть [подкрутить]...")),
    B(pitch("freekick"),
      ("FK", "Удар! Мяч облетает стенку... {Гол}! Один — два!"), score=sc(1, 2, "71'"),
      sfx=[("kick", 0.3), ("net", 1.6), ("cheer", 1.7)]),
    B(pitch("dn_goal"),
      ("FK", "Но на восемьдесят девятой Академия сравнивает. Два — [два]."), score=sc(2, 2, "89'"),
      sfx=[("kick", 0.6), ("net", 1.3), ("groan", 1.4)]),
    B(("f_penalties", dict(stage=0)),
      ("FK", "Значит, серия [пенальти]."), sfx=[("drum", 0.1), ("whistle_long", 1.6)]),
    B(("f_penalties", dict(stage=1)),
      ("FK", "Четыре — четыре. Последний удар у [«Днепра»]...")),
    B(pitch("save"),
      ("FK", "Удар... Милов! Летит! {Сейв}!"), score=sc(2, 2, "ПЕН"), sfx=[("kick", 0.3), ("slowmo", 0.4), ("cheer", 2.2)]),
    B(pitch("pen_ivan"),
      ("FK", "Решающий удар. Капитан Маряниченко... {Гол}!"), score=sc(2, 2, "ПЕН"),
      sfx=[("kick", 1.0), ("net", 1.6), ("cheer", 1.7), ("horn", 2.0)]),
    B(pitch("celebrate6"),
      ("FALL", "Муравейник — [чемпион]!"), sfx=[("cheer", 0.0), ("drum", 0.3)]),
    B(ch("grechka", "laugh", "pitch"),
      ("FG", "Я же говорил. Муравьи поднимут любой [кубок]!")),
    B(("f_cup", dict(six=True)),
      ("FK", "А на ужин в «Муравейнике» снова была... {гречка}."), sfx=[("cheer", 0.2)]),
    B(("f_cup", dict(six=True, end=True)), hold=2.4, pad=0.2, endcard="ПРОДОЛЖЕНИЕ СЛЕДУЕТ?"),
]

PARTS[702] = PART2
PARTS[703] = PART3
CONFIG[702] = dict(CONFIG[701], name="dnepr_muraveynik_2")
CONFIG[703] = dict(CONFIG[701], name="dnepr_muraveynik_3_final")
