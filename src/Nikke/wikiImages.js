// Character and island pictures are looked up on the Nikke wiki when they're shown and loaded
// straight from the wiki's image host. Nothing is downloaded into this repo. Lookups are batched
// (50 titles per request) and remembered in localStorage.
import { useEffect, useState } from "react";

const API = "https://nikke-goddess-of-victory-international.fandom.com/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&pithumbsize=400&titles=";
const KEY = "nikke_wiki_img_v1";

// Battle poses are wiki files named "<Name>_cover_idle.png", "<Name>_aim_idle_combat.png" and full body
// "<Name>_FB.png"; a form's name drops the colon ("Rapi: Red Hood" -> "Rapi_Red_Hood").
export const wikiFileKey = (page) => page.replace(/:/g, "").replaceAll(" ", "_");
const FILE_API = "https://nikke-goddess-of-victory-international.fandom.com/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url&iiurlwidth=260&titles=";
const files = {}; // "a|b" -> url of the first that exists ("" if none)
const norm = (f) => `File:${f.replaceAll("_", " ")}`;
// The URL of the first of these wiki files that exists, or "" if none; undefined while looking.
export function useWikiFile(candidates) {
  const id = candidates.join("|");
  const [url, setUrl] = useState(() => files[id] ?? cache[`F:${id}`]);
  useEffect(() => {
    if (url !== undefined) return undefined;
    let live = true;
    fetch(FILE_API + encodeURIComponent(candidates.map(norm).join("|")))
      .then((r) => r.json())
      .then((d) => {
        const found = Object.fromEntries(Object.values(d.query?.pages || {}).filter((pg) => pg.imageinfo).map((pg) => [pg.title, pg.imageinfo[0].thumburl || pg.imageinfo[0].url]));
        files[id] = candidates.map((f) => found[norm(f)]).find(Boolean) || "";
        cache[`F:${id}`] = files[id]; save();
        if (live) setUrl(files[id]);
      })
      .catch(() => { if (live) setUrl(""); }); // offline: fall back to the portrait
    return () => { live = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

// Our names that differ from the wiki's page titles.
const WIKI_TITLE = {};
export const wikiTitle = (name) => WIKI_TITLE[name] || name;

let cache = {};
try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cache = {}; }
const waiting = new Map(); // wiki title -> Set of setters
let timer = null;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage full or blocked: lookups just repeat */ }
}

async function flush() {
  timer = null;
  const titles = [...waiting.keys()].slice(0, 50);
  const found = {};
  let ok = false;
  try {
    const res = await fetch(API + encodeURIComponent(titles.join("|")));
    const q = (await res.json()).query || {};
    const norm = Object.fromEntries((q.normalized || []).map((n) => [n.from, n.to]));
    const redir = Object.fromEntries((q.redirects || []).map((r) => [r.from, r.to]));
    const thumbs = Object.fromEntries(Object.values(q.pages || {}).map((p) => [p.title, p.thumbnail?.source || ""]));
    for (const t of titles) { const n = norm[t] || t; found[t] = thumbs[redir[n] || n] || ""; }
    ok = true;
  } catch { /* offline: show the drawn art this session, ask again next time */ }
  for (const t of titles) {
    const url = found[t] || "";
    if (ok) cache[t] = url;
    for (const set of waiting.get(t) || []) set(url);
    waiting.delete(t);
  }
  if (ok) save();
  if (waiting.size) timer = setTimeout(flush, 30);
}

// Returns the picture URL for a wiki page title, "" if there is none, or undefined while loading.
export function useWikiImage(name) {
  const title = name ? wikiTitle(name) : "";
  const [url, setUrl] = useState(() => cache[title]);
  useEffect(() => {
    if (!title) return undefined;
    if (title in cache) { setUrl(cache[title]); return undefined; }
    if (!waiting.has(title)) waiting.set(title, new Set());
    waiting.get(title).add(setUrl);
    if (!timer) timer = setTimeout(flush, 30);
    return () => waiting.get(title)?.delete(setUrl);
  }, [title]);
  return url;
}
