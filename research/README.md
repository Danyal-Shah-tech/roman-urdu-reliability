# The research behind Teesra

**Status: in progress.** This folder holds starter code for my proposed master's research. The app gave it its first measured results.

## The question

Most Pakistanis write online in **Roman Urdu** (Urdu in Latin letters) and often mix it with English in the same sentence. There is no standard spelling: *bohat*, *bohot* and *bht* all mean "very". I want to measure two things:

1. **Prediction stability:** does a model's answer stay the same when only the spelling or language mix changes and the meaning doesn't?
2. **Explanation stability:** when the answer holds, do the words behind it stay the same too?

## First results

Each of 474 clear Daraz reviews was respelled five times by rule (vowels dropped or doubled, *q* for *k*, *w* for *v* and so on), touching about 4 in 10 of the longer words. Every review was read by a model that had never seen a review of the same product.

| | Spellings as written | Spellings grouped |
|---|---|---|
| The answer changed | 2.8% | 1.9% |
| The top three words stayed the same | 91.6% | 93.4% |

So grouping spellings helps both a little. What this doesn't show yet: the respelling is done by rule, not by people, and changes of language are not tested. Run it with `python -m train.score` in [`../engine`](../engine).

The app's model is a plain sum of word weights, so its explanations are exact. The LIME code below is for models where they aren't.

## What's here

| Folder | Purpose | State |
|---|---|---|
| `benchmark/` | `train.py` trains a character n-gram baseline on the Roman Urdu Data Set. `pairs.csv` will hold matched spelling and code-mixing variants. | Works: macro-F1 0.65 on 3,898 held-out comments. The pairs are 2 drafts awaiting review |
| `explanations/` | `explain.py` compares LIME explanations for one text across random seeds and against a spelling variant. | Works |
| `demo/` | `app.py` is a Gradio page showing class probabilities for a sentence and its normalised spelling. | Prototype |
| `reporting/` | `report.py` reads a recorded metric and asks a local LLM (Ollama) to explain it, keeping the value and the generated text apart. | Prototype |

```sh
cd research
pip install -r requirements.txt
cd benchmark && python train.py ../../reviews/roman_urdu.csv && cd ..
python explanations/explain.py benchmark/baseline.joblib "Delivery bohat achi thi" "Delivery bohot achi thi"
MODEL_PATH=benchmark/baseline.joblib python demo/app.py
```

## Next

- [ ] Collect matched English, Roman Urdu and code-mixed pairs written by people, each checked by two bilingual reviewers
- [ ] Measure how often answers flip across those pairs
- [ ] Estimate LIME's own variation between seeds before comparing explanations
- [ ] Compare against a multilingual transformer
