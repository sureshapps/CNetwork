#!/usr/bin/env python3
"""Collect cartoon channels with YouTube Data API v3. Resumable: each run continues where the last stopped."""
import json, os, sys, datetime, urllib.parse, urllib.request, urllib.error
from pathlib import Path

KEY = os.environ.get("YOUTUBE_API_KEY") or sys.exit("Set YOUTUBE_API_KEY")
DATA = Path(__file__).resolve().parent.parent / "data"
OUT, STATE = DATA / "channels.json", DATA / "search_state.json"
BUDGET = int(os.environ.get("SEARCH_CALLS", "100"))  # search.list default daily limit

QUERIES = ["cartoon", "cartoons for kids", "cartoon network", "animated series", "animation channel",
  "kids cartoon", "nursery rhymes cartoon", "funny cartoon", "3d cartoon", "2d animation cartoon",
  "classic cartoons", "moral stories cartoon", "superhero cartoon", "animal cartoon",
  "kartun", "kartun kanak-kanak", "animasi", "kartun melayu", "kartun anak",
  "कार्टून", "கார்ட்டூன்", "কার্টুন", "کارٹون", "کرتون", "动画片", "アニメ カートゥーン", "만화 애니메이션",
  "การ์ตูน", "hoạt hình", "dibujos animados", "desenho animado", "dessin animé", "zeichentrick",
  "мультфильмы", "çizgi film"]

class QuotaDone(Exception):
    pass

def api(path, **params):
    url = f"https://www.googleapis.com/youtube/v3/{path}?" + urllib.parse.urlencode({**params, "key": KEY})
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        if e.code in (403, 429) and ("quota" in body.lower() or "rateLimit" in body):
            raise QuotaDone
        raise SystemExit(f"API error {e.code}: {body[:400]}")

def load(path, default):
    return json.loads(path.read_text("utf-8")) if path.exists() else default

def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1), "utf-8")

def search(ids, state):
    calls = 0
    if all(state.get(q, "") is None for q in QUERIES):
        state.clear()  # full sweep finished: start over to find new channels
    for q in QUERIES:
        while calls < BUDGET and state.get(q, "") is not None:
            extra = {"pageToken": state[q]} if state.get(q) else {}
            res = api("search", part="snippet", type="channel", q=q, maxResults=50, **extra)
            calls += 1
            ids.update(i["id"]["channelId"] for i in res.get("items", []))
            state[q] = res.get("nextPageToken")
    return calls

def details(ids):
    out, ids = [], sorted(ids)
    for n in range(0, len(ids), 50):
        res = api("channels", part="snippet,statistics", id=",".join(ids[n:n+50]), maxResults=50)
        for c in res.get("items", []):
            s, st = c["snippet"], c.get("statistics", {})
            thumbs = s.get("thumbnails", {})
            out.append({"id": c["id"], "title": s["title"], "handle": s.get("customUrl", ""),
              "country": s.get("country", ""), "description": s.get("description", "")[:200],
              "thumb": (thumbs.get("medium") or thumbs.get("default") or {}).get("url", ""),
              "subscribers": None if st.get("hiddenSubscriberCount") else int(st.get("subscriberCount", 0)),
              "videos": int(st.get("videoCount", 0)), "views": int(st.get("viewCount", 0))})
    return sorted(out, key=lambda c: c["subscribers"] or 0, reverse=True)

def main():
    DATA.mkdir(exist_ok=True)
    old = load(OUT, {"channels": []})
    ids, state = {c["id"] for c in old["channels"]}, load(STATE, {})
    try:
        print("search calls:", search(ids, state))
    except QuotaDone:
        print("search quota reached")
    try:
        channels = details(ids)  # also refreshes stored stats
    except QuotaDone:
        sys.exit("General quota reached; nothing saved. Run again after the reset.")
    save(OUT, {"updated": datetime.date.today().isoformat(), "channels": channels})
    save(STATE, state)
    print(len(channels), "channels saved")

if __name__ == "__main__":
    main()
