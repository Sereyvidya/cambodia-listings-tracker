"""
Phnom Penh's sangkats (communes), grouped by khan, as of the 2019 split
that created Khan Boeng Keng Kang and Khan Kamboul.

Each entry: canonical name -> spellings to look for (Khmer and the common
English transliterations, lower case). Numbered sangkats ("Toul Tom Poung
1/2") are folded into one name: posts rarely give the number, and one
pin per area is precise enough.

Left out on purpose: sangkats that share their khan's name (Dangkao,
Russey Keo, Chbar Ampov, Chroy Changvar, Prek Pnov, Kamboul) -- a post
naming the khan would otherwise look like it named the sangkat too -- and
names that are ordinary words or common elsewhere in Cambodia
(Tien = candle, Spean Thma = stone bridge, Boeng Thum = big lake,
Samraong, Prey Veaeng, Roluos).
"""

PP_SANGKATS = {
    "Chamkarmon": {
        "Tonle Bassac": ["ទន្លេបាសាក់", "tonle bassac", "tonle basak"],
        "Toul Tom Poung": ["ទួលទំពូង", "toul tom poung", "tuol tom poung", "toul tompoung",
                           "tuol tumpung", "russian market"],
        "Boeng Trabek": ["បឹងត្របែក", "boeng trabek", "boeung trabek", "beong trabek"],
        "Phsar Daeum Thkov": ["ផ្សារដើមថ្កូវ", "phsar daeum thkov", "psar doeum thkov",
                              "phsar doeum thkov", "psar derm thkov"],
    },
    "Boeng Keng Kang": {
        "BKK1": ["បឹងកេងកងទី១", "bkk1", "bkk 1", "boeung keng kang 1", "boeng keng kang 1",
                 "បឹងកេងកង", "boeung keng kang", "boeng keng kang"],
        "BKK2": ["បឹងកេងកងទី២", "bkk2", "bkk 2", "boeung keng kang 2", "boeng keng kang 2"],
        "BKK3": ["បឹងកេងកងទី៣", "bkk3", "bkk 3", "boeung keng kang 3", "boeng keng kang 3"],
        # no number given: BKK1, the best-known one (as before this list)
        "Olympic": ["សង្កាត់អូឡាំពិក", "sangkat olympic"],
        "Toul Svay Prey": ["ទួលស្វាយព្រៃ", "toul svay prey", "tuol svay prey"],
        "Tumnob Tuek": ["ទំនប់ទឹក", "tumnob tuek", "tomnob tuek", "tumnup teuk"],
    },
    "Daun Penh": {
        "Phsar Thmei": ["ផ្សារថ្មីទី", "phsar thmei", "psar thmei", "phsar thmey", "psar thmey"],
        "Boeng Reang": ["បឹងរាំង", "boeng reang", "boeung raing", "boeng raing"],
        "Phsar Kandal": ["ផ្សារកណ្ដាលទី", "ផ្សារកណ្តាលទី", "phsar kandal", "psar kandal"],
        "Chaktomuk": ["ចតុមុខ", "chaktomuk", "chakto mukh", "chaktomukh"],
        "Chey Chumneah": ["ជ័យជំនះ", "chey chumneah", "chey chumneas"],
        "Phsar Chas": ["ផ្សារចាស់", "phsar chas", "psar chas"],
        "Srah Chak": ["ស្រះចក", "srah chak", "srass chak"],
        "Wat Phnom": ["សង្កាត់វត្តភ្នំ", "sangkat wat phnom", "sangkat voat phnum"],
    },
    "7 Makara": {
        "Ou Ruessei": ["អូរឫស្សី", "អូរឬស្សី", "ou ruessei", "o russei", "orussey", "ou russey"],
        "Monourom": ["មនោរម្យ", "monourom", "monorom"],
        "Mittapheap": ["មិត្តភាព", "mittapheap"],
        "Veal Vong": ["វាលវង់", "veal vong", "veal vang"],
        "Boeng Proluet": ["បឹងព្រលិត", "boeng proluet", "boeung prolit", "boeng prolit"],
    },
    "Toul Kork": {
        "Phsar Depou": ["ផ្សារដេប៉ូ", "phsar depou", "psar depo", "phsar depo"],
        "Tuek L'ak": ["ទឹកល្អក់", "tuek l'ak", "teuk laak", "toek laak", "tuek laak"],
        "Boeng Kak": ["បឹងកក់", "boeng kak", "boeung kak", "boeung kok"],
        "Phsar Daeum Kor": ["ផ្សារដើមគរ", "phsar daeum kor", "psar doeum kor", "phsar doeum kor"],
        "Boeng Salang": ["បឹងសាឡាង", "boeng salang", "boeung salang"],
    },
    "Mean Chey": {
        "Stueng Mean Chey": ["ស្ទឹងមានជ័យ", "stueng mean chey", "stung meanchey", "stung mean chey",
                             "steung meanchey"],
        "Boeng Tumpun": ["បឹងទំពុន", "boeng tumpun", "boeung tompun", "boeng tompun", "boeung tumpun"],
        "Chak Angrae": ["ចាក់អង្រែ", "chak angrae", "chak angre"],
    },
    "Russey Keo": {
        "Tuol Sangke": ["ទួលសង្កែ", "tuol sangke", "toul sangke"],
        "Svay Pak": ["ស្វាយប៉ាក", "svay pak", "svay paok"],
        "Kilometre 6": ["គីឡូម៉ែត្រលេខ៦", "គីឡូលេខ៦", "kilometre 6", "kilometer 6", "km 6", "km6"],
        "Chrang Chamres": ["ច្រាំងចំរេះ", "ច្រាំងចម្រេះ", "chrang chamres", "chrang chamreh"],
    },
    "Sen Sok": {
        "Phnom Penh Thmei": ["ភ្នំពេញថ្មី", "phnom penh thmei", "phnom penh thmey"],
        "Tuek Thla": ["ទឹកថ្លា", "tuek thla", "teuk thla", "toek thla"],
        "Khmuonh": ["ឃ្មួញ", "khmuonh", "khmounh"],
        "Krang Thnong": ["ក្រាំងធ្នង់", "krang thnong"],
        "Ou Baek K'am": ["អូរបែកក្អម", "ou baek k'am", "ou baek kaom", "obek kaom", "o bek k'am"],
        "Kouk Khleang": ["គោកឃ្លាង", "kouk khleang", "kok khleang"],
    },
    "Por Sen Chey": {
        "Trapeang Krasang": ["ត្រពាំងក្រសាំង", "trapeang krasang", "trapaing krasang"],
        "Chaom Chau": ["ចោមចៅ", "chaom chau", "chom chao", "choam chao"],
        "Kakab": ["កាកាប", "kakab", "kakap"],
        "Samraong Kraom": ["សំរោងក្រោម", "សំរោងក្រោម", "samraong kraom", "samrong krom"],
    },
    "Kamboul": {
        "Kantaok": ["កន្ទោក", "kantaok", "kantok"],
        "Ovlaok": ["ឪឡោក", "ovlaok", "ov laok"],
        # "Borey Peng Huoth Boeng Snor" (a housing project in Chbar Ampov) is
        # far more common than the sangkat, so only the explicit form counts.
        "Snaor": ["សង្កាត់ស្នោរ", "sangkat snaor", "sangkat snor"],
        "Phleung Chheh Roteh": ["ភ្លើងឆេះរទេះ", "phleung chheh roteh", "phlong chheh roteh"],
        "Prateah Lang": ["ប្រទះឡាង", "prateah lang"],
    },
    "Chroy Changvar": {
        "Prek Leap": ["ព្រែកលៀប", "prek leap", "preaek lieb", "prek lieb"],
        "Prek Ta Sek": ["ព្រែកតាសេក", "prek ta sek", "prek tasek"],
        "Koh Dach": ["កោះដាច់", "koh dach", "kaoh dach"],
        "Bak Kheng": ["បាក់ខែង", "bak kheng", "bak khaeng"],
    },
    "Prek Pnov": {
        "Ponsang": ["ពន្សាំង", "ponsang"],
        "Kouk Roka": ["គោករកា", "kouk roka", "kok roka"],
        "Ponhea Pon": ["ពញាពន់", "ponhea pon"],
    },
    "Chbar Ampov": {
        "Nirouth": ["និរោធ", "nirouth", "niroth"],
        "Prek Pra": ["ព្រែកប្រា", "prek pra", "preaek pra"],
        "Veal Sbov": ["វាលស្បូវ", "veal sbov"],
        "Prek Aeng": ["ព្រែកឯង", "prek aeng", "prek eng", "preaek aeng"],
        "Kbal Koh": ["ក្បាលកោះ", "kbal koh", "kbal kaoh"],
        "Prek Thmei": ["ព្រែកថ្មី", "prek thmei", "prek thmey"],
    },
    "Dangkao": {
        "Pong Tuek": ["ពងទឹក", "pong tuek", "pong teuk"],
        "Prey Sa": ["ព្រៃស", "prey sa"],
        "Krang Pongro": ["ក្រាំងពង្រ", "krang pongro"],
        "Sak Sampov": ["សាក់សំពៅ", "sak sampov"],
        "Cheung Aek": ["ជើងឯក", "cheung aek", "choeung ek", "cheung ek"],
        "Kong Noy": ["គងនយ", "kong noy"],
        "Prek Kampues": ["ព្រែកកំពឹស", "prek kampues", "prek kampoeus"],
    },
}

# needle -> (sangkat, khan), longest needle first so "ផ្សារដើមថ្កូវ" wins
# over anything shorter it contains.
SANGKAT_NEEDLES = sorted(
    ((needle, sangkat, khan)
     for khan, sangkats in PP_SANGKATS.items()
     for sangkat, needles in sangkats.items()
     for needle in needles),
    key=lambda t: -len(t[0]),
)
SANGKAT_KHAN = {s: k for k, ss in PP_SANGKATS.items() for s in ss}

# Khans before the 2019 split: posts still use the old khan with these
# sangkats, which is not a conflict.
FORMER_KHANS = {
    "Boeng Keng Kang": {"Chamkarmon"},
    "Kamboul": {"Por Sen Chey", "Dangkao"},
    "Por Sen Chey": {"Dangkao"},
    "Sen Sok": {"Russey Keo"},
    "Chbar Ampov": {"Mean Chey"},
    "Mean Chey": {"Dangkao"},
    "Prek Pnov": {"Sen Sok", "Russey Keo", "Dangkao"},
}
