import { supabase } from './supabase';

export { supabase };

export type User = any;

export const app: any = { name: 'ozara-supabase-app', options: {} };

function mapSupabaseUser(supaUser: any) {
  if (!supaUser) return null;
  const meta = supaUser.user_metadata || {};
  return {
    uid: supaUser.id,
    email: supaUser.email || meta.email || '',
    displayName: meta.full_name || meta.name || supaUser.email?.split('@')[0] || 'Ozara Member',
    photoURL: meta.avatar_url || meta.picture || '',
    emailVerified: true,
    isAnonymous: false,
    providerData: supaUser.identities || [],
  };
}

let cachedAuthUser: any = null;
supabase.auth.getSession().then(({ data: { session } }) => {
  cachedAuthUser = mapSupabaseUser(session?.user || null);
});

supabase.auth.onAuthStateChange((_event, session) => {
  cachedAuthUser = mapSupabaseUser(session?.user || null);
});

export const auth: any = {
  get currentUser() {
    return cachedAuthUser;
  },
  signOut: async () => {
    cachedAuthUser = null;
    await supabase.auth.signOut();
  },
};

export function onAuthStateChanged(_authObj: any, callback: (user: any) => void, ..._args: any[]): any {
  let unsubscribed = false;
  let lastKey: string | null = null;
  let initialized = false;

  const emitSession = (session: any, force = false) => {
    if (unsubscribed) return;
    const mapped = mapSupabaseUser(session?.user || null);
    cachedAuthUser = mapped;
    const nextKey = mapped ? `${mapped.uid}:${mapped.email}` : 'signed_out';
    if (!force && initialized && lastKey === nextKey) return;
    initialized = true;
    lastKey = nextKey;
    callback(mapped);
  };

  supabase.auth.getSession().then(({ data: { session } }) => {
    emitSession(session);
  });

  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    const force = event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED';
    emitSession(session, force);
  });

  return () => {
    unsubscribed = true;
    subscription.unsubscribe();
  };
}

export async function signOut(..._args: any[]): Promise<void> {
  cachedAuthUser = null;
  await supabase.auth.signOut();
}

export async function createUserWithEmailAndPassword(_auth: any, email: string, pass: string, ..._args: any[]): Promise<any> {
  const { data, error } = await supabase.auth.signUp({ email, password: pass });
  if (error) throw error;
  if (data.user) {
    await supabase.from('users').upsert(
      {
        id: data.user.id,
        displayName: email.split('@')[0].slice(0, 100),
        updatedAt: Date.now(),
      },
      { onConflict: 'id' }
    );
  }
  const mapped = mapSupabaseUser(data.user);
  if (mapped) cachedAuthUser = mapped;
  return { user: mapped || { uid: data.user?.id, email: data.user?.email } };
}

export async function signInWithEmailAndPassword(_auth: any, email: string, pass: string, ..._args: any[]): Promise<any> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
  if (error) throw error;
  const mapped = mapSupabaseUser(data.user);
  if (mapped) cachedAuthUser = mapped;
  return { user: mapped || { uid: data.user?.id, email: data.user?.email } };
}

export async function signInWithPopup(_auth: any, _provider: any, ..._args: any[]): Promise<any> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
  return { user: data };
}

export const googleProvider: any = {
  providerId: 'google.com',
  setCustomParameters: () => {},
};

export const db: any = { type: 'firestore' };

interface ResolvedRef {
  type: 'collection' | 'doc';
  collectionName: string;
  pathSegments: string[];
  id?: string;
  parentFilters?: Record<string, string>;
  extraData?: Record<string, any>;
  keyColumns?: Record<string, string>;
  hasNoIdColumn?: boolean;
  syntheticIdField?: string;
  isCallCandidate?: boolean;
}

function resolveSegments(segments: string[], isDocTarget: boolean): ResolvedRef {
  // Subcollections:
  if (segments.length >= 3) {
    const [root, parentId, sub, subDocId] = segments;

    if (root === 'shelf_books' && sub === 'pages') {
      const normalizedPageId =
        subDocId && !subDocId.startsWith(`${parentId}_`) ? `${parentId}_${subDocId}` : subDocId;
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'shelf_book_pages',
        pathSegments: segments,
        id: normalizedPageId,
        parentFilters: { bookId: parentId },
        extraData: { bookId: parentId },
      };
    }

    if (root === 'chats' && sub === 'messages') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'chat_messages',
        pathSegments: segments,
        id: subDocId,
        parentFilters: { chatId: parentId },
        extraData: { chatId: parentId },
      };
    }

    if (root === 'buyer_requests' && sub === 'offers') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'buyer_request_offers',
        pathSegments: segments,
        parentFilters: { requestId: parentId },
        extraData: subDocId ? { requestId: parentId, sellerId: subDocId } : { requestId: parentId },
        keyColumns: subDocId ? { requestId: parentId, sellerId: subDocId } : undefined,
        hasNoIdColumn: true,
        syntheticIdField: 'sellerId',
      };
    }

    if (root === 'shops' && sub === 'followers') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'shop_followers',
        pathSegments: segments,
        parentFilters: { shopId: parentId },
        extraData: subDocId ? { shopId: parentId, userId: subDocId } : { shopId: parentId },
        keyColumns: subDocId ? { shopId: parentId, userId: subDocId } : undefined,
        hasNoIdColumn: true,
        syntheticIdField: 'userId',
      };
    }

    if (root === 'shops' && sub === 'likes') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'shop_likes',
        pathSegments: segments,
        parentFilters: { shopId: parentId },
        extraData: subDocId ? { shopId: parentId, userId: subDocId } : { shopId: parentId },
        keyColumns: subDocId ? { shopId: parentId, userId: subDocId } : undefined,
        hasNoIdColumn: true,
        syntheticIdField: 'userId',
      };
    }

    if (root === 'shops' && sub === 'reviews') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'shop_reviews',
        pathSegments: segments,
        parentFilters: { shopId: parentId },
        extraData: subDocId ? { shopId: parentId, reviewerId: subDocId } : { shopId: parentId },
        keyColumns: subDocId ? { shopId: parentId, reviewerId: subDocId } : undefined,
        hasNoIdColumn: true,
        syntheticIdField: 'reviewerId',
      };
    }

    if (root === 'calls' && sub === 'offerCandidates') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'call_offer_candidates',
        pathSegments: segments,
        id: subDocId,
        parentFilters: { callId: parentId },
        extraData: { callId: parentId },
        isCallCandidate: true,
      };
    }

    if (root === 'calls' && sub === 'answerCandidates') {
      return {
        type: isDocTarget ? 'doc' : 'collection',
        collectionName: 'call_answer_candidates',
        pathSegments: segments,
        id: subDocId,
        parentFilters: { callId: parentId },
        extraData: { callId: parentId },
        isCallCandidate: true,
      };
    }
  }

  return {
    type: isDocTarget ? 'doc' : 'collection',
    collectionName: segments[0],
    pathSegments: segments,
    id: isDocTarget ? segments[1] : undefined,
  };
}

function extractBaseSegments(base: any): string[] {
  if (!base || base === db) return [];
  if (Array.isArray(base.pathSegments)) return base.pathSegments;
  if (base.collectionName && base.id) return [base.collectionName, base.id];
  if (base.collectionName) return [base.collectionName];
  if (base.name) return [base.name];
  return [];
}

export function collection(base: any, ...segments: string[]): any {
  const combined = [...extractBaseSegments(base), ...segments];
  return {
    ...resolveSegments(combined, false),
    name: resolveSegments(combined, false).collectionName,
  };
}

export function doc(base: any, ...segments: string[]): any {
  const combined = [...extractBaseSegments(base), ...segments];
  return resolveSegments(combined, true);
}

function applyMatchFilters(q: any, docRef: ResolvedRef) {
  if (docRef.keyColumns) {
    for (const [k, v] of Object.entries(docRef.keyColumns)) {
      q = q.eq(k, v);
    }
    return q;
  }
  return q.eq('id', docRef.id);
}

function applyQueryClauses(q: any, refOrQuery: any) {
  if (refOrQuery.parentFilters) {
    for (const [k, v] of Object.entries(refOrQuery.parentFilters)) {
      q = q.eq(k, v);
    }
  }
  if (refOrQuery.wheres) {
    for (const w of refOrQuery.wheres) {
      if (w.op === '==') q = q.eq(w.field, w.value);
      else if (w.op === 'in') q = q.in(w.field, w.value);
      else if (w.op === 'array-contains') q = q.contains(w.field, [w.value]);
      else if (w.op === '>=') q = q.gte(w.field, w.value);
      else if (w.op === '<=') q = q.lte(w.field, w.value);
      else if (w.op === '>') q = q.gt(w.field, w.value);
      else if (w.op === '<') q = q.lt(w.field, w.value);
    }
  }
  if (refOrQuery.orderBys) {
    for (const o of refOrQuery.orderBys) {
      q = q.order(o.field, { ascending: o.dir !== 'desc' });
    }
  }
  if (refOrQuery.limitCount) {
    q = q.limit(refOrQuery.limitCount);
  }
  return q;
}

function resolveIncrementFields(existingData: Record<string, any> | null, incoming: Record<string, any>) {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(incoming)) {
    if (val && typeof val === 'object' && typeof (val as any).__ozaraIncrement === 'number') {
      const currentVal = existingData && typeof existingData[key] === 'number' ? existingData[key] : 0;
      result[key] = currentVal + (val as any).__ozaraIncrement;
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}

function mapRowDoc(item: any, refOrQuery: any) {
  const id =
    item.id ||
    item.uid ||
    (refOrQuery.syntheticIdField ? item[refOrQuery.syntheticIdField] : undefined) ||
    '';
  const rowData =
    refOrQuery.isCallCandidate && item.candidate !== undefined ? item.candidate : item;
  return {
    id,
    data: () => rowData,
    exists: () => true,
  };
}

export async function getDoc(docRef: ResolvedRef, ..._args: any[]): Promise<any> {
  const q = applyMatchFilters(supabase.from(docRef.collectionName).select('*'), docRef);
  const { data, error } = await q.maybeSingle();
  return {
    exists: () => Boolean(data && !error),
    data: () => data || null,
    id: docRef.id || (docRef.syntheticIdField && data?.[docRef.syntheticIdField]) || '',
  };
}

export async function getDocFromServer(docRef: ResolvedRef, ..._args: any[]): Promise<any> {
  return getDoc(docRef);
}

export async function setDoc(docRef: ResolvedRef, data: any, ..._args: any[]): Promise<any> {
  const hasIncrement = Object.values(data || {}).some(
    (v: any) => v && typeof v === 'object' && typeof v.__ozaraIncrement === 'number'
  );
  let existingData: Record<string, any> | null = null;
  if (hasIncrement) {
    const { data: cur } = await applyMatchFilters(
      supabase.from(docRef.collectionName).select('*'),
      docRef
    ).maybeSingle();
    existingData = cur || null;
  }

  const resolvedData = resolveIncrementFields(existingData, data || {});
  const payload: Record<string, any> = {
    ...(docRef.extraData || {}),
    ...resolvedData,
  };
  if (!docRef.hasNoIdColumn && docRef.id) {
    payload.id = docRef.id;
  }

  if (docRef.keyColumns) {
    const onConflict = Object.keys(docRef.keyColumns).join(',');
    const { error } = await supabase
      .from(docRef.collectionName)
      .upsert(payload, { onConflict });
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from(docRef.collectionName)
    .upsert(payload, { onConflict: 'id' });
  if (error) throw error;
}

export async function addDoc(collectionRef: ResolvedRef, data: any, ..._args: any[]): Promise<any> {
  const id = `ozara-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  let payload: Record<string, any>;

  if (collectionRef.isCallCandidate) {
    payload = {
      id,
      ...(collectionRef.extraData || {}),
      candidate: data,
      createdAt: Date.now(),
    };
  } else {
    payload = {
      ...(collectionRef.extraData || {}),
      ...data,
    };
    if (!collectionRef.hasNoIdColumn) {
      payload.id = id;
    }
  }

  const { error } = await supabase
    .from(collectionRef.collectionName)
    .insert([payload]);
  if (error) throw error;
  return { id };
}

export async function updateDoc(docRef: ResolvedRef, data: any, ..._args: any[]): Promise<any> {
  const hasIncrement = Object.values(data || {}).some(
    (v: any) => v && typeof v === 'object' && typeof v.__ozaraIncrement === 'number'
  );
  let existingData: Record<string, any> | null = null;
  if (hasIncrement) {
    const { data: cur } = await applyMatchFilters(
      supabase.from(docRef.collectionName).select('*'),
      docRef
    ).maybeSingle();
    existingData = cur || null;
  }

  const resolvedData = resolveIncrementFields(existingData, data || {});
  const q = applyMatchFilters(supabase.from(docRef.collectionName).update(resolvedData), docRef);
  const { error } = await q;
  if (error) throw error;
}

export async function deleteDoc(docRef: ResolvedRef, ..._args: any[]): Promise<any> {
  const q = applyMatchFilters(supabase.from(docRef.collectionName).delete(), docRef);
  const { error } = await q;
  if (error) throw error;
}

export async function getDocs(queryRef: any, ..._args: any[]): Promise<any> {
  const q = applyQueryClauses(supabase.from(queryRef.collectionName).select('*'), queryRef);
  const { data, error } = await q;
  if (error) throw error;
  const docs = (data || []).map((item: any) => mapRowDoc(item, queryRef));
  return {
    docs,
    forEach: (cb: (d: any) => void) => docs.forEach(cb),
    docChanges: () => docs.map((d: any) => ({ type: 'added', doc: d })),
    size: docs.length,
    empty: docs.length === 0,
  };
}

export async function getCountFromServer(queryRef: any, ..._args: any[]): Promise<any> {
  const tableName = queryRef.collectionName || queryRef.name;
  let q: any = supabase.from(tableName).select('*', { count: 'exact', head: true });
  if (queryRef.parentFilters) {
    for (const [k, v] of Object.entries(queryRef.parentFilters)) {
      q = q.eq(k, v);
    }
  }
  if (queryRef.wheres) {
    for (const w of queryRef.wheres) {
      if (w.op === '==') q = q.eq(w.field, w.value);
      else if (w.op === 'in') q = q.in(w.field, w.value);
      else if (w.op === 'array-contains') q = q.contains(w.field, [w.value]);
    }
  }
  const { count, error } = await q;
  if (error) throw error;
  return { data: () => ({ count: count || 0 }), count: count || 0 };
}

export function query(collectionRef: any, ...args: any[]): any {
  const q: any = {
    ...collectionRef,
    collectionName: collectionRef.collectionName || collectionRef.name,
    wheres: [...(collectionRef.wheres || [])],
    orderBys: [...(collectionRef.orderBys || [])],
    limitCount: collectionRef.limitCount,
  };
  for (const arg of args) {
    if (arg && arg.type === 'where') {
      q.wheres.push(arg);
    } else if (arg && arg.type === 'orderBy') {
      q.orderBys.push(arg);
    } else if (arg && arg.type === 'limit') {
      q.limitCount = arg.count;
    }
  }
  return q;
}

export function where(field: string, op: string, value: any, ..._args: any[]): any {
  return { type: 'where', field, op, value };
}

export function orderBy(field: string, dir?: string, ..._args: any[]): any {
  return { type: 'orderBy', field, dir };
}

export function limit(count: number, ..._args: any[]): any {
  return { type: 'limit', count };
}

export function increment(val: number, ..._args: any[]): any {
  return { __ozaraIncrement: val };
}

export function onSnapshot(refOrQuery: any, callback: (snap: any) => void, ...args: any[]): any {
  const errorCallback = typeof args[0] === 'function' ? args[0] : undefined;
  const collectionName = refOrQuery.collectionName || refOrQuery.name;
  const isDocRef = refOrQuery.type === 'doc' || Boolean(refOrQuery.id && !refOrQuery.parentFilters);

  const fetchInitial = async () => {
    try {
      if (isDocRef) {
        const q = applyMatchFilters(supabase.from(collectionName).select('*'), refOrQuery);
        const { data, error } = await q.maybeSingle();
        if (error) {
          errorCallback?.(error);
          return;
        }
        callback({
          exists: () => Boolean(data),
          data: () => data || null,
          id: refOrQuery.id || '',
        });
      } else {
        const q = applyQueryClauses(supabase.from(collectionName).select('*'), refOrQuery);
        const { data, error } = await q;
        if (error) {
          errorCallback?.(error);
          return;
        }
        const docs = (data || []).map((item: any) => mapRowDoc(item, refOrQuery));
        callback({
          docs,
          forEach: (cb: (d: any) => void) => docs.forEach(cb),
          docChanges: () => docs.map((d: any) => ({ type: 'added', doc: d })),
          size: docs.length,
          empty: docs.length === 0,
        });
      }
    } catch (err) {
      errorCallback?.(err);
    }
  };
  fetchInitial();

  const channelName = `public:${collectionName}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: collectionName }, () => {
      fetchInitial();
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export function writeBatch(_db: any, ..._args: any[]): any {
  const operations: Array<() => Promise<any>> = [];
  return {
    set: (docRef: ResolvedRef, data: any) => {
      operations.push(() => setDoc(docRef, data));
    },
    update: (docRef: ResolvedRef, data: any) => {
      operations.push(() => updateDoc(docRef, data));
    },
    delete: (docRef: ResolvedRef) => {
      operations.push(() => deleteDoc(docRef));
    },
    commit: async () => {
      for (const op of operations) {
        await op();
      }
    },
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, _op: OperationType, _path: string | null, ..._args: any[]): never {
  const msg = error instanceof Error ? error.message : JSON.stringify(error);
  console.error('Supabase/Database Error:', msg, error);
  throw error instanceof Error ? error : new Error(msg);
}

export async function testConnection(..._args: any[]): Promise<boolean> {
  try {
    const { error } = await supabase.from('users').select('id').limit(1);
    return !error;
  } catch {
    return true;
  }
}

export function getMessaging(_app?: any, ..._args: any[]): any {
  return {};
}

export async function getToken(_messaging?: any, _options?: any, ..._args: any[]): Promise<string | null> {
  return null;
}

export async function isSupported(..._args: any[]): Promise<boolean> {
  return false;
}

export function onMessage(_messaging: any, _callback: any, ..._args: any[]): any {
  return () => {};
}
