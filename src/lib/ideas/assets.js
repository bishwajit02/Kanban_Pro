/**
 * Full-quality originals (images, videos, files) are stored in Firestore as raw
 * byte chunks so the app works on the free Spark plan without Firebase Storage.
 * Items on the canvas only carry a small thumbnail; the original is fetched on
 * demand.
 *
 *   ideaFolders/{folderId}/assets/{assetId}            { mime, name, size, chunks, uploaderUid, complete }
 *   ideaFolders/{folderId}/assets/{assetId}/chunks/{i} { data: Bytes }
 *   usage/{uid}                                        { bytes, lastFolder, lastAsset }
 *
 * Every upload is charged to the uploader's usage/{uid} counter in the same
 * batch that creates the asset, and refunded in the batch that deletes it.
 * firestore.rules enforces both, so the per-user quota can't be bypassed.
 * Keep the limits below in sync with firestore.rules.
 */
import { Bytes, collection, doc, getDoc, getDocs, increment, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { auth, db } from "../../config/firebase";

const CHUNK_BYTES = 1_000_000; // under Firestore's 1 MiB document limit
const CHUNKS_PER_BATCH = 8; // keeps each commit under the 10 MiB request limit
export const MAX_ASSET_BYTES = 8 * 1024 * 1024; // at most 9 chunks (firestore.rules)
export const USER_QUOTA_BYTES = 100 * 1024 * 1024;

const assetRef = (folderId, assetId) => doc(db, "ideaFolders", folderId, "assets", assetId);
const chunkCol = (folderId, assetId) => collection(db, "ideaFolders", folderId, "assets", assetId, "chunks");
const usageRef = (uid) => doc(db, "usage", uid);

/** Bytes of originals the user has uploaded (across all folders). */
export const getUsage = async (uid) => {
  const snap = await getDoc(usageRef(uid));
  return snap.exists() ? snap.data().bytes || 0 : 0;
};

export class QuotaError extends Error {}

/** Throw a QuotaError if the signed-in user can't fit `size` more bytes. */
export const checkQuota = async (size) => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You're signed out.");
  const used = await getUsage(uid);
  if (used + size > USER_QUOTA_BYTES) {
    throw new QuotaError(
      `Storage full: you've used ${formatBytes(used)} of ${formatBytes(USER_QUOTA_BYTES)}. Delete some uploads to free space.`
    );
  }
};

export const uploadAsset = async (folderId, assetId, blob, { name = "", onProgress } = {}) => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You're signed out.");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length > MAX_ASSET_BYTES) {
    throw new Error(`${name || "That file"} is larger than ${formatBytes(MAX_ASSET_BYTES)}.`);
  }
  await checkQuota(bytes.length);
  const chunks = Math.max(1, Math.ceil(bytes.length / CHUNK_BYTES));

  // 1. Reserve: create the (incomplete) asset and charge the quota atomically.
  const reserve = writeBatch(db);
  reserve.set(assetRef(folderId, assetId), {
    mime: blob.type || "application/octet-stream",
    name,
    size: bytes.length,
    chunks,
    uploaderUid: uid,
    complete: false,
    createdAt: serverTimestamp(),
  });
  reserve.set(
    usageRef(uid),
    { bytes: increment(bytes.length), lastFolder: folderId, lastAsset: assetId },
    { merge: true }
  );
  await reserve.commit();

  try {
    // 2. Upload the chunks.
    for (let start = 0; start < chunks; start += CHUNKS_PER_BATCH) {
      const batch = writeBatch(db);
      for (let i = start; i < Math.min(start + CHUNKS_PER_BATCH, chunks); i++) {
        const slice = bytes.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES);
        batch.set(doc(chunkCol(folderId, assetId), String(i)), { data: Bytes.fromUint8Array(slice) });
      }
      await batch.commit();
      onProgress?.(Math.min(1, (start + CHUNKS_PER_BATCH) / chunks));
    }
    // 3. Mark complete; readers treat incomplete assets as "still uploading".
    await updateDoc(assetRef(folderId, assetId), { complete: true });
  } catch (err) {
    deleteAsset(folderId, assetId).catch(() => {}); // release the reserved quota
    throw err;
  }
};

const cache = new Map(); // assetId -> Promise<{ url, mime, name, size }>

export const loadAsset = (folderId, assetId) => {
  if (!cache.has(assetId)) {
    const promise = (async () => {
      const meta = await getDoc(assetRef(folderId, assetId));
      // Assets from before the quota have no `complete` field and are complete.
      if (!meta.exists() || meta.data().complete === false) {
        throw new Error("This file is still uploading or was removed.");
      }
      const { chunks, mime, name, size } = meta.data();
      const parts = await Promise.all(
        Array.from({ length: chunks }, (_, i) => getDoc(doc(chunkCol(folderId, assetId), String(i))))
      );
      const blob = new Blob(
        parts.map((p) => p.data().data.toUint8Array()),
        { type: mime }
      );
      return { url: URL.createObjectURL(blob), mime, name, size };
    })();
    promise.catch(() => cache.delete(assetId));
    cache.set(assetId, promise);
  }
  return cache.get(assetId);
};

/** Delete batches of refs, 400 at a time (Firestore allows 500 per batch). */
export const deleteRefs = async (refs) => {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
};

/** Delete an original and refund its size to whoever uploaded it. */
export const deleteAsset = async (folderId, assetId) => {
  const ref = assetRef(folderId, assetId);
  const [meta, chunks] = await Promise.all([getDoc(ref), getDocs(chunkCol(folderId, assetId))]);
  // Chunks go first: the rules only allow deleting the asset once they're gone.
  await deleteRefs(chunks.docs.map((d) => d.ref));
  const { uploaderUid, size } = meta.exists() ? meta.data() : {};
  if (uploaderUid && typeof size === "number") {
    const batch = writeBatch(db);
    batch.delete(ref);
    batch.update(usageRef(uploaderUid), { bytes: increment(-size), lastFolder: folderId, lastAsset: assetId });
    await batch.commit();
  } else if (meta.exists()) {
    await deleteRefs([ref]); // legacy asset without quota accounting
  }
  const cached = cache.get(assetId);
  cache.delete(assetId);
  cached?.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});
};

// ---- Thumbnails -------------------------------------------------------------

let webpSupport;
const encode = (canvas, quality) => {
  if (webpSupport === undefined) {
    webpSupport = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  }
  return canvas.toDataURL(webpSupport ? "image/webp" : "image/jpeg", quality);
};

/** Scale so the shorter side is `shortSide` px (e.g. 1080p -> 360p), capping the long side. */
const thumbSize = (w, h, shortSide = 360, maxLong = 1280) => {
  const scale = Math.min(1, shortSide / Math.min(w, h), maxLong / Math.max(w, h));
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
};

const drawToCanvas = (source, w, h, background) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
};

const loadImage = (blob) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That image couldn't be read."));
    };
    img.src = url;
  });

export const makeImageThumb = async (blob) => {
  const { img, url } = await loadImage(blob);
  try {
    const width = img.naturalWidth || 800;
    const height = img.naturalHeight || 600;
    const [tw, th] = thumbSize(width, height);
    return { dataUrl: encode(drawToCanvas(img, tw, th), 0.8), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Re-encode oversized images so the original still fits the asset limit. */
export const prepareOriginal = async (file) => {
  if (file.size <= MAX_ASSET_BYTES) return file;
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name} is larger than ${formatBytes(MAX_ASSET_BYTES)}.`);
  }
  const { img, url } = await loadImage(file);
  try {
    // Step down resolution and quality until the JPEG fits the per-file limit.
    for (const [side, quality] of [[4096, 0.92], [3072, 0.88], [2048, 0.85]]) {
      const [w, h] = thumbSize(img.naturalWidth, img.naturalHeight, side, side);
      const canvas = drawToCanvas(img, w, h, "#fff");
      const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
      if (blob && blob.size <= MAX_ASSET_BYTES) {
        return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
      }
    }
    throw new Error(`${file.name} is too large to upload.`);
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const makeVideoThumb = (blob) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const done = (fn) => (arg) => {
      URL.revokeObjectURL(url);
      fn(arg);
    };
    const fail = done(() => reject(new Error("That video couldn't be read in this browser.")));
    video.onerror = fail;
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 0) / 2);
    };
    video.onseeked = () => {
      const width = video.videoWidth || 640;
      const height = video.videoHeight || 360;
      const [tw, th] = thumbSize(width, height);
      done(resolve)({
        dataUrl: encode(drawToCanvas(video, tw, th, "#000"), 0.75),
        width,
        height,
        duration: video.duration,
      });
    };
    video.src = url;
  });

export const formatBytes = (n = 0) => {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
};
