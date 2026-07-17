import { auth, onAuthStateChanged } from './firebase-auth.js';

document.documentElement.classList.add('auth-loading');

const currentUser = new Promise((resolve) => {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      window.location.replace('login.html');
      return;
    }

    document.documentElement.classList.remove('auth-loading');
    resolve(user);
  });
});

export { currentUser };
