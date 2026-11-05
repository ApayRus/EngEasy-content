# Ревизия словаря: 55 уроков

1 ноября 2026 года. Редакторская проверка перед созданием уроков.

## Вывод

Каркас курса жизнеспособен: большинство наборов позволяет строить естественные фразы на накопленном материале. Переписывать 55 правил заново не нужно. Но перед массовой генерацией я рекомендую один согласованный проход по словарю: закрыть несколько базовых пробелов, перенести опоры для действий и уточнить учёт производных. Это не утверждённая замена плана.

Рабочие уроки, лексемы, теории, course.json, word-bank.json и course.html не менялись. В этой папке — только аудит. Диагностические фразы ниже не являются готовыми упражнениями.

## Что проверено

- Все 55 сочетаний «правило + новые слова», с учётом накопленного словаря, форм и заявленных функций.
- Уникальность и доступность в существующих 174 опорных фразах: ошибок штатной проверки нет.
- Ещё по две диагностические фразы на каждый урок: все 110 проходят тот же проверяющий код на копии плана в памяти.
- Частотность по официальным CSV NGSL 1.2; британские варианты и местоименные формы сопоставлены по файлу для преподавания, а не самодельным удалением окончаний.
- Резерв, поздние словарные опоры, открытие неправильных форм и категории для будущего переноса в рабочий курс.
- Дополнительно: буквальные вхождения выбранных слов в 199 местных английских текстах Пеппы. Это не рейтинг всей разговорной речи.

Проверяющий код допускает написания, но не разбирает произвольную грамматику и значения. Две хорошие фразы не доказывают, что из набора получатся сто разнообразных строк. Оценка естественности и приоритетов ниже — редакторское суждение, а не результат испытания на учениках.

## До генерации

### 1. Добавить базовые соединительные слова и функции

В назначенном словаре совсем нет from, about, put и самостоятельного thing. Of впервые появляется в 38-м, for — в 40-м. Это ограничивает не редкие обороты, а обычные a cup of water, This is for you, talk about the book, from school. Не нужно выносить каждое слово в отдельный урок: им достаточно подходящего места среди новых слов и явного первого употребления.

Разумные места для рассмотрения: from — место/направление; of — ёмкости и количество; for — получатель/назначение; about — talk / ask; put — действия с предметами. Направление с to нужно разрешить рядом с go / come, а не только в 41-м. При переносе проверяются оба урока и все следующие примеры; это пока предложения, а не готовая перестановка.

### 2. Раньше дать ресурс для частых действий

Eat / drink вводятся в 19-м, cook — в 21-м; уже доступны apple / egg / fish / water. Это рабочая опора, не отсутствие еды вообще. Однако food / bread / milk появятся только в 45-м, tea / coffee в плане отсутствуют. Более широкий набор разнообразит действия и повседневные ситуации. Перенести часть такой лексики ближе к этим действиям; не обязательно делать весь урок тематическим.

Аналогично go / come / travel выиграют от нескольких park / shop / street / city / office, learn / speak — от English, watch — от TV или film. Не нужны все перечисленные слова сразу: выбираем те, которые разблокируют больше хороших фраз.

### 3. Сблизить действие и естественный объект

В 29-м есть press / hurt, но button находится в 48-м, head / hand — в 55-м. При этом для hurt уже есть foot / tooth из 6-го, а drop / push / pull применимы к прежним вещам: урок не заблокирован. Для press можно раньше дать button либо явно открыть у key значение «клавиша»; для более широкого повторения полезны ранние hand / head. Не придумывать странные объекты вместо естественных опор.

### 4. Разгрузить несколько узких наборов

Десять профессий в 49-м и десять бытовых предметов в 53-м не обязательны для принадлежности: знакомых людей и вещей уже много. Эти уроки дают удобные слоты для обмена приоритетами. Не удалять всё тематическое и не вводить незнакомые продукты ради частотной таблицы; просто не выбирать shampoo или очередную профессию раньше отсутствующего базового слова только ради единства темы.

В 46-м большинство признаков применимо, но full / empty / light / dark / soft в быту часто раскроют too / enough легче, чем равномерная серия round / straight / flat. Black / white / colour и части дня тоже имеют больше отдачи раньше. Это улучшения приоритета, не ошибки английского.

### 5. Согласовать алгоритм и счётчик

В числительных уже правильно отделены запоминаемые исключения и производные. В 25-м someone / anything и другие пока представлены как десять целых новых слов, а somewhere остаётся в резерве. Само по себе изучение целых слов допустимо. Но если урок объясняет алгоритм составления, нужно явно открыть компоненты и значения, перечислить предсказуемые результаты и исключения и не считать выводимые формы заново. Нельзя объявить все десять производными задним числом, когда every / thing / body и функции компонентов ещё не открыты.

В резерве есть два ясных совпадения: honestly / normally уже выводятся после 52-го из honest / normal. Ещё четыре написания совпадают с доступными формами: building / meaning / meeting / worried. Их нельзя автоматически удалить: существительное building («здание») не равно building как форме действия, а новое значение требует явного введения. Текущая резервная проверка сравнивает основы и числительные, а не все сочетания написания и функции.

### 6. Не прятать новый материал за разрешённым написанием

Slow в 34-м дан как прилагательное, тогда как slowly открывается лишь в 52-м. Слово slow не разрешает молча вводить walk slowly. Open / clean как признаки отмечены только в 48-м; раннее знакомство с глаголом не даёт автоматически The door is open / The cup is clean. Сходным образом to-получатель не заменяет to-направление. Эти функции стоит открыть там, где они впервые действительно нужны.

В 31-м to ошибочно подписано infinitiveMarker, хотя в первом контексте Give it to me это предлог перед получателем. Either / neither в кратком согласии требуют подходящей функции; next в next week не надо сводить к adverb. Перед переносом есть и техническая задача: категории черновика construction / degreeWord / determiner / infinitiveMarker / particle не совпадают с текущими папками лексем. Нужна явная схема преобразования, не слепое копирование {new|partOfSpeech}.

## Скрытая нагрузка формами

Число новых основ не равно всей новой памяти ученика. В 27-м кроме новых глаголов реестр открывает прошлые формы многих старых, например eat → ate, drink → drank, know → knew, write → wrote. В 38-м он аналогично открывает третьи формы, например eaten / written / taken / given. Это лексические исключения, а не результаты продуктивного правила для ученика.

В 27-м это 22 новых написания от прежних глаголов, включая явно объявленные was / were; в 38-м — ещё 21. Новые глагольные основы текущих уроков в эти числа не входят. Перечни сохранены в audit.json. При написании урока надо явно решить, какие формы учим здесь и какие пока не используем, и оценить общий объём. Глобальное разрешение формы в тесте не является доказательством её запоминания. Новые произношения при одинаковом написании, например read, это сравнение строк тоже не измеряет.

## Частотная сверка

Источник: [New General Service List 1.2](https://www.newgeneralservicelist.com/new-general-service-list), 2809 ранжированных модифицированных лемм и отдельное дополнение из 52 строк без рангов. Британские варианты учитываются, например favourite → favorite и neighbour → neighbor.

| Позиции нашего списка | Количество |
| --- | ---: |
| Сопоставлены с рангами 1–1000 | 386 |
| Сопоставлены с рангами 1001–2000 | 92 |
| Сопоставлены с рангами 2001–2809 | 21 |
| Дополнение без рангов | 27 |
| Не сопоставлены | 27 |

Таким образом, 386 из 553 позиций (69.8%) связаны с первой тысячей. Это не процент покрытия текстов. 499 совпадений соответствуют 483 разным ранжированным леммам: местоименные формы частично сгруппированы. Ранг такой группы нельзя выдавать за индивидуальную частоту my или me. Ранжирование не разделяет все наши части речи и значения.

Низкий ранг не повод убирать shelf / knife / sheep: они показывают нужные модели и исключения. Не сопоставленное apple тоже не становится ненужным. Частотность — один фильтр наряду с продуктивностью и смыслом.

### Кандидаты для обмена приоритетами

Таблица не является утверждённым новым списком. Указано первое доступное написание; знание конкретной функции проверяется отдельно. Вхождения Пеппы — только точная форма, без суммирования plurals / past / -ing.

| Слово | Ранг NGSL | Первое написание в плане | Точная форма в Пеппе |
| --- | ---: | ---: | ---: |
| from | 26 | нет | 86 |
| about | 37 | нет | 98 |
| put | 139 | нет | 124 |
| thing | 87 | нет | 32 |
| place | 114 | нет | 18 |
| up | 52 | нет | 406 |
| down | 109 | нет | 162 |
| out | 55 | нет | 153 |
| back | 94 | нет | 156 |
| young | 238 | нет | 6 |
| family | 172 | нет | 73 |
| food | 367 | 45 | 31 |
| bread | 2262 | 45 | 20 |
| milk | 1789 | 45 | 9 |
| tea | 1599 | нет | 51 |
| coffee | 1395 | нет | 4 |
| park | 657 | нет | 10 |
| shop | 437 | нет | 21 |
| street | 598 | нет | 0 |
| city | 269 | нет | 14 |
| office | 343 | нет | 10 |
| English | не найдено | нет | 8 |
| word | 217 | нет | 14 |
| message | 863 | нет | 8 |
| TV | не найдено | нет | 14 |
| film | 433 | нет | 3 |
| hungry | не найдено | нет | 20 |
| full | 410 | нет | 33 |
| empty | 1592 | нет | 4 |
| light | 349 | нет | 13 |
| dark | 923 | нет | 9 |
| soft | 1601 | нет | 6 |
| button | 2285 | 48 | 26 |
| head | 259 | 55 | 27 |
| hand | 198 | 55 | 4 |

## Все 55 уроков

«Сохранить» — набор работает. «Уточнить» — сохранить идею, рассмотреть локальные переносы/функции. «Усилить» — сначала решить указанный словарный стык. Это не баллы качества и не предписание заменить все отмеченные слова.

### 1. Am / is / are: называем признак

Новые позиции: **I, you, he, she, it, we, they, be, big, small**.

**Сохранить.** Хороший минимальный старт. Разнообразие здесь ограничено намеренно; не добирать сотню строк механическим перебором.

- We are small. They are big.
- He is big. She is small.

### 2. Are you ready? I am not ready: вопрос и отрицание

Новые позиции: **yes, no, not, good, bad, ready, red, blue, green, happy**.

**Сохранить.** Слова поддерживают вопросы, отрицания и короткие ответы; цвета дают наглядные ситуации.

- Are you happy? Yes, I am.
- Is it green? No, it is red.

### 3. I'm / you're / isn't / aren't: сокращения be

Новые позиции: **tired, busy, free, angry, afraid, kind, strong, weak, funny, sad**.

**Сохранить.** Состояния и эмоции хорошо сочетаются с сокращениями. В дальнейшем полезно добавить hungry, не вытесняя весь набор.

- You're tired. I'm ready.
- He isn't angry. He's sad.

### 4. A / an: один предмет или человек

Новые позиции: **a, an, friend, student, teacher, doctor, boy, girl, apple, egg**.

**Сохранить.** Люди и конкретные предметы раскрывают a / an без сложных контекстов.

- She is a doctor. He is a teacher.
- It is an egg. It is a small egg.

### 5. Books, boxes, batteries, shelves: модели множественного числа

Новые позиции: **book, bag, key, box, watch, bus, battery, shelf, knife, class**.

**Сохранить.** Низкий ранг shelf / knife оправдан разными моделями числа. Сохранять исключения, не заменять все слова по частоте.

- It is a box. They are boxes.
- It is a battery. They are batteries.

### 6. Children, people, feet: особые формы числа

Новые позиции: **child, person, man, woman, foot, tooth, mouse, fish, sheep, clothes**.

**Сохранить.** Слова действительно раскрывают особые формы и затем многократно возвращаются. Не требуется одинаково много упражнений на sheep и people.

- She is a woman. They are women.
- It is a mouse. They are mice.

### 7. This / that / these / those: этот, тот, эти, те

Новые позиции: **this, that, these, those, old, new, long, short, hot, cold**.

**Сохранить.** Указатели и пары признаков пригодны для множества сочетаний с предыдущими существительными.

- This is a new watch. Those watches are old.
- That bag is big. These bags are small.

### 8. The: понятно, о каком предмете речь

Новые позиции: **the, room, house, kitchen, bedroom, door, window, floor, wall, garden**.

**Сохранить.** Обстановка дома даёт постоянную опору для the, места и последующих действий.

- It is a kitchen. The kitchen is small.
- It is a house. The windows are big.

### 9. My / your / his / her / its / our / their: чей предмет

Новые позиции: **my, your, his, her, its, our, their, mother, father, brother, sister**.

**Сохранить.** Семья и принадлежность удачно поддерживают и правило, и последующую практику.

- This is our house. Our kitchen is small.
- Her father is a doctor. His brother is a student.

### 10. Zero — ten: числа 0–10

Новые позиции: **zero, one, two, three, four, five, six, seven, eight, nine, ten**.

**Сохранить.** Согласованный числовой старт. Zero — отдельная основа, а не предсказуемая форма.

- My two sisters are happy.
- These two bags are big. Those three boxes are small.

### 11. Eleven — twenty: числа 11–20

Новые позиции: **eleven, twelve, thirteen, fifteen, eighteen, twenty, day, year, hour, minute**.

**Сохранить.** Утверждённый набор исключений и единиц времени подходит; производные не добавляются в новые слова.

- My sister is eighteen years old.
- Sixteen hours. Nineteen minutes.

### 12. Thirty-five / two hundred: собираем составные числа

Новые позиции: **forty, hundred, thousand, million, billion, week, month, money, number, time**.

**Сохранить.** Набор раскрывает единый алгоритм и даёт полезные слова времени и количества. Миллиард не нужно часто повторять в упражнениях.

- Thirteen, thirty. Fifteen, fifty.
- The number is five thousand sixty-two.

### 13. Сравнение и превосходство: -er / -est, more / most

Новые позиции: **than, more, most, easy, hard, heavy, beautiful, interesting, expensive, cheap, nice**.

**Уточнить.** Сильный набор для разных способов сравнения. Рассмотреть young: он даст естественное сравнение родственников, а не только предметов.

- This bag is cheaper than that bag.
- This is the most interesting book.

### 14. Better / best, worse / worst, less / least: исключения

Новые позиции: **far, favourite, much, many, little, enough, other, another, same, different**.

**Сохранить.** Исключения и дополнительные определители дают достаточно сочетаний. Enough / other можно раскрывать и в повторении, не требуя полного обзора сейчас.

- This bag is worse than that bag.
- These rooms are different. This is my favourite room.

### 15. And / but / or / so: связываем простые мысли

Новые позиции: **and, but, or, so, very, really, also, too, only, even**.

**Сохранить.** Связки и усилители повышают связность всех следующих фраз. Не считать too здесь автоматически изученным в значении «слишком».

- The room is small, but the windows are big.
- My sister is ready, so she is happy.

### 16. What / who / where / when / why / how / which / whose: вопросы с be

Новые позиции: **what, who, where, when, why, how, which, whose, because**.

**Уточнить.** Большинство вопросов обеспечено ответами; для where и when пока мало средств ответа. Рассмотреть ранние here / today и более раннее name.

- Who is that woman? She is my mother.
- What is this? It is a watch.

### 17. Where is it? Место: in / on / under / near / behind / at

Новые позиции: **in, on, under, near, behind, at, with, here, there, home, school**.

**Усилить.** Сами предлоги подходят. Но from отсутствует во всём плане, а park / shop / street / city / office недоступны; расширить опору для последующего go / live / work.

- Where is my key? It is under the book.
- My brother is at school. My mother is at home.

### 18. There is / there are: что где-то есть

Новые позиции: **some, any, tree, bench, sofa, carpet, cup, table, chair, water**.

**Уточнить.** Предметы подходят there is / are. Рассмотреть более раннюю часть пищевой лексики и of в a cup of water, не откладывая весь ресурс до 38–45.

- There is a sofa near the window.
- There are two cups on the table.

### 19. Present Simple: обычные действия и -s с he / she / it

Новые позиции: **like, love, want, need, live, work, play, eat, drink, sleep, always, sometimes**.

**Уточнить.** Глаголы отобраны удачно, но eat / drink долго опираются на небольшой набор apple / egg / fish / water. Полезен перенос части еды и напитков в близкие уроки, а не замена этих глаголов.

- My sister likes apples. My brother likes eggs.
- We sometimes drink water at school.

### 20. Present Simple: вопросы и отрицания с do / does

Новые позиции: **do, know, think, see, help, read, write, understand, hear, learn**.

**Уточнить.** Полезные частые глаголы. Для learn / read / write добавить доступные опоры English / word / message; сейчас их нет в плане.

- Does your brother work here? No, he doesn't.
- I don't understand. Does she know?

### 21. Present Continuous: am / is / are + -ing

Новые позиции: **now, today, wash, clean, cook, run, walk, swim, wear, carry**.

**Усилить.** Действия подходят Continuous. Cook уже сочетается с eggs / fish, но более ранняя еда разнообразит кухню. Возможный перенос today к вопросительным словам даст один слот.

- My father is cooking eggs.
- Is she carrying the bag? No, she is washing the cups.

### 22. Me / him / her / us / them: кого и кому

Новые позиции: **me, him, us, them, find, say, tell, give, take, make**.

**Уточнить.** Объектные местоимения отлично работают с уже известными know / see / help. Put было бы полезной новой опорой; give с двумя дополнениями полностью раскрывается только в 31-м.

- He makes a table. We help him.
- We know them. They help us.

### 23. Have / has: наличие; do / does в вопросе

Новые позиции: **have, car, dog, cat, jacket, shoe, pocket, bottle, picture, computer**.

**Сохранить.** Посессивные предложения с семьёй, питомцами и личными вещами естественны и разнообразны.

- My brother has a dog. I have a cat.
- Does your sister have a computer?

### 24. Have got / has got: второй способ сказать «есть»

Новые позиции: **have got, idea, name, phone, bike, toy, ball, bed, pen, pencil**.

**Уточнить.** Объекты хорошо подходят have got. Name полезнее раньше; have got — конструкция, а не обычная словарная лексема для прямого экспорта в {new|construction}.

- I've got a new phone. Have you got a phone?
- She's got a bike. Her brother hasn't got a bike.

### 25. Someone / anything / nobody: кто-то, что-нибудь, никто

Новые позиции: **someone, anyone, everyone, nobody, something, anything, everything, nothing, anywhere, everywhere**.

**Усилить.** Согласовать с новой политикой: если вводим алгоритм some / any / every / no + компоненты, часть форм должна быть производной. Somewhere сейчас в резерве, thing как самостоятельного слова вообще нет. Явно определить корни, исключения и допустимые производные.

- Someone is at the door.
- I don't know anything. Does anyone know?

### 26. Past Simple: обычное прошедшее с -ed

Новые позиции: **start, finish, use, visit, hope, try, stop, travel, change, yesterday**.

**Сохранить.** Правильные глаголы применимы к знакомым людям и вещам. Hope / try не обязательно исчерпывать в этом уроке: дополнения с to будут в 32-м.

- My sister visited her friend yesterday.
- I used the computer. She cleaned the kitchen.

### 27. Past Simple: was / were и неправильные глаголы

Новые позиции: **go, come, get, buy, bring, leave, lose, forget, break, fall**.

**Уточнить.** Сильные частые глаголы. Добавить put; раньше явно разрешить направление с to и наречное go home, чтобы не запирать движение до 41-го.

- He bought a book. He forgot it at school.
- My sister came here yesterday.

### 28. Past Simple: did / didn't + исходный глагол

Новые позиции: **last, ago, before, after, early, late, once, twice, remember, meet**.

**Сохранить.** Маркеры и remember / meet помогают строить короткие рассказы и реальные вопросы о прошлом.

- Did you meet her yesterday? No, I didn't.
- Were you at home? Yes, I was.

### 29. Past Continuous: процесс в прошлом и событие на его фоне

Новые позиции: **drop, hit, push, pull, touch, press, knock, hurt, shake, reach**.

**Уточнить.** Push / pull / drop уже продуктивны. Для hurt доступны foot / tooth из 6-го: не считать его заблокированным. Более ранние head / hand расширят выбор. Для press перенести button из 48-го либо явно раскрыть key как клавишу. Не уходить в насилие ради hit.

- I was carrying a box when I dropped it on my foot.
- He was shaking because he was afraid.

### 30. Isn't she ready? She's ready, isn't she? So am I

Новые позиции: **right, wrong, clever, silly, neither, either, definitely, certainly, worry, truth**.

**Уточнить.** Слова подходят реакциям и коротким вопросам. Either / neither в этих фразах не просто quantifier; уточнить функцию. Не увеличивать объём за счёт таблицы всех вспомогательных.

- Isn't this your bag? Yes, it is.
- I don't like this book. Neither do I.

### 31. Open it. Give it to me. Let's go: команды и предложения

Новые позиции: **let, open, close, sit, stand, wait, look, to, show, thanks**.

**Уточнить.** Слова команд продуктивны. To впервые используется как предлог перед получателем, а в данных помечено infinitiveMarker. Сюда естественно встроить up / down / back / out после согласованного переноса других слов.

- Show me your picture.
- Don't close the window. Let's wait.

### 32. Want to go / want him to go: второе действие с to

Новые позиции: **sing, dance, draw, talk, speak, listen, ask, expect, again, together**.

**Уточнить.** Набор поддерживает несколько моделей инфинитива. About даст talk about / ask about; English позволит speak English без неестественного запрета. Не выводить общее правило для любого первого глагола.

- I want to talk to you.
- She asked him to wait.

### 33. Like reading / enjoy playing: действие как занятие

Новые позиции: **enjoy, smile, cry, drive, climb, move, hold, paint, fix, fun**.

**Уточнить.** Действия хорошо сочетаются с -ing. Для watch полезно TV или film, которых в плане нет. Не добавлять новые значения watch молча.

- I enjoy drawing. My sister enjoys painting.
- She cleans the table before cooking.

### 34. Can / could: умение, возможность и просьба

Новые позиции: **can, could, please, well, fast, slow, music, song, game, sorry**.

**Уточнить.** Music / song / game связаны со знакомыми sing / dance / play. Для пары fast / slow уточнить доступность slowly: обычное -ly пока только в 52-м.

- Can you sing? I can sing, but I can't dance.
- Could you help me with this game, please?

### 35. Will / would: будущее, обещание и мягкая просьба

Новые позиции: **will, would, tomorrow, tonight, next, soon, probably, maybe, promise, later**.

**Уточнить.** Временные маркеры и promise подходят. Проверить later относительно late и сравнительного алгоритма; next week требует правильной функции next, не только ярлыка adverb.

- I'll help you tomorrow. I promise.
- Would you like to play this game?

### 36. Should / must / may / might: общая схема, разные смыслы

Новые позиции: **should, must, may, might, careful, safe, dangerous, possible, important, rest**.

**Сохранить.** Советы, безопасность и возможность дают естественное применение прилагательным и rest.

- You should rest because you are tired.
- You mustn't play with that knife.

### 37. Have to / don't have to: необходимость и её отсутствие

Новые позиции: **job, choice, habit, healthy, sick, check, hospital, question, answer, reason**.

**Сохранить.** Набор применим к работе, здоровью и задачам. Родственные функции for / to не должны неявно появляться из русского перевода.

- I have to check the computer.
- I have to be at the hospital.

### 38. Третья форма и пассив: is made / was made

Новые позиции: **by, of, build, sell, invent, paper, wood, plastic, China, equipment**.

**Уточнить.** Материалы и переходные глаголы удачно раскрывают пассив. Но of слишком полезен для первого появления только здесь; made of может стать новым употреблением уже знакомого слова.

- The door is made of wood.
- The car was sold yesterday.

### 39. Present Perfect: have / has + третья форма

Новые позиции: **already, just, ever, never, yet, still, recently, arrive, return, happen**.

**Сохранить.** Сильное сочетание времени и маркеров. Живые ситуации есть на прежних словах; не требовать Perfect только по наличию маркера.

- Have you ever lost your keys?
- I have lost my key. I can't open the door.

### 40. For / since: сколько длится и с какого момента

Новые позиции: **for, since, keep, stay, moment, problem, age, life, experience, adult**.

**Уточнить.** Keep / stay / problem дают хорошие длительные ситуации. For нужен раньше как минимум для This is for you; здесь оставить новым временное употребление. Adult / age менее продуктивны для самой длительности, их можно обменять на более нужные слова.

- We have had this problem for two weeks.
- I have kept this picture for five years.

### 41. Be going to: намерение и прогноз по видимым признакам

Новые позиции: **plan, prepare, invite, pack, send, picnic, call, holiday, party, trip**.

**Сохранить.** Глаголы планирования и события удачно сочетаются с будущим и прежними объектами. To направления не стоит держать запертым до этого урока.

- I'm going to pack the bag.
- Are you going to call your father?

### 42. If / when / until / while: настоящее в условии о будущем

Новые позиции: **if, until, while, then, else, rain, warm, wet, dry, snow**.

**Сохранить.** Погода и состояния подходят if / when / until / while. Предыдущих действий хватает, чтобы не делать весь урок о физических процессах.

- If it rains, we will stay at home.
- I'll wait here until you come.

### 43. First / twentieth / twenty-first: порядковые числа

Новые позиции: **date, calendar, morning, evening, night, weekend, birthday, season**.

**Уточнить.** Слова подходят порядку и датам. Но morning / night / birthday пригодятся раньше; при переносе учитывать и допустимые выражения времени, а не только отдельные слова.

- It is his thirty-second birthday.
- This is my first free weekend.

### 44. At / on / in: время, день и период

Новые позиции: **Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday, clock, during, o'clock**.

**Сохранить.** Дни недели и часы подходят теме. Не считать знание in / on / at в пространстве автоматическим знанием всех временных сочетаний.

- I work on Monday. I don't work on Sunday.
- She came at five o'clock.

### 45. Some / many / much / a few / a little: количество

Новые позиции: **few, all, every, lot, bit, piece, pair, bread, milk, food**.

**Уточнить.** Соответствие количеству хорошее. Однако food / bread / milk должны поддерживать ранние eat / drink / cook; сюда можно дать другие продукты и повторить перенесённые.

- There is a little milk in the cup.
- We have a lot of food, but we don't have much water.

### 46. Too / enough: слишком и достаточно

Новые позиции: **deep, shallow, thick, thin, narrow, high, low, round, straight, flat**.

**Уточнить.** Большая часть признаков подходит степени. Round / flat / straight слабее раскрывают бытовые too / enough, чем full / empty / light / dark / soft. Не делать равное число примеров на каждый признак.

- The water is too deep. I can't swim here.
- This jacket is too thin. I am cold.

### 47. As ... as / like: равенство и сходство

Новые позиции: **as, smell, taste, sound, sour, bitter, salty, delicious, normal, strange**.

**Уточнить.** Сенсорные глаголы и признаки связаны по смыслу. Coffee / tea дадут естественное bitter / delicious, а не выдуманные вкусы случайных предметов.

- The milk smells sour.
- This room is as cold as that room.

### 48. Car door / the top of the table: уточняем название предмета

Новые позиции: **wheel, desk, seat, screen, button, handle, part, top, side, front**.

**Уточнить.** Набор отлично даёт составные названия и части предметов. Button нужен раньше для press, open / clean как признаки тоже полезно явно разрешить раньше.

- The car wheel is small.
- The computer screen is big.

### 49. Mother's phone / teachers' room: принадлежность и число владельцев

Новые позиции: **visitor, worker, customer, seller, manager, artist, driver, nurse, officer, engineer**.

**Уточнить.** Профессии дают владельцев, но десять новых профессий для этого не обязательны: уже знакомы семья и другие люди. Несколько слотов можно отдать более частым недостающим словам; оставшиеся роли хорошо работают.

- The driver's keys are on the desk.
- The workers' car is near the house.

### 50. I know where he is: порядок во встроенном вопросе

Новые позиции: **believe, mean, guess, seem, feel, notice, agree, disagree, true, false**.

**Сохранить.** Встроенный вопрос продуктивен с mean / feel, а believe / agree работают с известной моделью содержания. Seem использовать как связку с признаком, не автоматически seem that.

- Do you know what she means?
- I don't know how he feels.

### 51. The person who ... / the book that ...: уточняющая часть

Новые позиции: **neighbour, colleague, guest, host, village, factory, farm, library, restaurant, bank**.

**Уточнить.** Люди и места подходят уточнениям. Нельзя держать все общественные места до 51-го: несколько нужны раньше для go / work / live.

- The woman who works here is our neighbour.
- The bank where my mother works is near the school.

### 52. Наречия: -ly, fast / hard и good — well

Новые позиции: **quick, sudden, polite, gentle, serious, honest, quiet, hardly, almost, rather**.

**Сохранить.** Набор раскрывает разные способы образования. Hardly — отдельное значение, не «усердно». Honestly / normally уже образуются по известному правилу, но остаются в резерве: исправить учёт, а не менять весь набор урока.

- Please speak quietly.
- He works hard, but she works slowly.

### 53. Mine / yours / hers / ours / theirs: без повторения предмета

Новые позиции: **brush, comb, soap, shampoo, pillow, sheet, cupboard, drawer, ceiling, roof**.

**Уточнить.** Смысл принадлежности с вещами естественен. Но десять бытовых предметов не являются предпосылкой mine / yours: это резерв слотов для более важных слов или обмена приоритетами. Не выбирать shampoo вместо базового слова только ради темы.

- Is this comb yours? No, it's hers.
- The soap is ours. The shampoo is theirs.

### 54. The red one / the small ones: заменяем название предмета

Новые позиции: **black, white, yellow, brown, pink, orange, colour, shape, size, length**.

**Уточнить.** Цвета и признаки хорошо раскрывают one / ones. Black / white / colour полезнее в первой половине курса; сюда можно подставить другие различимые признаки, сохранив алгоритм.

- I like the black one. My sister likes the white one.
- These blue ones are smaller.

### 55. Myself / yourself / himself: действие на себя

Новые позиции: **face, head, hair, eye, ear, mouth, hand, arm, leg, mirror**.

**Уточнить.** Набор подходит возвратности, но head / hand нужны раньше для действий и боли. В оставшихся слотах возможны другие части тела. Показывать естественное my face, не навязывать возвратность каждому действию с телом.

- She can see herself in the mirror.
- I washed my face myself.

## Проверка и воспроизведение

Запуск из корня проекта:

```bash
python3 content/concepts/english-algorithms-draft/audit/2026-11-01/run_audit.py
node content/concepts/english-algorithms-draft/check.mjs --self-test --check-generated
```

Первый скрипт читает курс и неизменённые локальные копии NGSL, проверяет контрольные суммы, запускает 110 проб на копии курса в памяти и записывает только audit.json / audit.md в этой папке. Это снимок текущей редакции: после изменения плана нужен новый аудит, а не незаметная перезапись старого отчёта.

Частотные CSV: Browne, C., Culligan, B., Phillips, J., New General Service List Project, NGSL 1.2. Лицензия [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Исходные URL и SHA-256 сохранены в audit.json; лицензия источника не подменяет лицензию всего проекта.

## Граница готовности

После согласованной правки базовых опор, функций и учёта производных можно создавать уроки последовательно. Для каждого сначала основной слой и словарь, проверка доступных слов, смысловая редактура и одобрение; затем дополнительные слои. Не генерировать все полные уроки заранее на неподтверждённом словаре. Полная сборка приложения в этой ревизии не запускалась.
