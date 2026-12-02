# Roman Urdu sentiment robustness

Download and unzip the Roman Urdu Data Set from UCI. Run the command with the two-column text/label CSV (additional columns are ignored). The script writes baseline.joblib and metrics.json. The draft code-mixed spelling pairs are newly authored examples awaiting bilingual review. Record approval before measuring flip rates.

## Run

```sh
python -m pip install -r requirements.txt
python train.py path/to/Roman-Urdu-Dataset.csv
```

## Data and status

The benchmark uses [UCI Roman Urdu Data Set, dataset 458](https://archive.ics.uci.edu/dataset/458/roman+urdu+data+set), by Danish Zafar, licensed under CC BY 4.0. Derived experiments use the benchmark outputs. Cite the dataset, identify transformations and preserve attribution when sharing derived samples. These starter projects contain no published benchmark scores.
