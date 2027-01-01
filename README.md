# DocuMind AI

Search a PDF in your own language and jump to the matching page. This local FastAPI app returns the original text for review. It requires no paid API or cloud inference.

![DocuMind showing the hotel policy and page citation](preview.png)

## Run locally

Tested on Linux with Python 3.12. From this directory in a new terminal, run

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python download.py
python -m unittest -v
python -m uvicorn app:app --host 127.0.0.1 --port 8789
```

Open [the workspace](http://127.0.0.1:8789) or [API docs](http://127.0.0.1:8789/docs). The first download fetches about 130 MB from Hugging Face and checks SHA-256 hashes. Weights are excluded from Git. After setup the app runs offline.

Try the fictional [Atlas Studio handbook](Atlas-handbook.pdf).

| Question | Expected result |
|---|---|
| شحال ثمن الفندق فالليلة؟ | 800 MAD per night, page 2 |
| Combien de jours de congé annuel sont accordés ? | 22 days, page 3 |
| كم يوما يمكن العمل من المنزل؟ | Two days with approval, page 1 |
| What is the price of Bitcoin? | No close match |

```bash
curl -F document=@Atlas-handbook.pdf -F 'question=When are expenses due?' http://127.0.0.1:8789/ask
```

## How it works

1. The browser sends the PDF and question to the local server on each search. The app keeps no document database. Multipart handling can use temporary files.
2. pypdf extracts text by physical page. The app splits paragraphs into overlapping windows up to 360 characters, skipping fragments shorter than 25 characters.
3. [Multilingual MiniLM](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2) runs through ONNX Runtime with masked mean pooling and normalized embeddings. Inputs truncate at 128 tokens.
4. Cosine similarity ranks passages. A matching business term from [glossary.json](glossary.json) adds 0.22. Edit these example aliases for your own domain and restart. A score below 0.50 yields no match. Scores are heuristics and can exceed 1. They are not probabilities.
5. The answer is a passage or a sentence copied from extracted text. The page link uses the browser PDF viewer, which may ignore page anchors on some devices.

## Optional sentence selection

To let [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) select a sentence inside a multi-sentence match, install a C++ build toolchain and run

```bash
python -m pip install llama-cpp-python==0.3.16
python download.py --qwen
DOCUMIND_QWEN=1 python -m unittest -v
DOCUMIND_QWEN=1 python -m uvicorn app:app --port 8789
```

This downloads about 470 MB more. The model supplies a sentence number. If the number is invalid, the full passage appears. Always check the excerpt for conditions or exceptions.

## Scope

Use trusted, unlocked text PDFs up to 5 MB, 40 pages and 240 chunks. Scans need OCR. Tables, unusual layouts, short lines and similar policies may yield incomplete or incorrect results. No-match detection can miss unsupported questions. The sample tests cover a small fictional handbook. Evaluate on your own questions before business use.

Keep this single-user demo on localhost. File size is checked after upload. Public hosting would require authentication, request limits, isolated PDF processing and resource controls.

[Portfolio description and demo script](UPWORK.md)
