import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';

const COLLECTION_NAME = 'recommendations';

export const fetchUserRecommendations = async (uid) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('uid', '==', uid)
  );
  const querySnapshot = await getDocs(q);
  const items = querySnapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  }));
  return items.sort(
    (a, b) =>
      (b.createdAt?.toMillis?.() || (b.createdAt?.seconds || 0) * 1000) -
      (a.createdAt?.toMillis?.() || (a.createdAt?.seconds || 0) * 1000)
  );
};

export const createRecommendation = async (uid, data) => {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    uid,
    title: data.title.trim(),
    category: data.category,
    mood: data.mood,
    recommendedBy: data.recommendedBy.trim(),
    reason: (data.reason || '').trim(),
    mediaData: data.mediaData || null,
    status: 'Pendiente',
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const toggleRecommendationStatus = async (id, currentStatus) => {
  const nextStatus = currentStatus === 'Pendiente' ? 'Finalizado' : 'Pendiente';
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, { status: nextStatus });
  return nextStatus;
};

export const removeRecommendation = async (id) => {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
};