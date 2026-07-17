import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';
import { app } from './firebase-auth.js';

const db = getFirestore(app);

function normalizeAICalling(documentSnapshot) {
  const data = documentSnapshot.data();

  return {
    documentId: documentSnapshot.id,
    aicallingid: typeof data.aicallingid === 'string' ? data.aicallingid : '',
    info: typeof data.info === 'string' ? data.info : '',
    sort: typeof data.sort === 'number' ? data.sort : 0,
    title: typeof data.title === 'string' ? data.title : 'Untitled caller',
  };
}

function subscribeToAICalling(userId, onData, onError) {
  const collectionRef = collection(db, 'users', userId, 'aicalling');
  const orderedQuery = query(collectionRef, orderBy('sort', 'asc'));

  return onSnapshot(
    orderedQuery,
    (snapshot) => {
      const items = snapshot.docs.map(normalizeAICalling);

      onData(items);
    },
    onError,
  );
}

async function getAICallingDetail(userId, { documentId, aicallingid }) {
  if (documentId) {
    const snapshot = await getDoc(doc(db, 'users', userId, 'aicalling', documentId));
    return snapshot.exists() ? normalizeAICalling(snapshot) : null;
  }

  if (!aicallingid) return null;

  const collectionRef = collection(db, 'users', userId, 'aicalling');
  const detailQuery = query(collectionRef, where('aicallingid', '==', aicallingid), limit(1));
  const snapshot = await getDocs(detailQuery);
  return snapshot.empty ? null : normalizeAICalling(snapshot.docs[0]);
}

async function createRecording(userId, recording) {
  if (!userId || !recording?.id || !recording?.storageUri) {
    throw new Error('A user ID, recording ID, and Storage URI are required.');
  }

  const recordingRef = doc(db, 'users', userId, 'recordings', recording.id);
  const processingRef = doc(db, 'record', recording.id);
  const batch = writeBatch(db);

  batch.set(recordingRef, {
    ...recording,
    updateite: serverTimestamp(),
  });

  batch.set(processingRef, {
    googleDocId: recording.googleDocId || '',
    googleDocUrl: recording.googleDocUrl || '',
    language: recording.language,
    projectID: app.options.projectId || '',
    recordFile: recording.storageUri,
    state: recording.state,
    updateite: serverTimestamp(),
  });

  await batch.commit();
  return { processingRef, recordingRef };
}

function waitForRecordingCompletion(userId, recordingId, onState) {
  const recordingRef = doc(db, 'users', userId, 'recordings', recordingId);

  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    unsubscribe = onSnapshot(
      recordingRef,
      (snapshot) => {
        if (!snapshot.exists()) return;
        const data = snapshot.data();
        onState?.(data.state || 'pending', data);

        if (data.state === 'success') {
          unsubscribe();
          resolve(data);
        } else if (data.state === 'failed') {
          unsubscribe();
          const error = new Error(data.errorMessage || 'Backend processing failed.');
          error.code = 'processing-failed';
          reject(error);
        }
      },
      (error) => {
        unsubscribe();
        reject(error);
      },
    );
  });
}

export {
  createRecording,
  db,
  getAICallingDetail,
  subscribeToAICalling,
  waitForRecordingCompletion,
};
