// Authentication helper functions
import { signInWithPopup, GoogleAuthProvider, signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "./firebase";

/**
 * Sign in with Google OAuth
 * @returns User object
 */
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account'
  });

  const result = await signInWithPopup(auth, provider);
  return result.user;
}

/**
 * Sign out the current user
 */
export async function signOut() {
  await firebaseSignOut(auth);
}

/**
 * Get the current authenticated user
 * @returns Current user or null
 */
export function getCurrentUser() {
  return auth.currentUser;
}
