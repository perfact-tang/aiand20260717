import {
  getStorage,
  ref,
  uploadBytesResumable,
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js';
import { app } from './firebase-auth.js';

const storage = getStorage(app);

function uploadRecording(userId, recordingId, fileName, audioBlob, onProgress) {
  if (!userId || !recordingId || !fileName || !audioBlob?.size) {
    return Promise.reject(new Error('The recording upload is missing required data.'));
  }

  const fullPath = `record/${userId}/${recordingId}-${fileName}`;
  const storageRef = ref(storage, fullPath);
  const uploadTask = uploadBytesResumable(storageRef, audioBlob, {
    contentType: audioBlob.type || 'application/octet-stream',
    customMetadata: {
      ownerUid: userId,
      recordingId,
    },
  });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress?.(progress);
      },
      reject,
      () => resolve({
        bucket: uploadTask.snapshot.ref.bucket,
        fullPath: uploadTask.snapshot.ref.fullPath,
      }),
    );
  });
}

export { storage, uploadRecording };
