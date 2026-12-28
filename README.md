# Teesra

**Paste a product's reviews in Roman Urdu or English. Teesra reads every one and tells you what buyers complain about.**

**[Open the live app](https://teesra-reviews.vercel.app)**

![Teesra: five cricket stumps painted Quality, Price, Size, Colour and Delivery, with Size knocked out](web/app/opengraph-image.png)

Star ratings hide things. In a real pack of five t-shirts with 173 reviews and 3.8 stars, one buyer gave 4 stars and wrote *"may ny xil mangwaya tha aur mujhy l mila hai"* (I ordered XL and got L). Teesra finds what each review says about size, quality, colour, price, delivery and performance, counts it up, and makes a call like a cricket umpire:

| Call | What it means |
|---|---|
| **Out** | More than 1 in 4 buyers with a clear view complain. |
| **Umpire's call** | The reviews can't settle it. It shows them, and you decide. |
| **Not out** | Buyers who mention it are happy. |

*Teesra* (تیسرا) is Urdu for "the third", as in the third umpire.

## What it can do

- **Paste from Daraz.** Its stars are small drawings in the page, but they survive a copy, so Teesra reads them. Buyers' names and shop replies are dropped in the browser.
- **Read screenshots.** Daraz doesn't let you copy on a phone. Teesra reads the screenshots on the phone itself and never uploads them.
- **Show its reasons.** Every reading has the buyer's own words, with the ones that decided it underlined. If a reading is wrong, change it and the call follows.
- **Find good stars with bad news:** 4 and 5 star reviews that still describe a problem.
- **Save and compare** products with an optional account, and share a decision with a link you can switch off.

## How it works

The engine in [`engine/`](engine) is written from scratch in Python with NumPy. There is no pretrained model and no AI service.

1. **Spelling.** *bohat, bohot, boht, bht* are one word. Spellings are grouped by how they sound and by the words people use around them.
2. **Reading.** A logistic regression over letters and words, trained with its own L-BFGS. It learned from buyers' stars, not from the labels that came with the data.
3. **"Nahi".** *masla nahi hai* is praise, *acha nahi hai* isn't, and *na lena* is a warning. Each is handled.
4. **Topics.** A review is cut where the subject changes, and each part is judged for what it is about.
5. **The call.** Wilson's range says how far off the share of complaints could be. If the line is inside that range, it's the umpire's call.

The model is a sum of word weights, so the underlined words are exactly the ones that decided the answer.

## How often it's right

130 reviews were judged one by one, then given to an engine that had never seen a review of those products. This was its first try:

| | Right | When it gave an answer | It wasn't sure, or missed it |
|---|---|---|---|
| Whole review, happy or unhappy | 112 | of 113 | 5 more |
| One topic in a review | 121 | of 128 | 23 more |

I fixed mistakes it made there, so today's scores on those reviews are no longer a fair test. `python -m train.score` prints them. Every judged review and its answer is in [`engine/train/judged.csv`](engine/train/judged.csv); if you think one is wrong, please open an issue.

Two more things came out of the work:

- **Stars are better teachers than labels.** On the clear reviews judged here, stars agreed 98% of the time. The sentiment labels published with the Daraz data agreed 82%.
- **Spelling changes the answer 1.9% of the time** when words are grouped, and 2.8% when they aren't. More in [`research/`](research).

It can't spot fake reviews, sarcasm fools it, and it doesn't read Urdu script yet.

## Run it

You need Python 3.13 and Node 24. Postgres is optional and only used for accounts.

```sh
cd engine
pip install -r requirements-dev.txt
uvicorn main:app --port 8000
```

```sh
cd web
npm install
cp .env.example .env.local   # optional, for accounts
npm run dev                  # http://localhost:3000
```

| To | Run |
|---|---|
| Test the engine | `pytest` in `engine/` |
| Teach it again | `python -m train.build`, then `python -m train.examples` |
| Score it | `python -m train.score` |
| Test the site | `npm test` and `npm run e2e` in `web/` |
| Draw the stumps again | `npm run art` in `web/` |

## What's here

| Folder | What it is |
|---|---|
| [`engine/`](engine) | Reads reviews. FastAPI service, training and scoring |
| [`web/`](web) | The site. Next.js, React, Better Auth, Postgres |
| [`reviews/`](reviews) | The data it learned from, with sources and licences |
| [`research/`](research) | The research question behind it, and first results |

Made by [Danyal Shah](https://danyal-shah.vercel.app). MIT licence for the code. The reviews keep their own licences.
