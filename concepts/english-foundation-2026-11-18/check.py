"""Check the vocabulary progression in plan.txt. Optionally pass another plan path."""
import argparse
import re
from pathlib import Path

CHAPTER = re.compile(r".+ · уроки (\d+)–(\d+)")
FORM_LABEL = "Формы знакомых глаголов: "
TENSE_NAME = re.compile(r"\b(?:Present|Past) (?:Perfect|Simple|Continuous)\b")
GRAMMAR_SUFFIX = re.compile(r"(?<!\w)-(?:s|ing|ed|ty|teen|th|ly|self|selves)\b")
WORD = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)*")
# Only one-word outputs are derived words. In "expensive → more expensive",
# "more" is a separate vocabulary entry.
SINGLE_WORD_PAIR = re.compile(r"\b([a-z]+) → ([a-z]+)\b(?![ \t]+[a-zA-Z])")
COMPARISON_STEPS = (
    ("big → bigger → the biggest", "good → better → the best", "bad → worse → the worst"),
    ("more expensive", "the most expensive"),
    ("as big as",),
)

# The plan names some forms in its rule titles instead of listing them as new words.
# Each row ties these spellings to the rule that teaches them and the required bases.
MODELS = {
    "после личного местоимения": {"am is are": "be"},
    "обычное множественное число": {
        "bags": "bag", "boxes": "box", "babies": "baby", "notes": "note",
        "years": "year", "girls": "girl", "ones": "one",
    },
    "big → bigger": {"bigger": "big", "better": "good", "worse": "bad"},
    "the biggest": {"biggest": "big", "best": "good", "worst": "bad"},
    "окончание глагола после": {
        "works": "work", "goes": "go", "does": "do", "wants": "want", "needs": "need",
        "smells": "smell", "feels": "feel",
    },
    "have и has": {"has": "have"},
    "present continuous": {"working": "work", "going": "go"},
    "у правильных глаголов появляется -ed": {"lived": "live"},
    "на -ty": {"sixty": "six"},
    "whose": {"yours": "your", "hers": "her", "ours": "our", "theirs": "their"},
    "как назвать владельца": {"girl's": "girl"},
    "неопределённого человека": {"someone": "some one", "anyone": "any one"},
    "формы на -self": {"himself": "him", "themselves": "them"},
    "на -th": {"fifth": "five", "ninth": "nine"},
}


def word_key(word):
    # Distinguish the month from the modal while ignoring incidental capitalization.
    return "May" if word == "May" else word.casefold()


def vocabulary_key(entry):
    head = entry.partition(" → ")[0].strip()
    if "(" not in head and ")" not in head:
        return word_key(head), None
    match = re.fullmatch(r"([^()]+?)\s+\(([^()—]+) — ([^()]+)\)", head)
    if not match or not all(part.strip() for part in match.groups()):
        raise ValueError(f"Ожидается «слово (часть речи — значение)»: {entry}")
    base, part, meaning = match.groups()
    return word_key(base.strip()), " ".join(f"{part} — {meaning}".casefold().split())


def lessons(source):
    end = previous = 0
    for block in re.split(r"\n\s*\n", source.strip())[1:]:
        if match := CHAPTER.fullmatch(block):
            first, last = map(int, match.groups())
            if previous != end or first != end + 1 or last < first:
                raise ValueError(f"Некорректные границы раздела: {block}")
            end = last
            continue
        lines = block.splitlines()
        match = re.fullmatch(r"(\d+)\. (.+)", lines[0])
        if not match or len(lines) not in (2, 3):
            raise ValueError(f"Некорректная запись урока: {lines[0]}")
        n = int(match[1])
        if n != previous + 1 or n > end:
            raise ValueError(f"Номер урока {n} вне ожидаемой последовательности")
        forms = []
        if len(lines) == 3:
            if not lines[2].startswith(FORM_LABEL):
                raise ValueError(f"Урок {n}: неизвестная строка {lines[2]}")
            forms = lines[2][len(FORM_LABEL):].split(", ")
        yield n, match[2], lines[1].split(", "), forms
        previous = n
    if previous == 0 or previous != end:
        raise ValueError("Не все уроки раздела присутствуют")


def check(path):
    plan = list(lessons(path.read_text(encoding="utf-8").replace("’", "'")))
    # Explicit productive pairs (e.g. careful → carefully) cost one entry for the base.
    derivations = {form: base for _, title, _, _ in plan
                   for base, form in SINGLE_WORD_PAIR.findall(title)}
    first_seen, known, models, errors = {}, set(), {}, []
    past_taught = participle_taught = False
    for number, title, entries, familiar in plan:
        def report(message):
            errors.append(f"Урок {number}: {message}")

        if not 9 <= len(entries) <= 12:
            report(f"{len(entries)} новых слов, ожидается 9–12")
        for item in familiar:
            base, arrow, _ = item.partition(" → ")
            if not arrow or word_key(base) not in first_seen:
                report(f"раньше не введена основа для «{item}»")
        keys = [vocabulary_key(item) for item in entries]
        bases = {base for base, _ in keys}
        for base, sense in keys:
            if not base:
                report("пустая словарная позиция")
            senses = first_seen.setdefault(base, {})
            if sense in senses:
                label = f"{base} ({sense})" if sense else base
                report(f"повтор «{label}» из урока {senses[sense]}")
            elif senses and (sense is None or None in senses):
                report(f"для разных употреблений «{base}» нужно указать значение в каждой записи")
            elif not senses and (base in known or (base in models and known.issuperset(models[base]))):
                report(f"«{base}» уже встречалось как форма знакомого слова")
            if base in derivations and (derivations[base] in known or derivations[base] in bases):
                report(f"«{base}» образуется от знакомого «{derivations[base]}»")
            senses.setdefault(sense, number)
        known.update(bases)
        title_lower = title.casefold()
        if "past simple" in title_lower and "-ed" in title_lower:
            past_taught = True
        if "пассив" in title_lower and "третья форма" in title_lower:
            participle_taught = True
        for item in entries + familiar:
            base, *columns = item.split(" → ")
            if columns and "особые формы множественного числа" not in title_lower:
                if not past_taught and not (base == "be" and columns == ["was/were"]):
                    report(f"«{item}» вводит форму прошедшего времени до её изучения")
                if len(columns) > 1 and not participle_taught:
                    report(f"«{item}» вводит третью форму до её изучения")
            for column in columns:
                known.update(word_key(word) for word in column.split("/"))

        for marker, families in MODELS.items():
            if marker in title.lower():
                for spellings, required in families.items():
                    models.update((s, required.split()) for s in spellings.split())
        for base, form in SINGLE_WORD_PAIR.findall(title):
            models[form] = [base]

        example = GRAMMAR_SUFFIX.sub("", TENSE_NAME.sub("", title))
        # Multiword lexemes must be introduced as a unit. 'May I' uses the modal.
        example = re.sub(r"\bMay(?= I\b)", "may", example)
        if re.search(r"\bno one\b", example, re.I):
            if "no one" not in known:
                report("«no one» отсутствует в изученной лексике")
            example = re.sub(r"\bno one\b", "", example, flags=re.I)
        for token in dict.fromkeys(WORD.findall(example)):
            key = word_key(token)
            if key not in known and (key not in models or not known.issuperset(models[key])):
                report(f"«{token}» в заголовке опережает словарь или разбор формы")

    # These are consecutive teaching steps, even when the whole group changes position.
    comparison_lessons = [
        next((n for n, title, _, _ in plan if all(form in title.casefold() for form in step)), None)
        for step in COMPARISON_STEPS
    ]
    start = comparison_lessons[0]
    if start is None or comparison_lessons != list(range(start, start + len(COMPARISON_STEPS))):
        errors.append("В каждом из первых двух уроков сравнения нужны обе степени, в следующем — равенство.")
    present_simple_titles = (
        set(WORD.findall(title.casefold())) for _, title, _, _ in plan if "present simple" in title.casefold()
    )
    if not any({"where", "when"} <= words and words & {"do", "does"} for words in present_simple_titles):
        errors.append("В теме вопросов Present Simple нужны вопросы с where и when перед do/does.")
    if errors:
        raise ValueError("\n".join(errors))
    count = sum(len(senses) for senses in first_seen.values())
    print(f"Проверено {len(plan)} уроков и {count} словарных позиций.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path, nargs="?", default=Path(__file__).with_name("plan.txt"))
    try:
        check(parser.parse_args().plan)
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
