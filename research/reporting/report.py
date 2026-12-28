"""Retrieve a recorded metric and generate an explanation using a local Ollama model."""
import json
import sys
from urllib.request import Request, urlopen

if __name__ == "__main__":
    path, key = sys.argv[1:3]
    with open(path, encoding="utf-8") as file:
        records = json.load(file)
    if key not in records:
        print("No supporting run record for this metric.")
        sys.exit(0)
    evidence = json.dumps({key: records[key]})
    prompt = f"Explain this experiment metric in one sentence. Use only this record: {evidence}"
    req = Request("http://localhost:11434/api/generate",
                  data=json.dumps({"model": sys.argv[3], "prompt": prompt, "stream": False}).encode(),
                  headers={"Content-Type": "application/json"})
    print(f"Recorded evidence: {path}#{key} = {records[key]}")
    with urlopen(req, timeout=120) as response:
        print("Generated interpretation:", json.load(response)["response"])
