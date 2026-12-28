# The reviews

Teesra learned from three open collections. The product reviews come without buyers' names.

| File | What it is | Source | Licence |
|---|---|---|---|
| `daraz.csv` | 3,923 Roman Urdu reviews from Daraz, 2016 to 2020, with stars | Naveed Hussain, Hamid Turab Mirza, Abid Ali, Faiza Iqbal, Ibrar Hussain and Mohammad Kaleem, *Spammer group detection and diversification of customers' reviews*, PeerJ Computer Science 7:e472, 2021, supplemental data. [10.7717/peerj-cs.472](https://doi.org/10.7717/peerj-cs.472) | CC BY 4.0 |
| `roman_urdu.csv` | About 20,000 everyday Roman Urdu comments, judged good, bad or neutral | Zareen Sharf, *Roman Urdu Data Set*, UCI Machine Learning Repository, 2017. [10.24432/C58325](https://doi.org/10.24432/C58325) | CC BY 4.0 |
| `english_clothes.csv` | 4,740 English reviews of women's clothes, half unhappy and half happy | Nick Brooks, [*Women's E-Commerce Clothing Reviews*](https://www.kaggle.com/datasets/nicapotato/womens-ecommerce-clothing-reviews), 2018 | CC0, public domain |

`daraz.csv` is as published. In `roman_urdu.csv` I blanked 14 phone numbers and an email address that people had typed; nothing else changed. `english_clothes.csv` is a selection: every review with 1 or 2 stars and as many with 4 or 5, with the title joined to the text.

The site's three examples come from `daraz.csv`. The engine that ships never learned from those products.
