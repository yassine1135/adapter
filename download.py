"""Fetch pinned model artifacts. Only this setup step accesses the network."""
import hashlib
from pathlib import Path
import shutil
import sys
import urllib.request

root = Path(__file__).resolve().parent
folder = root / 'model'
folder.mkdir(exist_ok=True)
mini = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/' + (root/'revision.txt').read_text().strip()
files = [
    ('model_quantized.onnx', mini+'/onnx/model_quantized.onnx','66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc'),
    ('tokenizer.json',mini+'/tokenizer.json','b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441'),
]
if '--qwen' in sys.argv:
    files.append(('qwen.gguf','Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf','74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db'))

def valid(path, expected):
    if not path.exists():
        return False
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()==expected

for filename, url, digest in files:
    target = folder/filename
    if not valid(target,digest):
        print('Downloading', filename, flush=True)
        temp = folder/(filename+'.part')
        with urllib.request.urlopen('https://huggingface.co/'+url,timeout=120) as source, temp.open('wb') as f:
            shutil.copyfileobj(source, f)
        if not valid(temp,digest):
            raise RuntimeError('Checksum mismatch for '+filename)
        temp.replace(target)
    print('Verified',filename)
