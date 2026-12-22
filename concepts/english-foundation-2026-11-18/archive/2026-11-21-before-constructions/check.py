"""Check the vocabulary progression in plan.txt. Optionally pass another plan path."""
import argparse
import re
from pathlib import Path

CHAPTER = re.compile(r".+ · уроки (\d+)–(\d+)")
FORM_LABEL = "Формы знакомых глаголов: "
TENSE_NAME = re.compile(r"\b(?:Present|Past) (?:Perfect|Simple|Continuous)\b")
GRAMMAR_SUFFIX = re.compile(r"(?<!\w)-(?:s|ing|ed|ty|teen|th|ly|self|selves)\b")
WORD = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)*")
COMPARISON_EXAMPLES = ("bigger than", "the biggest", "more expensive than", "the most expensive", "as big as")

# The plan names some forms in its rule titles instead of listing them as new words.
# Each row ties these spellings to the rule that teaches them and the required bases.
MODELS = {
    "после личного местоимения": {"am is are": "be"},
    "обычное множественное число": {
        "bags": "bag", "boxes": "box", "babies": "baby", "notes": "note",
        "years": "year", "girls": "girl", "ones": "one",
    },
    "bigger than": {"bigger": "big", "better": "good", "worse": "bad"},
    "the biggest": {"biggest": "big", "best": "good", "worst": "bad"},
    "окончание глагола после": {
        "works": "work", "goes": "go", "does": "do", "smells": "smell", "feels": "feel",
    },
    "have и has": {"has": "have"},
    "present continuous — что происходит": {"working": "work", "going": "go"},
    "у правильных глаголов появляется -ed": {"lived": "live"},
    "на -ty": {"sixty": "six"},
    "ответ на whose": {"yours": "your", "hers": "her", "ours": "our", "theirs": "their"},
    "как назвать владельца": {"girl's": "girl"},
    "неопределённого человека": {"someone": "some one", "anyone": "any one"},
    "формы на -self": {"himself": "him", "themselves": "them"},
    "на -th": {"fifth": "five", "ninth": "nine"},
}


def word_key(word):
    # Distinguish the month from the modal while ignoring incidental capitalization.
    return "May" if word == "May" else word.casefold()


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
                   for base, form in re.findall(r"([a-z]+) → ([a-z]+)", title)}
    first_seen, known, models, errors = {}, set(), {}, []
    for number, title, entries, familiar in plan:
        def report(message):
            errors.append(f"Урок {number}: {message}")

        if not 9 <= len(entries) <= 12:
            report(f"{len(entries)} новых слов, ожидается 9–12")
        for item in familiar:
            base, arrow, _ = item.partition(" → ")
            if not arrow or word_key(base) not in first_seen:
                report(f"раньше не введена основа для «{item}»")
        bases = [word_key(item.split(" → ")[0]) for item in entries]
        for base in bases:
            if not base:
                report("пустая словарная позиция")
            if base in first_seen:
                report(f"повтор «{base}» из урока {first_seen[base]}")
            elif base in known or (base in models and known.issuperset(models[base])):
                report(f"«{base}» уже встречалось как форма знакомого слова")
            if base in derivations and (derivations[base] in known or derivations[base] in bases):
                report(f"«{base}» образуется от знакомого «{derivations[base]}»")
            first_seen.setdefault(base, number)
        known.update(bases)
        for item in entries + familiar:
            for column in item.split(" → ")[1:]:
                known.update(word_key(word) for word in column.split("/"))

        for marker, families in MODELS.items():
            if marker in title.lower():
                for spellings, required in families.items():
                    models.update((s, required.split()) for s in spellings.split())
        for base, form in re.findall(r"([a-z]+) → ([a-z]+)", title):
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
        next((n for n, title, _, _ in plan if example in title.casefold()), None)
        for example in COMPARISON_EXAMPLES
    ]
    start = comparison_lessons[0]
    if start is None or comparison_lessons != list(range(start, start + len(COMPARISON_EXAMPLES))):
        errors.append("Уроки сравнения должны идти подряд: " + " → ".join(COMPARISON_EXAMPLES))
    if errors:
        raise ValueError("\n".join(errors))
    print(f"Проверено {len(plan)} уроков и {len(first_seen)} словарных позиций.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path, nargs="?", default=Path(__file__).with_name("plan.txt"))
    try:
        check(parser.parse_args().plan)
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
