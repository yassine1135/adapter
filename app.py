"""Local, stateless PDF search with optional extractive reranking."""
from io import BytesIO
from pathlib import Path
import json
import os
import re
from threading import Lock

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, Form, HTTPException
from fastapi.responses import FileResponse
from pypdf import PdfReader
from tokenizers import Tokenizer

ROOT = Path(__file__).parent
MODEL = ROOT / 'model'
app = FastAPI(title='DocuMind AI')
tokenizer = Tokenizer.from_file(str(MODEL / 'tokenizer.json'))
tokenizer.enable_truncation(max_length=128)
tokenizer.enable_padding()
glossary = json.loads((ROOT / "glossary.json").read_text())
options = ort.SessionOptions()
options.intra_op_num_threads = 2
encoder = ort.InferenceSession(str(MODEL / 'model_quantized.onnx'), options,
                               providers=['CPUExecutionProvider'])
llm = None
lock = Lock()
if os.getenv('DOCUMIND_QWEN') == '1':
    from llama_cpp import Llama
    llm = Llama(model_path=str(MODEL / 'qwen.gguf'), n_ctx=2048,
                n_threads=3, verbose=False, chat_format='chatml')


def embed(texts):
    vectors = []
    for start in range(0, len(texts), 12):
        batch = tokenizer.encode_batch(texts[start:start+12])
        ids = np.array([t.ids for t in batch], dtype=np.int64)
        mask = np.array([t.attention_mask for t in batch], dtype=np.int64)
        inputs = dict(input_ids=ids, attention_mask=mask, token_type_ids=np.zeros_like(ids))
        hidden = encoder.run(None, {i.name: inputs[i.name] for i in encoder.get_inputs()})[0]
        pooled = (hidden * mask[..., None]).sum(axis=1)
        vectors.append(pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-9))
    return np.vstack(vectors)


def passages(data):
    if len(data) > 5_000_000:
        raise HTTPException(413, 'Choose a PDF under 5 MB.')
    parts = []
    try:
        pdf = PdfReader(BytesIO(data))
        if pdf.is_encrypted or len(pdf.pages) > 40:
            raise HTTPException(422, 'Choose an unlocked PDF of up to 40 pages.')
        for page, sheet in enumerate(pdf.pages, 1):
            lines = sheet.extract_text().splitlines()
            paragraph = ''
            for line in lines + ['']:
                line = line.strip()
                if paragraph and (not line or len(paragraph) < 35 or
                                  paragraph.endswith(('.', '!', '?', '؟'))):
                    for start in range(0, len(paragraph), 300):
                        parts.append((page, paragraph[start:start+360]))
                        if len(parts) > 240:
                            raise HTTPException(413, 'Too much text. Try a shorter excerpt.')
                        if start+360 >= len(paragraph):
                            break
                    paragraph = ''
                paragraph = (paragraph + ' ' + line).strip()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, 'Cannot read this PDF.') from exc
    result = [(p, s) for p, s in parts if len(s) >= 25]
    if not result:
        raise HTTPException(422, 'No usable text found. Scans need OCR first.')
    return result


def select(question, passage):
    # Only allow the model to select an existing sentence, never write new claims.
    sentences = re.split(r'(?<=[.!?؟])\s+', passage)
    if not llm or len(sentences) == 1:
        return passage
    choices = '\n'.join(f'{i+1}. {s}' for i, s in enumerate(sentences))
    prompt = f'Which sentence answers the question? Reply with its number only.\n{choices}\nQuestion: {question}'
    with lock:
        result = llm.create_chat_completion(messages=[dict(role='user', content=prompt)],
                                            temperature=0, max_tokens=5)
    number = result['choices'][0]['message']['content'].strip().rstrip('.')
    return dict(enumerate(sentences, 1)).get(int(number), passage) if number.isascii() and number.isdigit() else passage


@app.get('/')
def home():
    return FileResponse(ROOT / 'index.html')


@app.get('/sample.pdf')
def sample():
    return FileResponse(ROOT / 'Atlas-handbook.pdf')


@app.post('/ask')
def ask(document: bytes = File(), question: str = Form()):
    question = question.strip()
    if not 3 <= len(question) <= 300:
        raise HTTPException(400, 'Ask a question of 3 to 300 characters.')
    chunks = passages(document)
    vectors = embed([s for _, s in chunks])
    scores = vectors @ embed([question])[0]
    for term, aliases in glossary.items():
        if any(alias in question.casefold() for alias in [term, *aliases]):
            scores += np.array([0.22 if term in s.casefold() else 0 for _, s in chunks])
    best = int(scores.argmax())
    page, passage = chunks[best]
    info = dict(score=round(float(scores[best]), 3), passages=len(chunks), qwen=bool(llm))
    if scores[best] < 0.50:
        return dict(info, answer=None)
    info["related"] = [dict(page=chunks[i][0], source=chunks[i][1])
                       for i in scores.argsort()[::-1][1:3] if scores[i] >= 0.45]
    return dict(info, answer=select(question, passage), page=page, source=passage)
