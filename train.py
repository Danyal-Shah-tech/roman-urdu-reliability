"""Train and evaluate a character n-gram baseline on UCI dataset 458."""
import json
import sys
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline


def train(csv):
    frame = pd.read_csv(csv, header=None, encoding="utf-8-sig", usecols=[0, 1],
                        names=["text", "label"]).dropna()
    frame["text"] = frame.text.str.lower().str.split().str.join(" ")
    frame["label"] = frame.label.str.strip().str.lower()
    frame = frame[frame.label.isin(["positive", "negative", "neutral"]) & frame.text.ne("")]
    # Conflicting labels for identical text would contaminate the split.
    unique = frame.groupby("text").label.nunique()
    frame = frame[frame.text.isin(unique[unique == 1].index)].drop_duplicates("text")
    train, test = train_test_split(frame, stratify=frame.label, random_state=42, test_size=.2)
    model = make_pipeline(TfidfVectorizer(analyzer="char", ngram_range=(3, 5)),
                          LogisticRegression(max_iter=500, random_state=42))
    model.fit(train.text, train.label)
    scores = {"train_rows": len(train), "test_rows": len(test), "seed": 42,
              "macro_f1": f1_score(test.label, model.predict(test.text), average="macro")}
    joblib.dump(model, "baseline.joblib")
    Path("metrics.json").write_text(json.dumps(scores, indent=2))
    return scores


if __name__ == "__main__":
    print(train(sys.argv[1]))
