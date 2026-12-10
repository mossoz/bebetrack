import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  collection,
  collectionGroup,
  query,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';

const SPACE = '0Syggp5DidotV1Je4Y7WkyFn9lxU375je2LC-F8KpMg';
const HASH = 'J52J0JZynZEbn-OojmGAIjU_ed7luTAKhIlmLeASMLE=';
const OTHER = 'N3kRFNK-jogeuGy7LQ00EJ84JYOeYvBLvpsuCRD5rpo';
const ID = '123e4567-e89b-42d3-a456-426614174000';
const good = () => ({ v: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'Y2lwaGVy', at: serverTimestamp() });

let env;
let db;
const event = (space = SPACE, id = ID) => doc(db, 'spaces', space, 'events', id);
const log = (space = SPACE) => doc(db, 'spaces', space);
const claim = () => doc(db, 'meta', 'claim');
const asAdmin = (fn) => env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));
const seedLog = (space = SPACE) => asAdmin((admin) => setDoc(doc(admin, 'spaces', space), { at: serverTimestamp() }));
// The first family's log predates per-passphrase logs: it is claimed project-wide.
const seedLegacyClaim = () => asAdmin((admin) => setDoc(doc(admin, 'meta', 'claim'), { h: HASH }));

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-bebetrack',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  db = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());

test('each passphrase can start its own log, once', async () => {
  await assertSucceeds(setDoc(log(SPACE), { at: serverTimestamp() }));
  await assertFails(setDoc(log(SPACE), { at: serverTimestamp() }));
  await assertSucceeds(setDoc(log(OTHER), { at: serverTimestamp() }));
});

test('a log marker is never readable, listable, changeable or deletable', async () => {
  await seedLog();
  await assertFails(getDoc(log()));
  await assertFails(getDocs(collection(db, 'spaces')));
  await assertFails(setDoc(log(), { at: serverTimestamp() }));
  await assertFails(deleteDoc(log()));
});

test('log marker shape', async () => {
  await assertFails(setDoc(log(), {}));
  await assertFails(setDoc(log(), { at: serverTimestamp(), x: 1 }));
  await assertFails(setDoc(log(), { at: Timestamp.fromMillis(0) }));
  await assertFails(setDoc(log('short'), { at: serverTimestamp() }));
  await assertFails(setDoc(log(`${SPACE}A`), { at: serverTimestamp() }));
  await assertFails(setDoc(log(SPACE.replace('0', '.')), { at: serverTimestamp() }));
});

test('events need a log', async () => {
  await assertFails(setDoc(event(), good()));
  await assertFails(getDocs(collection(db, 'spaces', SPACE, 'events')));
});

test('writes only to logs that exist', async () => {
  await seedLog();
  await assertSucceeds(setDoc(event(), good()));
  await assertFails(setDoc(event(OTHER), good()));
});

test('reads only in logs that exist', async () => {
  await seedLog();
  await assertSucceeds(getDoc(event()));
  await assertSucceeds(getDocs(query(collection(db, 'spaces', SPACE, 'events'), limit(5))));
  await assertFails(getDoc(event(OTHER)));
  await assertFails(getDocs(collection(db, 'spaces', OTHER, 'events')));
});

test('two families never see each other', async () => {
  await seedLog(SPACE);
  await seedLog(OTHER);
  await assertSucceeds(setDoc(event(SPACE), good()));
  await assertSucceeds(setDoc(event(OTHER), good()));
  await assertFails(getDocs(collectionGroup(db, 'events')));
});

test('the first family keeps working through the old project-wide claim', async () => {
  await seedLegacyClaim();
  await assertSucceeds(setDoc(event(), good()));
  await assertSucceeds(getDocs(collection(db, 'spaces', SPACE, 'events')));
  await assertFails(setDoc(event(OTHER), good()));
  // A new family still starts its own log alongside it.
  await assertSucceeds(setDoc(log(OTHER), { at: serverTimestamp() }));
  await assertSucceeds(setDoc(event(OTHER), good()));
});

test('the old claim is never creatable, readable, changeable or deletable', async () => {
  await assertFails(setDoc(claim(), { h: HASH }));
  await seedLegacyClaim();
  await assertFails(getDoc(claim()));
  await assertFails(setDoc(claim(), { h: HASH }));
  await assertFails(deleteDoc(claim()));
});

test('no collection group queries', async () => {
  await seedLog();
  await assertFails(getDocs(collectionGroup(db, 'events')));
});

test('record shape is enforced', async () => {
  await seedLog();
  const { at, ...noAt } = good();
  await assertFails(setDoc(event(), { ...good(), extra: 1 }));
  await assertFails(setDoc(event(), noAt));
  await assertFails(setDoc(event(), { ...good(), at: Timestamp.fromMillis(0) }));
  await assertFails(setDoc(event(), { ...good(), v: 2 }));
  await assertFails(setDoc(event(), { ...good(), iv: 'AAAAAAAAAAAAAAA' }));
  await assertFails(setDoc(event(), { ...good(), ct: '' }));
  await assertFails(setDoc(event(), { ...good(), ct: 'x'.repeat(4097) }));
  await assertSucceeds(setDoc(event(), { ...good(), ct: 'x'.repeat(4096) }));
  await assertFails(setDoc(event(SPACE, 'not-a-uuid'), good()));
});

test('updates allowed, deletes not', async () => {
  await seedLog();
  await assertSucceeds(setDoc(event(), good()));
  await assertSucceeds(setDoc(event(), { ...good(), ct: 'bmV3' }));
  await assertFails(deleteDoc(event()));
});
