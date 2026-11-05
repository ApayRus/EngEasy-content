"""Read the frozen draft; write only this folder's audit.json and audit.md."""

import csv
import hashlib
import json
import re
import subprocess
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
DRAFT = HERE.parent.parent
ROOT = DRAFT.parent.parent.parent
EXPECTED = {
    "course.json": "356f69e73e0e3c58acafabee7fbf8dabc19e8f6e186eb41d63a6e2746253a9c3",
    "word-bank.json": "af21e5458ec15e4c4c15e97cf41ddae19bef92b93dada7ec8cfc2359e13c4b5f",
    "course.html": "3f10ba22085410ac61764b4eb50a67ce236274064db520d4764dc6ed2d097a67",
}
SOURCES = [
    ("ngsl-1.2-stats.csv", "NGSL_12_stats.csv", "2098bab8955a120a9766c6282a51d7d578c6cb0a7d946600d2ffb73ba25a0b44"),
    ("ngsl-1.2-teaching.csv", "NGSL_12_lemmatized_for_teaching.csv", "b54e297244988237457e04f823aa8dca68e3d646938dc76d383e099f04cb7666"),
    ("ngsl-1.2-supplement.csv", "SUP_lemmatized.csv", "7bb4c76cbe43ae87240be4ac7ada370b9e1a0d9d631d8c4430138646965d03f6"),
]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def norm(text):
    return unicodedata.normalize("NFKC", text).replace("’", "'").strip().lower()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def rows(name):
    with (HERE / name).open(encoding="utf-8-sig", newline="") as source:
        return [row for row in csv.reader(source) if row and not row[0].strip().startswith("#")]


for name, expected in EXPECTED.items():
    assert digest(DRAFT / name) == expected, f"{name} changed; create a new dated audit instead of overwriting this snapshot"
sources = []
for local, remote, expected in SOURCES:
    assert digest(HERE / local) == expected, f"Changed source: {local}"
    sources.append({"file": local, "url": "https://www.newgeneralservicelist.com/s/" + remote, "sha256": expected})

course = read_json(DRAFT / "course.json")
editorial = read_json(HERE / "editorial.json")
probe_run = subprocess.run(["node", str(HERE / "probes.mjs")], capture_output=True, text=True, check=True)
probes = json.loads(probe_run.stdout)
assert probes["sourceHashes"] == EXPECTED
with (HERE / "ngsl-1.2-stats.csv").open(encoding="utf-8-sig", newline="") as source:
    ranked = {norm(row["Lemma"]): int(row["SFI Rank"]) for row in csv.DictReader(source)}
assert len(ranked) == 2809
aliases = defaultdict(set)
variants = defaultdict(set)
for row in rows("ngsl-1.2-teaching.csv"):
    lemma = norm(row[0])
    if lemma not in ranked:
        continue
    for cell in row:
        if cell.strip():
            aliases[norm(cell)].add(lemma)
            variants[lemma].add(norm(cell))
supplement_rows = rows("ngsl-1.2-supplement.csv")
assert len(supplement_rows) == 52
supplement = {norm(cell) for row in supplement_rows for cell in row if cell.strip()}


def lookup(word):
    key = norm(word)
    if key in ranked:
        return {"mode": "ranked-lemma", "lemma": key, "rank": ranked[key]}
    if key in aliases:
        candidates = sorted(aliases[key], key=lambda lemma: ranked[lemma])
        return {"mode": "teaching-variant", "lemma": candidates[0], "rank": ranked[candidates[0]], "candidates": candidates}
    return {"mode": "supplement-unranked" if key in supplement else "not-matched", "rank": None}


entries = []
lessons = []
for lesson, assessment in zip(course["lessons"], editorial["lessons"], strict=True):
    assert lesson["number"] == assessment["number"]
    matches = [{**word, **lookup(word["headword"])} for word in lesson["words"]]
    entries.extend({"number": lesson["number"], **match} for match in matches)
    lessons.append({"number": lesson["number"], "id": lesson["id"], "title": lesson["title"],
                    "words": matches, "newSenses": lesson.get("newSenses", []),
                    "contractions": lesson["contractions"], **assessment})
summary = Counter()
for entry in entries:
    rank = entry["rank"]
    bucket = ("rank-1-1000" if rank <= 1000 else "rank-1001-2000" if rank <= 2000 else "rank-2001-2809") if rank else entry["mode"]
    summary[bucket] += 1
assert sum(summary.values()) == len(entries) == 553
available = set(probes["earliestAvailableSpelling"])
missing = [{"lemma": lemma, "rank": rank} for lemma, rank in sorted(ranked.items(), key=lambda item: item[1])
           if rank <= 1000 and lemma not in available and not (variants[lemma] & available)]
shortlist = ["from", "about", "put", "thing", "place", "up", "down", "out", "back", "young", "family",
             "food", "bread", "milk", "tea", "coffee", "park", "shop", "street", "city", "office", "English",
             "word", "message", "TV", "film", "hungry", "full", "empty", "light", "dark", "soft", "button", "head", "hand"]
candidates = [{"headword": word, **lookup(word), "firstAvailableSpelling": probes["earliestAvailableSpelling"].get(norm(word))}
              for word in shortlist]

# This is a secondary, literal corpus check, not a lemmatised frequency list.
cartoons = sorted((ROOT / "content/pages/3-cartoons/1-peppa-pig").glob("*/en.txt"))
tokens = Counter()
for path in cartoons:
    tokens.update(re.findall(r"[a-z]+(?:'[a-z]+)*", norm(path.read_text(encoding="utf-8"))))
peppa = {"files": len(cartoons), "tokens": sum(tokens.values()),
         "method": "Exact case-insensitive single-word spellings, including narration and names; no lemmatisation or general-language rank.",
         "candidates": {word: tokens[norm(word)] for word in shortlist}}
assert len(cartoons) == 199
report = {
    "date": editorial["date"], "scope": editorial["scope"], "verdict": editorial["verdict"],
    "sourceHashes": EXPECTED, "ngsl": {"version": "1.2 (2023)", "rankedLemmas": len(ranked),
        "supplementRows": len(supplement_rows), "sources": sources,
        "attribution": "Browne, C., Culligan, B., and Phillips, J.; New General Service List Project",
        "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "page": "https://www.newgeneralservicelist.com/new-general-service-list",
        "entryBuckets": dict(summary), "distinctMatchedRankedLemmas": len({e["lemma"] for e in entries if e["rank"]}),
        "limitations": "Ranks belong to NGSL modified lemmas, not our individual word senses or parts of speech. Positions matched in our word list are not text coverage. Unmatched words are not necessarily rare.",
        "missingTop1000Candidates": missing, "editorialShortlist": candidates},
    "formalChecks": probes, "peppaLiteralCheck": peppa, "priorities": editorial["priorities"], "lessons": lessons,
}
lines = [
    "# Ревизия словаря: 55 уроков", "", "1 ноября 2026 года. Редакторская проверка перед созданием уроков.", "",
    "## Вывод", "",
    "Каркас курса жизнеспособен: большинство наборов позволяет строить естественные фразы на накопленном материале. Переписывать 55 правил заново не нужно. Но перед массовой генерацией я рекомендую один согласованный проход по словарю: закрыть несколько базовых пробелов, перенести опоры для действий и уточнить учёт производных. Это не утверждённая замена плана.", "",
    "Рабочие уроки, лексемы, теории, course.json, word-bank.json и course.html не менялись. В этой папке — только аудит. Диагностические фразы ниже не являются готовыми упражнениями.", "",
    "## Что проверено", "",
    "- Все 55 сочетаний «правило + новые слова», с учётом накопленного словаря, форм и заявленных функций.",
    "- Уникальность и доступность в существующих 174 опорных фразах: ошибок штатной проверки нет.",
    "- Ещё по две диагностические фразы на каждый урок: все 110 проходят тот же проверяющий код на копии плана в памяти.",
    "- Частотность по официальным CSV NGSL 1.2; британские варианты и местоименные формы сопоставлены по файлу для преподавания, а не самодельным удалением окончаний.",
    "- Резерв, поздние словарные опоры, открытие неправильных форм и категории для будущего переноса в рабочий курс.",
    "- Дополнительно: буквальные вхождения выбранных слов в 199 местных английских текстах Пеппы. Это не рейтинг всей разговорной речи.", "",
    "Проверяющий код допускает написания, но не разбирает произвольную грамматику и значения. Две хорошие фразы не доказывают, что из набора получатся сто разнообразных строк. Оценка естественности и приоритетов ниже — редакторское суждение, а не результат испытания на учениках.", "",
    "## До генерации", "",
    "### 1. Добавить базовые соединительные слова и функции", "",
    "В назначенном словаре совсем нет from, about, put и самостоятельного thing. Of впервые появляется в 38-м, for — в 40-м. Это ограничивает не редкие обороты, а обычные a cup of water, This is for you, talk about the book, from school. Не нужно выносить каждое слово в отдельный урок: им достаточно подходящего места среди новых слов и явного первого употребления.", "",
    "Разумные места для рассмотрения: from — место/направление; of — ёмкости и количество; for — получатель/назначение; about — talk / ask; put — действия с предметами. Направление с to нужно разрешить рядом с go / come, а не только в 41-м. При переносе проверяются оба урока и все следующие примеры; это пока предложения, а не готовая перестановка.", "",
    "### 2. Раньше дать ресурс для частых действий", "",
    "Eat / drink вводятся в 19-м, cook — в 21-м; уже доступны apple / egg / fish / water. Это рабочая опора, не отсутствие еды вообще. Однако food / bread / milk появятся только в 45-м, tea / coffee в плане отсутствуют. Более широкий набор разнообразит действия и повседневные ситуации. Перенести часть такой лексики ближе к этим действиям; не обязательно делать весь урок тематическим.", "",
    "Аналогично go / come / travel выиграют от нескольких park / shop / street / city / office, learn / speak — от English, watch — от TV или film. Не нужны все перечисленные слова сразу: выбираем те, которые разблокируют больше хороших фраз.", "",
    "### 3. Сблизить действие и естественный объект", "",
    "В 29-м есть press / hurt, но button находится в 48-м, head / hand — в 55-м. При этом для hurt уже есть foot / tooth из 6-го, а drop / push / pull применимы к прежним вещам: урок не заблокирован. Для press можно раньше дать button либо явно открыть у key значение «клавиша»; для более широкого повторения полезны ранние hand / head. Не придумывать странные объекты вместо естественных опор.", "",
    "### 4. Разгрузить несколько узких наборов", "",
    "Десять профессий в 49-м и десять бытовых предметов в 53-м не обязательны для принадлежности: знакомых людей и вещей уже много. Эти уроки дают удобные слоты для обмена приоритетами. Не удалять всё тематическое и не вводить незнакомые продукты ради частотной таблицы; просто не выбирать shampoo или очередную профессию раньше отсутствующего базового слова только ради единства темы.", "",
    "В 46-м большинство признаков применимо, но full / empty / light / dark / soft в быту часто раскроют too / enough легче, чем равномерная серия round / straight / flat. Black / white / colour и части дня тоже имеют больше отдачи раньше. Это улучшения приоритета, не ошибки английского.", "",
    "### 5. Согласовать алгоритм и счётчик", "",
    "В числительных уже правильно отделены запоминаемые исключения и производные. В 25-м someone / anything и другие пока представлены как десять целых новых слов, а somewhere остаётся в резерве. Само по себе изучение целых слов допустимо. Но если урок объясняет алгоритм составления, нужно явно открыть компоненты и значения, перечислить предсказуемые результаты и исключения и не считать выводимые формы заново. Нельзя объявить все десять производными задним числом, когда every / thing / body и функции компонентов ещё не открыты.", "",
    "В резерве есть два ясных совпадения: honestly / normally уже выводятся после 52-го из honest / normal. Ещё четыре написания совпадают с доступными формами: building / meaning / meeting / worried. Их нельзя автоматически удалить: существительное building («здание») не равно building как форме действия, а новое значение требует явного введения. Текущая резервная проверка сравнивает основы и числительные, а не все сочетания написания и функции.", "",
    "### 6. Не прятать новый материал за разрешённым написанием", "",
    "Slow в 34-м дан как прилагательное, тогда как slowly открывается лишь в 52-м. Слово slow не разрешает молча вводить walk slowly. Open / clean как признаки отмечены только в 48-м; раннее знакомство с глаголом не даёт автоматически The door is open / The cup is clean. Сходным образом to-получатель не заменяет to-направление. Эти функции стоит открыть там, где они впервые действительно нужны.", "",
    "В 31-м to ошибочно подписано infinitiveMarker, хотя в первом контексте Give it to me это предлог перед получателем. Either / neither в кратком согласии требуют подходящей функции; next в next week не надо сводить к adverb. Перед переносом есть и техническая задача: категории черновика construction / degreeWord / determiner / infinitiveMarker / particle не совпадают с текущими папками лексем. Нужна явная схема преобразования, не слепое копирование {new|partOfSpeech}.", "",
    "## Скрытая нагрузка формами", "",
    "Число новых основ не равно всей новой памяти ученика. В 27-м кроме новых глаголов реестр открывает прошлые формы многих старых, например eat → ate, drink → drank, know → knew, write → wrote. В 38-м он аналогично открывает третьи формы, например eaten / written / taken / given. Это лексические исключения, а не результаты продуктивного правила для ученика.", "",
    "В 27-м это 22 новых написания от прежних глаголов, включая явно объявленные was / were; в 38-м — ещё 21. Новые глагольные основы текущих уроков в эти числа не входят. Перечни сохранены в audit.json. При написании урока надо явно решить, какие формы учим здесь и какие пока не используем, и оценить общий объём. Глобальное разрешение формы в тесте не является доказательством её запоминания. Новые произношения при одинаковом написании, например read, это сравнение строк тоже не измеряет.", "",
    "## Частотная сверка", "",
    "Источник: [New General Service List 1.2](https://www.newgeneralservicelist.com/new-general-service-list), 2809 ранжированных модифицированных лемм и отдельное дополнение из 52 строк без рангов. Британские варианты учитываются, например favourite → favorite и neighbour → neighbor.", "",
    "| Позиции нашего списка | Количество |", "| --- | ---: |",
    f"| Сопоставлены с рангами 1–1000 | {summary['rank-1-1000']} |",
    f"| Сопоставлены с рангами 1001–2000 | {summary['rank-1001-2000']} |",
    f"| Сопоставлены с рангами 2001–2809 | {summary['rank-2001-2809']} |",
    f"| Дополнение без рангов | {summary['supplement-unranked']} |",
    f"| Не сопоставлены | {summary['not-matched']} |", "",
    f"Таким образом, {summary['rank-1-1000']} из {len(entries)} позиций ({summary['rank-1-1000']/len(entries):.1%}) связаны с первой тысячей. Это не процент покрытия текстов. {sum(1 for e in entries if e['rank'])} совпадений соответствуют {report['ngsl']['distinctMatchedRankedLemmas']} разным ранжированным леммам: местоименные формы частично сгруппированы. Ранг такой группы нельзя выдавать за индивидуальную частоту my или me. Ранжирование не разделяет все наши части речи и значения.", "",
    "Низкий ранг не повод убирать shelf / knife / sheep: они показывают нужные модели и исключения. Не сопоставленное apple тоже не становится ненужным. Частотность — один фильтр наряду с продуктивностью и смыслом.", "",
    "### Кандидаты для обмена приоритетами", "",
    "Таблица не является утверждённым новым списком. Указано первое доступное написание; знание конкретной функции проверяется отдельно. Вхождения Пеппы — только точная форма, без суммирования plurals / past / -ing.", "",
    "| Слово | Ранг NGSL | Первое написание в плане | Точная форма в Пеппе |", "| --- | ---: | ---: | ---: |",
]
for candidate in candidates:
    word = candidate["headword"]
    rank = candidate["rank"] or ("дополнение" if candidate["mode"] == "supplement-unranked" else "не найдено")
    lines.append(f"| {word} | {rank} | {candidate['firstAvailableSpelling'] or 'нет'} | {peppa['candidates'][word]} |")
lines += ["", "## Все 55 уроков", "", "«Сохранить» — набор работает. «Уточнить» — сохранить идею, рассмотреть локальные переносы/функции. «Усилить» — сначала решить указанный словарный стык. Это не баллы качества и не предписание заменить все отмеченные слова.", ""]
labels = {"keep": "Сохранить", "tune": "Уточнить", "revise": "Усилить"}
for lesson in lessons:
    lines += [f"### {lesson['number']}. {lesson['title']}", "",
              "Новые позиции: **" + ", ".join(word["headword"] for word in lesson["words"]) + "**.", "",
              f"**{labels[lesson['status']]}.** {lesson['note']}", ""]
    lines += ["- " + sentence for sentence in lesson["probes"]]
    lines.append("")
lines += ["## Проверка и воспроизведение", "",
          "Запуск из корня проекта:", "", "```bash",
          "python3 content/concepts/english-algorithms-draft/audit/2026-11-01/run_audit.py",
          "node content/concepts/english-algorithms-draft/check.mjs --self-test --check-generated",
          "```", "",
          "Первый скрипт читает курс и неизменённые локальные копии NGSL, проверяет контрольные суммы, запускает 110 проб на копии курса в памяти и записывает только audit.json / audit.md в этой папке. Это снимок текущей редакции: после изменения плана нужен новый аудит, а не незаметная перезапись старого отчёта.", "",
          "Частотные CSV: Browne, C., Culligan, B., Phillips, J., New General Service List Project, NGSL 1.2. Лицензия [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Исходные URL и SHA-256 сохранены в audit.json; лицензия источника не подменяет лицензию всего проекта.", "",
          "## Граница готовности", "",
          "После согласованной правки базовых опор, функций и учёта производных можно создавать уроки последовательно. Для каждого сначала основной слой и словарь, проверка доступных слов, смысловая редактура и одобрение; затем дополнительные слои. Не генерировать все полные уроки заранее на неподтверждённом словаре. Полная сборка приложения в этой ревизии не запускалась.", ""]
(HERE / "audit.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(HERE / "audit.md").write_text("\n".join(lines), encoding="utf-8")
assert all(digest(DRAFT / name) == expected for name, expected in EXPECTED.items())
print(json.dumps({"lessons": len(lessons), "entries": len(entries), "frequency": dict(summary),
                  "diagnosticProbes": probes["diagnostic"], "reserveOverlaps": probes["reserveOverlaps"],
                  "unlocks": [{"number": item["number"], "newSpellingsFromEarlierVerbs": sum(len(w["forms"]) for w in item["previouslyIntroducedVerbs"])}
                              for item in probes["irregularFormUnlocks"]],
                  "planUnchanged": True, "outputs": ["audit.md", "audit.json"]}, ensure_ascii=False, indent=2))
