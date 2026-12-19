#!/usr/bin/env python3
"""jobs/<id>.json 의 prompt/negative 태그를 단보루 태그 DB와 대조하는 참고용 검사기(표준 라이브러리만).

사용: python3 prompt-guide/tools/check_job_tags.py jobs/<id>.json
- NovelAI 가중치(`1.2::...::`, `-5::...::`), `artist:` 태그, `year 2024`는 사전 조회에서 뺀다.
- 사전에 없는 태그와 가장 비슷한 표기를 보여 준다. 순서 규칙(작가 블록은 맨 끝)과 토큰 길이(어림 512)도 알려 준다.
- 참고용이라 항상 종료 코드 0.
"""
import difflib
import json
import os
import re
import sys

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
# NovelAI 고유 · 사전 밖 태그(Creator rough/app.js tagIdx 와 같은 목록)
EXTRA = ["no text", "very aesthetic", "masterpiece", "best quality", "amazing quality",
         "location", "photo background", "year 2024", "year 2025"]
TOKEN_LIMIT = 512


def norm(tag):
    t = tag.strip().lower().replace("_", " ").replace("\\(", "(").replace("\\)", ")")
    return re.sub(r"\s+", " ", t).strip()


def load_vocab():
    with open(os.path.join(DATA, "danbooru-ko.json"), encoding="utf-8") as f:
        vocab = {norm(r[0]) for r in json.load(f)["rows"]}
    try:
        with open(os.path.join(DATA, "nai-db.json"), encoding="utf-8") as f:
            for r in json.load(f)["nai"].get("tags", []):
                t = norm(str(r[1]))
                if t and "::" not in t:
                    vocab.add(t)
    except (OSError, KeyError, ValueError):
        pass
    vocab.update(EXTRA)
    return vocab


WEIGHT_OPEN = re.compile(r"(-?\d*\.?\d+)::")


def parse(prompt):
    """[(원문 태그, 가중치 또는 None)] 순서대로. `a::x, y::` 묶음은 안의 태그마다 가중치를 붙인다."""
    out, weight = [], None
    pos = 0
    s = prompt or ""
    for m in re.finditer(r"(-?\d*\.?\d+)::|::", s):
        out += [(t, weight) for t in split(s[pos:m.start()])]
        weight = float(m.group(1)) if m.group(1) else None
        pos = m.end()
    out += [(t, weight) for t in split(s[pos:])]
    return out


def split(chunk):
    return [t.strip().strip("{}[]() ").strip() for t in chunk.split(",") if t.strip().strip("{}[]() ").strip()]


def is_artist(tag):
    return norm(tag).startswith("artist:")


def is_year(tag):
    return re.fullmatch(r"year \d{4}", norm(tag)) is not None


def est_tokens(text):
    """Creator nai-api.js 와 같은 어림: 영어 5자 ≈ 1토큰, 쉼표·숫자·기호 1토큰."""
    n = 0
    for w in re.findall(r"[A-Za-z]+|\d+(?:\.\d+)?|[^\sA-Za-z\d]", text or ""):
        n += max(1, -(-len(w) // 5)) if w[0].isalpha() else 1
    return n


def check_order(items):
    """작가 블록이 끝에 모여 있는지. 첫 artist: 뒤에 작가·year·음수 가중치 태그가 아닌 것이 있으면 돌려준다."""
    first = next((i for i, (t, _) in enumerate(items) if is_artist(t)), None)
    if first is None:
        return None, []
    stray = [t for t, w in items[first + 1:] if not (is_artist(t) or is_year(t) or (w is not None and w < 0))]
    return first, stray


def report(label, items, vocab, out):
    unknown = []
    seen = set()
    for t, _ in items:
        if is_artist(t) or is_year(t):
            continue
        n = norm(t)
        if n in vocab or n in seen:
            continue
        seen.add(n)
        unknown.append(t)
    print(f"[{label}] 태그 {len(items)}개 · 사전에 없는 것 {len(unknown)}개", file=out)
    pool = sorted(vocab)
    for t in unknown:
        near = difflib.get_close_matches(norm(t), pool, n=3, cutoff=0.8)
        print(f"  ? {t}" + (f"  → 비슷한 표기: {', '.join(near)}" if near else "  (비슷한 표기 없음)"), file=out)
    return unknown


def main(argv, out=sys.stdout):
    if len(argv) != 2:
        print("사용: check_job_tags.py jobs/<id>.json", file=out)
        return 0
    try:
        with open(argv[1], encoding="utf-8") as f:
            job = json.load(f)
    except (OSError, ValueError) as e:
        print(f"읽기 실패: {e}", file=out)
        return 0
    vocab = load_vocab()
    pos, neg = parse(job.get("prompt", "")), parse(job.get("negative", ""))
    print(f"== {job.get('id', argv[1])} (사전 {len(vocab)}개 표기)", file=out)
    report("prompt", pos, vocab, out)
    report("negative", neg, vocab, out)
    first, stray = check_order(pos)
    if first is None:
        print("[순서] artist: 태그 없음", file=out)
    elif stray:
        print(f"[순서] 경고: 작가 블록 뒤에 일반 태그가 있어요 → {', '.join(stray)}", file=out)
    else:
        print("[순서] 작가 블록이 끝에 있음 (OK)", file=out)
    total = est_tokens(job.get("prompt", ""))
    state = "초과 위험" if total > TOKEN_LIMIT else ("90% 넘음" if total > TOKEN_LIMIT * 0.9 else "OK")
    print(f"[길이] prompt 어림 {total}토큰 / {TOKEN_LIMIT} ({state}; 캐릭터 프롬프트는 합산)", file=out)
    free = (job.get("model") == "nai-diffusion-4-5-full" and job.get("steps", 28) <= 28
            and job.get("width", 0) * job.get("height", 0) <= 1024 * 1024)
    print(f"[Opus 무료 조건] {'충족(모델·스텝·크기만 확인, 장수·참고 이미지는 별도)' if free else '불충분 → Anlas 가능'}", file=out)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
