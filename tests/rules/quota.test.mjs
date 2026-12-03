// Upload-quota rules tests. Run: npm run test:rules (needs Java 11+ for the emulator).
import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { Bytes, deleteDoc, doc, getDoc, increment, setDoc, updateDoc, writeBatch } from "firebase/firestore";

const env = await initializeTestEnvironment({
  projectId: "demo-pinstack",
  firestore: { rules: readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 },
});

const QUOTA = 100 * 1024 * 1024;
const alice = env.authenticatedContext("alice", { email: "alice@x.com", email_verified: true }).firestore();
const bob = env.authenticatedContext("bob", { email: "bob@x.com", email_verified: true }).firestore();
const carol = env.authenticatedContext("carol", { email: "carol@x.com", email_verified: true }).firestore();

let pass = 0, fail = 0;
const t = async (name, fn) => {
  try { await fn(); pass++; console.log("  ok  ", name); }
  catch (e) { fail++; console.log("  FAIL", name, "-", e.message.split("\n")[0]); }
};

const seed = async (fn) => env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
await seed((db) => setDoc(doc(db, "ideaFolders/f1"), {
  name: "F", nameLower: "f", ownerId: "alice",
  members: { "bob@x.com": "editor", "carol@x.com": "viewer" }, memberEmails: ["bob@x.com", "carol@x.com"],
}));

const meta = (uid, size, extra = {}) => ({
  mime: "image/png", name: "a.png", size, chunks: Math.max(1, Math.ceil(size / 1_000_000)),
  uploaderUid: uid, complete: false, ...extra,
});
const reserve = (db, uid, id, size, { charge = size, metaOver = {}, lastAsset = id } = {}) => {
  const b = writeBatch(db);
  b.set(doc(db, `ideaFolders/f1/assets/${id}`), meta(uid, size, metaOver));
  b.set(doc(db, `usage/${uid}`), { bytes: increment(charge), lastFolder: "f1", lastAsset }, { merge: true });
  return b.commit();
};
const chunk = (db, id, i, n = 10) => setDoc(doc(db, `ideaFolders/f1/assets/${id}/chunks/${i}`), { data: Bytes.fromUint8Array(new Uint8Array(n)) });
const usage = async (uid) => { let v; await env.withSecurityRulesDisabled(async (c) => { v = (await getDoc(doc(c.firestore(), `usage/${uid}`))).data()?.bytes; }); return v; };
const refund = (db, uid, id, size) => {
  const b = writeBatch(db);
  b.delete(doc(db, `ideaFolders/f1/assets/${id}`));
  b.update(doc(db, `usage/${uid}`), { bytes: increment(-size), lastFolder: "f1", lastAsset: id });
  return b.commit();
};

console.log("Upload flow");
await t("owner reserves asset + charges quota", () => assertSucceeds(reserve(alice, "alice", "a1", 1_500_000)));
await t("usage == 1.5MB", async () => { if ((await usage("alice")) !== 1_500_000) throw new Error(String(await usage("alice"))); });
await t("uploader writes chunk 0 and 1", async () => { await assertSucceeds(chunk(alice, "a1", 0, 1_000_000)); await assertSucceeds(chunk(alice, "a1", 1, 500_000)); });
await t("chunk beyond count rejected", () => assertFails(chunk(alice, "a1", 2)));
await t("chunk > 1,000,000 bytes rejected", () => assertFails(chunk(alice, "a1", 0, 1_000_001)));
await t("other editor can't write uploader's chunks", () => assertFails(chunk(bob, "a1", 1)));
await t("non-uploader can't mark complete", () => assertFails(updateDoc(doc(bob, "ideaFolders/f1/assets/a1"), { complete: true })));
await t("uploader marks complete", () => assertSucceeds(updateDoc(doc(alice, "ideaFolders/f1/assets/a1"), { complete: true })));
await t("chunk write after complete rejected", () => assertFails(chunk(alice, "a1", 1)));
await t("viewer can read asset", () => assertSucceeds(getDoc(doc(carol, "ideaFolders/f1/assets/a1"))));
await t("viewer can't upload", () => assertFails(reserve(carol, "carol", "c1", 100)));
await t("can read own usage, not others'", async () => { await assertSucceeds(getDoc(doc(alice, "usage/alice"))); await assertFails(getDoc(doc(bob, "usage/alice"))); });

console.log("Cheating attempts");
await t("asset without quota charge rejected", () => assertFails(setDoc(doc(alice, "ideaFolders/f1/assets/x1"), meta("alice", 100))));
await t("undercharging rejected", () => assertFails(reserve(alice, "alice", "x2", 2_000_000, { charge: 1 })));
await t("understated size vs chunk count rejected", () => assertFails(reserve(alice, "alice", "x3", 10, { metaOver: { chunks: 9 } })));
await t("file > 8 MiB rejected", () => assertFails(reserve(alice, "alice", "x4", 9_000_000)));
await t("charge pointing at another asset rejected", () => assertFails(reserve(alice, "alice", "x5", 100, { lastAsset: "a1" })));
await t("two equal assets for one charge rejected", () => {
  const b = writeBatch(alice);
  b.set(doc(alice, "ideaFolders/f1/assets/x6"), meta("alice", 500));
  b.set(doc(alice, "ideaFolders/f1/assets/x7"), meta("alice", 500));
  b.set(doc(alice, "usage/alice"), { bytes: increment(500), lastFolder: "f1", lastAsset: "x6" }, { merge: true });
  return assertFails(b.commit());
});
await t("lowering own usage directly rejected", () => assertFails(updateDoc(doc(alice, "usage/alice"), { bytes: 0 })));
await t("lowering usage via fake refund (asset not deleted) rejected", () => assertFails(updateDoc(doc(alice, "usage/alice"), { bytes: increment(-1_500_000), lastFolder: "f1", lastAsset: "a1" })));
await t("deleting usage doc rejected", () => assertFails(deleteDoc(doc(alice, "usage/alice"))));
await t("charging someone else's quota rejected", () => assertFails(reserve(bob, "alice", "x8", 100)));
await t("deleting asset while chunks remain rejected", () => assertFails(refund(alice, "alice", "a1", 1_500_000)));
await t("over quota rejected", async () => {
  await seed((db) => setDoc(doc(db, "usage/bob"), { bytes: QUOTA - 100, lastFolder: "f1", lastAsset: "seed" }));
  await assertFails(reserve(bob, "bob", "b-big", 101));
});
await t("exactly at quota allowed", () => assertSucceeds(reserve(bob, "bob", "b-fit", 100)));

console.log("Deletion and refund");
await t("delete chunks, then asset + refund", async () => {
  await assertSucceeds(deleteDoc(doc(alice, "ideaFolders/f1/assets/a1/chunks/0")));
  await assertSucceeds(deleteDoc(doc(alice, "ideaFolders/f1/assets/a1/chunks/1")));
  await assertSucceeds(refund(alice, "alice", "a1", 1_500_000));
});
await t("usage back to 0", async () => { if ((await usage("alice")) !== 0) throw new Error(String(await usage("alice"))); });
await t("double refund rejected", () => assertFails(updateDoc(doc(alice, "usage/alice"), { bytes: increment(-1), lastFolder: "f1", lastAsset: "a1" })));
await t("another editor can delete + refund the uploader", async () => {
  await assertSucceeds(reserve(alice, "alice", "a2", 300));
  await assertSucceeds(chunk(alice, "a2", 0, 300));
  await assertSucceeds(deleteDoc(doc(bob, "ideaFolders/f1/assets/a2/chunks/0")));
  await assertSucceeds(refund(bob, "alice", "a2", 300));
  if ((await usage("alice")) !== 0) throw new Error("usage " + (await usage("alice")));
});
await t("refund larger than asset size rejected", async () => {
  await assertSucceeds(reserve(alice, "alice", "a3", 300));
  await assertFails(refund(alice, "alice", "a3", 5000));
});
await t("legacy asset (no uploaderUid) deletable by editor", async () => {
  await seed((db) => setDoc(doc(db, "ideaFolders/f1/assets/legacy"), { mime: "image/png", name: "", size: 5, chunks: 1 }));
  await assertSucceeds(deleteDoc(doc(bob, "ideaFolders/f1/assets/legacy")));
});

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);

