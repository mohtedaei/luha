'use client';

import React, { Component, createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  browserPopupRedirectResolver,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { AdminRole, BOOTSTRAPPED_ADMIN_EMAIL } from '@/lib/types';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  adminRole: AdminRole | null;
  isAuthorized: boolean;
  canWrite: boolean;
  isSuperAdmin: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  adminRole: null,
  isAuthorized: false,
  canWrite: false,
  isSuperAdmin: false,
  signingIn: false,
  authError: null,
  signIn: async () => {},
  signOut: async () => {},
});

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class DashboardErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'حدث خطأ غير متوقع في الاتصال بالبيانات.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
          <div className="w-full max-w-lg border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              تعذر تحميل وحدة البيانات
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              حدث خطأ أثناء تنفيذ العملية في قاعدة البيانات. يرجى إعادة تحميل الصفحة أو التحقق من صلاحيات الحساب.
            </p>
            <pre
              dir="ltr"
              className="mt-4 max-h-40 overflow-auto border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-red-700 dark:border-slate-800 dark:bg-slate-950 dark:text-red-400"
            >
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              إعادة تحميل لوحة التحكم
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/cancelled-popup-request':
      return 'يوجد طلب تسجيل دخول قيد التنفيذ بالفعل.';
    case 'auth/popup-blocked':
      return 'قام المتصفح بحظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.';
    case 'auth/unauthorized-domain':
      return 'هذا النطاق غير مضاف في قائمة النطاقات المصرح بها داخل إعدادات Firebase Authentication.';
    default:
      return err instanceof Error ? err.message : 'فشل تسجيل الدخول عبر Google.';
  }
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingInRef = useRef(false);

  useEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setAdminRole(null);
        setAuthReady(true);
        return;
      }

      if (nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL && nextUser.emailVerified) {
        setAdminRole('super_admin');
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        if (adminSnap.exists()) {
          const role = adminSnap.data()?.role as AdminRole | undefined;
          if (role === 'super_admin' || role === 'editor' || role === 'viewer') {
            setAdminRole(role);
          } else {
            setAdminRole(null);
          }
        } else {
          setAdminRole(null);
        }
      } catch {
        setAdminRole(null);
      } finally {
        setAuthReady(true);
      }
    });

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reasonMsg =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
            ? event.reason
            : '';
      if (reasonMsg.includes('Pending promise was never set')) {
        event.preventDefault();
        signingInRef.current = false;
        setSigningIn(false);
        if (!auth?.currentUser) {
          setAuthError('تعذر إتمام نافذة تسجيل الدخول. يرجى المحاولة مرة أخرى.');
        }
      }
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      unsubscribe();
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  const signIn = async () => {
    if (!auth || signingInRef.current) return;
    signingInRef.current = true;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      signingInRef.current = false;
      setSigningIn(false);
    }
  };

  const signOut = async () => {
    if (!auth) return;
    setAuthError(null);
    await fbSignOut(auth);
  };

  const isAuthorized = Boolean(user && user.emailVerified && adminRole !== null);
  const canWrite = isAuthorized && (adminRole === 'super_admin' || adminRole === 'editor');
  const isSuperAdmin = isAuthorized && adminRole === 'super_admin';

  return (
    <DashboardErrorBoundary>
      <FirebaseContext.Provider
        value={{
          user,
          authReady,
          adminRole,
          isAuthorized,
          canWrite,
          isSuperAdmin,
          signingIn,
          authError,
          signIn,
          signOut,
        }}
      >
        {children}
      </FirebaseContext.Provider>
    </DashboardErrorBoundary>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
