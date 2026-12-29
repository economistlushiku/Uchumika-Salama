// Is the app connected, and is the Firebase project set up properly? Reads only; it creates nothing.
import { firebaseConfig as c } from '../src/firebase-config.js';
const stop = m => { console.error('\n::error::' + m + '\n'); process.exit(1); };
if (Object.values(c).some(v => /PASTE/.test(v))) stop('src/firebase-config.js still has PASTE_HERE. Copy the settings from Firebase: Project settings > Your apps.');
const auth = await (await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + c.apiKey, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'setup-check@example.com', password: '1', returnSecureToken: true }) })).json();
const why = auth.error?.message || '';
if (/API_KEY|API key/i.test(why)) stop('Firebase does not know this apiKey. Copy the settings again.');
if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(why)) stop('Turn on Authentication > Sign-in method > Email/Password.');
if (!/WEAK_PASSWORD|PASSWORD_DOES_NOT_MEET/.test(why)) stop('Unexpected answer from Firebase sign-in: ' + why);
const at = p => fetch(`https://firestore.googleapis.com/v1/projects/${c.projectId}/databases/(default)/documents/${p}?key=${c.apiKey}`);
const open = await at('phones/000'), body = await open.text(), shut = await at('schools/none'), other = await at('anything/none');
if (open.status === 404 && /database/i.test(body) && /does not exist/i.test(body)) stop('Create the Firestore database (production mode).');
if (open.status !== 404 && open.status !== 200) stop('The security rules are not published yet. Paste firestore.rules in Firestore > Rules and press Publish. (' + open.status + ')');
if (shut.status !== 403 || other.status !== 403) stop('The database is open to strangers. Paste firestore.rules in Firestore > Rules and press Publish.');
if ((await at('rules/v2')).status !== 404) stop('The security rules in Firebase are an older version. Paste firestore.rules in Firestore > Rules and press Publish.');
console.log('Firebase project ' + c.projectId + ' is ready.');
