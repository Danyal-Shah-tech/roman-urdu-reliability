"""Compare LIME feature overlap at a fixed seed and across repeated seeds."""
import argparse

import joblib
from lime.lime_text import LimeTextExplainer


def explain(model, text, seed):
    explainer = LimeTextExplainer(class_names=list(model.classes_), random_state=seed)
    target = int(model.predict_proba([text])[0].argmax())
    result = explainer.explain_instance(text, model.predict_proba, labels=[target],
                                        num_features=5, num_samples=500)
    return model.classes_[target], {w.lower() for w, _ in result.as_list(label=target)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for field in ("model", "original", "variant"):
        parser.add_argument(field)
    args = parser.parse_args()
    model = joblib.load(args.model)
    label, base = explain(model, args.original, 42)
    for text, seed in [(args.original, 43), (args.variant, 42)]:
        other, words = explain(model, text, seed)
        print({"label": other, "original_label": label, "seed": seed,
               "tokens": sorted(words), "original_tokens": sorted(base),
               "jaccard": len(base & words) / max(1, len(base | words))})
