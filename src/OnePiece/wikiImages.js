// Character and island pictures are looked up on the One Piece Wiki when they're shown and loaded
// straight from the wiki's image host. Nothing is downloaded into this repo. Lookups are batched
// (50 titles per request) and remembered in localStorage.
import { useEffect, useState } from "react";
import { loadImage } from "./localImages.js";

const API = "https://onepiece.fandom.com/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&pithumbsize=400&titles=";
const KEY = "op_wiki_img_v1";

// Our names that differ from the wiki's page titles.
const WIKI_TITLE = {
  "Dr. Vegapunk (Stella)": "Vegapunk", "Saint Shamrock": "Figarland Shamrock", "Saint Manmayer Gunko": "Manmayer Gunko", "Saint Manmayer Gurou": "Manmayer Gurou", "Saint Shepherd Sommers": "Shepherd Sommers", "Saint Rimoshifu Killingham": "Rimoshifu Killingham", "Saint Satchels Maffey": "Satchels Maffey", "Saint Mjosgard": "Donquixote Mjosgard", "Alabasta Kingdom": "Arabasta Kingdom", "New Marine HQ": "Marine Headquarters",
};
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

// A specific wiki file ("File:Nami Furious with Brook.png") → its image URL at 400px wide. Used for
// the mood pictures. Remembered in localStorage like page pictures; "" if the file is gone.
const FILE_KEY = "op_wiki_file_v1";
let files = {};
try { files = JSON.parse(localStorage.getItem(FILE_KEY)) || {}; } catch { files = {}; }
export function useWikiFile(file) {
  const [url, setUrl] = useState(() => (file?.startsWith("http") ? file : files[file]));
  useEffect(() => {
    if (!file || file.startsWith("http")) { setUrl(file || ""); return undefined; }
    if (file.startsWith("local:")) { // a picture pasted or uploaded on this device
      let live = true;
      loadImage(file).then((u) => live && setUrl(u)).catch(() => live && setUrl(""));
      return () => { live = false; };
    }
    if (file in files) { setUrl(files[file]); return undefined; }
    let live = true;
    fetch(`https://onepiece.fandom.com/api.php?action=query&format=json&origin=*&redirects=1&prop=imageinfo&iiprop=url&iiurlwidth=400&titles=${encodeURIComponent(file)}`)
      .then((r) => r.json())
      .then((j) => {
        const found = Object.values(j.query?.pages || {})[0]?.imageinfo?.[0]?.thumburl || "";
        files[file] = found;
        try { localStorage.setItem(FILE_KEY, JSON.stringify(files)); } catch { /* storage full: look it up again next time */ }
        if (live) setUrl(found);
      })
      .catch(() => live && setUrl("")); // offline: fall back this session, retry next time
    return () => { live = false; };
  }, [file]);
  return url;
}
