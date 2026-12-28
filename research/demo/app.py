import os
import re

import gradio as gr
import joblib

SPELLINGS = {"bohot": "bohat", "bohout": "bohat"}


def compare(text):
    normalized = re.sub(r"\b\w+\b", lambda m: SPELLINGS.get(m[0].lower(), m[0]), text)
    path = os.getenv("MODEL_PATH", "baseline.joblib")
    if not os.path.isfile(path):
        return normalized, {"status": "Train and supply the benchmark model for scores."}
    model = joblib.load(path)
    return normalized, {k: dict(zip(model.classes_, map(float, model.predict_proba([v])[0])))
                        for k, v in {"original": text, "normalized": normalized}.items()}


if __name__ == "__main__":
    gr.Interface(compare, "text", ["text", "json"], title="Roman Urdu spelling explorer",
                 examples=[["Delivery bohot achi thi"]]).launch()
