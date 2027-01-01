declare module 'firebase/firestore' {
  export const collection: (...args: any[]) => any;
  export const doc: (...args: any[]) => any;
  export const getDoc: (...args: any[]) => any;
  export const getDocFromServer: (...args: any[]) => any;
  export const setDoc: (...args: any[]) => any;
  export const addDoc: (...args: any[]) => any;
  export const updateDoc: (...args: any[]) => any;
  export const deleteDoc: (...args: any[]) => any;
  export const getDocs: (...args: any[]) => any;
  export const getCountFromServer: (...args: any[]) => any;
  export const query: (...args: any[]) => any;
  export const where: (...args: any[]) => any;
  export const orderBy: (...args: any[]) => any;
  export const limit: (...args: any[]) => any;
  export const increment: (...args: any[]) => any;
  export const onSnapshot: (...args: any[]) => any;
  export const writeBatch: (...args: any[]) => any;
  export const OperationType: any;
  export const handleFirestoreError: any;
  export const testConnection: any;
}

declare module 'firebase/auth' {
  export const auth: any;
  export const onAuthStateChanged: (...args: any[]) => any;
  export const signOut: (...args: any[]) => any;
  export const createUserWithEmailAndPassword: (...args: any[]) => any;
  export const signInWithEmailAndPassword: (...args: any[]) => any;
  export const signInWithPopup: (...args: any[]) => any;
  export const googleProvider: any;
}

declare module 'firebase/messaging' {
  export const getMessaging: (...args: any[]) => any;
  export const getToken: (...args: any[]) => any;
  export const isSupported: (...args: any[]) => any;
  export const onMessage: (...args: any[]) => any;
}
