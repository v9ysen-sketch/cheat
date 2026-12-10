"""«Жар-птиця. Моє продовження» — a continuation of Iryna Zhylenko's poem (id 801), in Ukrainian.

Voices (all Silero UA 'mykyta', pitched): UN narrator, UF the Firebird, UG the old crow, US the neighbour-sorceress.
"""
from script import B, CONFIG, PARTS
from voice import VOICES

Y, R, O, BL = "yellow", "red", "orange", "blue"

VOICES.update({
    "UN": ("mykyta", 0.97, (), 0, "dry"),
    "UF": ("mykyta", 1.0, (), 420, "dry"),
    "UG": ("mykyta", 0.92, (), -260, "old"),
    "US": ("mykyta", 0.95, (), 260, "dry"),
})

FAIRY = [
    B(("u_title", {}),
      ("UN", "Пам'ятаєте Жар-птицю, яка застудилася взимку? Ось що було [далі]."), pad=0.6),
    B(("u_room", dict(state="bed")),
      ("UN", "Цілий тиждень Жар-птиця лежала в ліжку. Пила гаряче молоко, клювала родзинки і читала [«Барвінок»].")),
    B(("u_room", dict(state="thermo", witch=True)),
      ("UN", "А в суботу сусідка-чарівниця подивилася на градусник... і [усміхнулася].")),
    B(("u_char", dict(who="witch", expr="laugh")),
      ("US", "Тридцять шість і шість! Ти [здорова], моя золота!")),
    B(("u_char", dict(who="firebird", expr="happy")),
      ("UF", "Нарешті! Я так скучила за [небом]!")),
    B(("u_window", {}),
      ("UN", "Чарівниця сама відчинила вікно. Бо справжнього друга не тримають у {клітці}.")),
    B(("u_city", {}),
      ("UN", "Жар-птиця злетіла над засніженим містом. І в кожному вікні засвітилося маленьке [сонечко].")),
    B(("u_people", {}),
      ("UN", "Діти показували пальцями в небо. А дорослі знову [усміхалися].")),
    B(("u_crows", dict(state="grumble")),
      ("UN", "Тільки на старому даху сиділи гави. І найстаріша — та, що звала себе [Павою].")),
    B(("u_char", dict(who="crow", expr="angry")),
      ("UG", "Кар-р-р! Знову вона! Яскр-р-рава! {Нескр-р-ромна}!")),
    B(("u_crows", dict(state="storm")),
      ("UN", "А вночі вдарив лютий мороз. Завірюха замела дах, і гави почали [мерзнути].")),
    B(("u_crows", dict(state="frozen")),
      ("UN", "Стара гава так замерзла, що не могла навіть [каркнути].")),
    B(("u_crows", dict(state="warm")),
      ("UN", "І тоді прилетіла Жар-птиця. Вона розкрила крила — і всім гавам стало {тепло}.")),
    B(("u_char", dict(who="crow", expr="sad")),
      ("UG", "Кар... Ти врятувала нас? А ми ж тебе [сварили]...")),
    B(("u_char", dict(who="firebird", expr="kind")),
      ("UF", "Нічого. Яскравим теж буває холодно. А тепла вистачить на [всіх].")),
    B(("u_crows", dict(state="feather")),
      ("UN", "Відтоді в старої гави світиться одне золоте пір'ячко. Маленьке. Але дуже {тепле}.")),
    B(("u_newyear", {}),
      ("UN", "А на Новий рік Жар-птиця сіла на найвищу ялинку міста — замість [зірки]."), sfx=[("cheer", 0.3)]),
    B(("u_newyear", dict(crows=True)),
      ("UN", "А нижче, на гілках, сиділи гави. І теж співали колядку. Щоправда, по-[гав'ячому]."), sfx=[("bells", 0.2)]),
    B(("u_moral", {}),
      ("UN", "Бути яскравим — не соромно. А бути добрим — ще [краще]."), pad=0.4),
    B(("u_moral", dict(end=True)), hold=2.2, pad=0.2, endcard="КІНЕЦЬ"),
]

PARTS[801] = FAIRY
CONFIG[801] = dict(name="zhar_ptytsia_prodovzhennia", speed=1.0, pad_scale=0.6, music="fairy")


# ================================================================== book trailer (id 802)

VOICES.update({
    "UT": ("mykyta", 0.9, (), -120, "cold"),   # trailer narrator
})

TRAILER = [
    B(("u_black", {}), ("UT", "За віршем Ірини Жиленко."), card="ІРИНА ЖИЛЕНКО\n«ЖАР-ПТИЦЯ»", card_y=1300,
      sfx=[("braam", 0.1)], pad=0.6),
    B(("u_room", dict(state="bed")), ("UT", "Цієї зими Жар-птиця захворіла."), card="ЦІЄЇ ЗИМИ\nЖАР-ПТИЦЯ ЗАХВОРІЛА"),
    B(("u_room", dict(state="thermo", witch=True)), ("UT", "Але добра чарівниця її вилікувала."),
      card="АЛЕ ДОБРА ЧАРІВНИЦЯ\nЇЇ ВИЛІКУВАЛА"),
    B(("u_window", {}), ("UT", "І тепер... вона знову злетить."), card="І ТЕПЕР ВОНА\nЗНОВУ ЗЛЕТИТЬ",
      sfx=[("braam", 0.0)], pad=0.6),
    B(("u_city", {}), ("UT", "Над засніженим містом."), card="НАД ЗАСНІЖЕНИМ МІСТОМ"),
    B(("u_crows", dict(state="grumble")), ("UT", "Та не всі радітимуть її світлу."),
      card="ТА НЕ ВСІ РАДІТИМУТЬ\nЇЇ СВІТЛУ"),
    B(("u_char", dict(who="crow", expr="angry")), ("UG", "Кар-р-р! Яскр-р-рава!"), pad=0.3),
    B(("u_crows", dict(state="storm")), ("UT", "Прийде лютий мороз."), card="ПРИЙДЕ ЛЮТИЙ МОРОЗ",
      sfx=[("braam", 0.0)]),
    B(("u_crows", dict(state="frozen")), ("UT", "І тим, хто її сварив, знадобиться тепло."),
      card="І ТИМ, ХТО ЇЇ СВАРИВ,\nЗНАДОБИТЬСЯ ТЕПЛО"),
    B(("u_char", dict(who="firebird", expr="kind")), ("UF", "Тепла вистачить на всіх."), pad=0.4),
    B(("u_crows", dict(state="warm")), ("UT", "Чи вистачить у неї доброти?"), card="ЧИ ВИСТАЧИТЬ\nУ НЕЇ ДОБРОТИ?",
      sfx=[("braam", 0.0)], pad=0.6),
    B(("u_newyear", dict(crows=True)), ("UT", "Найтепліша історія цієї зими."), card="НАЙТЕПЛІША ІСТОРІЯ\nЦІЄЇ ЗИМИ",
      sfx=[("bells", 0.2)]),
    B(("u_title", {}), ("UT", "Жар-птиця. Моє продовження."), sfx=[("braam", 0.0), ("bells", 0.6)], pad=0.5),
    B(("u_title", {}), ("UT", "Читай. Мрій. Вигадуй."), card="ЧИТАЙ. МРІЙ. ВИГАДУЙ.", card_y=1500, hold=1.6),
]

PARTS[802] = TRAILER
CONFIG[802] = dict(name="zhar_ptytsia_buktreiler", speed=1.0, pad_scale=0.8, music="trailer", captions=False)


# ================================================================== series-style version (id 803)

def _h(place=None, meter=None, meter_to=None, count=None):
    return dict(place=place, meter=meter, meter_to=meter_to, count=count)


_K = "КВАРТИРА ЧАРІВНИЦІ"
_D = "СТАРИЙ ДАХ"
SERIES_HUD = [
    None,
    _h(f"ПОНЕДІЛОК · {_K}", 30, None, "РОДЗИНОК З'ЇДЕНО: 47"),
    _h(f"СУБОТА · {_K}", 30, 80, "ТЕМПЕРАТУРА: 36,6°"),
    _h(f"СУБОТА · {_K}", 80, None, "ЧАРІВНИЦЬ, ЯКІ РАДІЮТЬ: 1"),
    _h(f"СУБОТА · {_K}", 80, 100, "СУМУ ЗА НЕБОМ: 100%"),
    _h("СУБОТА · 18:00", 100, None, "ЗАЧИНЕНИХ КЛІТОК: 0"),
    _h("18:05 · НЕБО НАД МІСТОМ", 100, None, "ВІКОН ЗАСВІТИЛОСЯ: 1000+"),
    _h("18:05 · ВУЛИЦЯ", 100, None, "УСМІШОК: НЕ ПОРАХУВАТИ"),
    _h(f"18:10 · {_D}", 100, None, "ГАВ НА ДАХУ: 5"),
    _h(f"18:10 · {_D}", 100, None, "ОЧЕЙ У СТАРОЇ ГАВИ: 1"),
    _h(f"03:00 · {_D}", 100, None, "МОРОЗ: −25°"),
    _h(f"03:10 · {_D}", 100, None, "ГАВ ЗАМЕРЗЛО: 5"),
    _h(f"03:12 · {_D}", 100, 60, "ГАВ ВРЯТОВАНО: 5"),
    _h(f"03:13 · {_D}", 60, None, "СОРОМНО СТАРІЙ ГАВІ: 100%"),
    _h(f"03:13 · {_D}", 60, None, "ТЕПЛА: ВИСТАЧИТЬ НА ВСІХ"),
    _h(f"РАНОК · {_D}", 60, None, "ЗОЛОТИХ ПІР'ЇНОК У ГАВИ: 1"),
    _h("31 ГРУДНЯ · 23:59", 60, 100, "ЗІРОК НА ЯЛИНЦІ: 1"),
    _h("1 СІЧНЯ · 00:01", 100, None, "КОЛЯДОК ПО-ГАВ'ЯЧОМУ: 1"),
    None,
]

SERIES = []
for i, beat in enumerate(FAIRY[:-1]):
    nb = dict(beat)
    nb["hud"] = SERIES_HUD[i]
    if i == 0:
        nb["shot"] = ("u_title", dict(sub="СЕРІЯ 1 · ОДУЖАННЯ"))
    SERIES.append(nb)
SERIES.append(B(("u_moral", dict(end=True)), hold=1.8, pad=0.2, endcard="ПРОДОВЖЕННЯ БУДЕ..."))
SERIES.append(B(("u_poll", {}), hold=3.2, pad=0.2))

PARTS[803] = SERIES
CONFIG[803] = dict(name="zhar_ptytsia_serial", speed=1.04, pad_scale=0.5, music="fairy", captions="phrase",
                   caption_y=330)


# ================================================================== the same series episode voiced by the user (id 804)

PARTS[804] = SERIES
CONFIG[804] = dict(CONFIG[803], name="zhar_ptytsia_serial_golos", external="ext/jessica_803.mp3", lang="uk")
