// Pictures the player pastes or uploads for a character's moods. Kept in this device's IndexedDB
// (too big for the save file), shrunk to at most 600px so a few hundred fit easily. A pick refers
// to one as "local:<id>".
const DB = "op_images";
const STORE = "img";

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.85));
}

// Stores an image File/Blob; returns its pick ("local:<id>").
export async function saveImage(file) {
  if (!file?.type?.startsWith("image/")) throw new Error("That isn't an image.");
  const blob = await shrink(file);
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  return `local:${id}`;
}

// An object URL for a stored image, or "" if it's gone (another device, cleared site data).
export async function loadImage(pick) {
  const id = pick.slice(6);
  const db = await open();
  const blob = await new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return blob ? URL.createObjectURL(blob) : "";
}
