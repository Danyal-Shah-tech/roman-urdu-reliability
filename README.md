# Roman Urdu reliability

**Status: research in progress.** This repository holds the starter code for my proposed master's research. No results are reported yet.

## The question

Most Pakistanis write online in **Roman Urdu** (Urdu in Latin letters) and often mix it with English in the same sentence. There is no standard spelling: *bohat*, *bohot* and *bht* all mean "very".

I want to measure two things:

1. **Prediction stability:** does a model's prediction stay the same when only the spelling or language mix changes and the meaning doesn't?
2. **Explanation stability:** when the prediction holds, do word-level explanations (LIME) still point at equivalent words?

This grew out of earlier research assistance on LLM-based spam classification, where paraphrasing a message often kept the label but changed the words LIME highlighted. My related [Greeklish vs English classifier](https://github.com/Danyal-Shah-tech/CodeX_AI_Technical_Assesment) works on the same kind of romanised text.

## What's here

| Folder | Purpose | State |
|---|---|---|
| `benchmark/` | `train.py` trains a character n-gram TF-IDF + logistic regression sentiment baseline on the UCI Roman Urdu Data Set and saves `baseline.joblib` and `metrics.json`. `pairs.csv` will hold matched spelling and code-mixing variants. | Code ready; pairs are 2 draft examples awaiting bilingual review |
| `explanations/` | `explain.py` compares LIME explanations for one text across random seeds (method noise) and against a spelling variant. | Code ready |
| `demo/` | `app.py` is a Gradio app showing class probabilities for a sentence and its spelling-normalised version. | Prototype |
| `reporting/` | `report.py` reads a recorded metric and asks a local LLM (Ollama) to explain it, keeping the recorded value and the generated text visibly separate. | Prototype |

## Run

```sh
python -m pip install -r requirements.txt

# 1. Train the baseline (download and unzip the UCI dataset first)
cd benchmark && python train.py path/to/Roman-Urdu-Dataset.csv && cd ..

# 2. Compare explanations for a sentence and a spelling variant
python explanations/explain.py benchmark/baseline.joblib "Delivery bohat achi thi" "Delivery bohot achi thi"

# 3. Try the demo
MODEL_PATH=benchmark/baseline.joblib python demo/app.py
```

## Roadmap

- [ ] Train the baseline and record a held-out macro F1 with the split and seed
- [ ] Write a pair-annotation guide; collect matched English / Roman Urdu / code-mixed pairs, each checked by two bilingual reviewers
- [ ] Measure prediction flip rates across matched pairs, with all variants of a sentence kept in the same data split
- [ ] Estimate LIME's own seed-to-seed variation before comparing explanations across variants
- [ ] Align equivalent phrases by hand, so spelling changes aren't mistaken for explanation changes
- [ ] Test one fix (spelling normalisation) and report where it helps and where it hurts
- [ ] Compare against a multilingual transformer

## Data

[UCI Roman Urdu Data Set (dataset 458)](https://archive.ics.uci.edu/dataset/458/roman+urdu+data+set) by Danish Zafar, CC BY 4.0. Cite the dataset and preserve attribution when sharing derived samples.

## Contact

Danyal Shah · [Portfolio](https://danyal-shah-tech.github.io/) · danialshah989@gmail.com
