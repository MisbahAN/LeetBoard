const fs = require('fs');
const path = require('path');

let cachedAdmin = null;

function resolveFirebaseAdmin() {
  try {
    return require('firebase-admin');
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') {
      throw error;
    }

    // Fall back to the firebase-functions workspace where firebase-admin is already installed
    const functionsDir = path.resolve(__dirname, '../firebase-functions/functions');
    try {
      return require(require.resolve('firebase-admin', { paths: [functionsDir] }));
    } catch (innerError) {
      throw new Error(
        'Could not load firebase-admin. Run `npm install` either in scripts/ or firebase-functions/functions/.'
      );
    }
  }
}

function parseJSON(value, sourceLabel) {
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`Invalid JSON in ${sourceLabel}: ${error.message}`);
  }
}

function loadServiceAccountFromFile(filePath) {
  if (!filePath) {
    return null;
  }

  const resolvedPath = path.resolve(filePath);
  if (!fs.existsSync(resolvedPath)) {
    return null;
  }

  const raw = fs.readFileSync(resolvedPath, 'utf8');
  return parseJSON(raw, resolvedPath);
}

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return parseJSON(process.env.FIREBASE_SERVICE_ACCOUNT_JSON, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  }

  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.resolve(__dirname, '../firebase-functions/service-account.json'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    const credentials = loadServiceAccountFromFile(candidate);
    if (credentials) {
      return credentials;
    }
  }

  return null;
}

function initializeFirebaseAdmin() {
  if (cachedAdmin) {
    return cachedAdmin;
  }

  const admin = resolveFirebaseAdmin();
  if (!admin.apps.length) {
    const serviceAccount = loadServiceAccount();
    if (serviceAccount) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    } else {
      try {
        admin.initializeApp({
          credential: admin.credential.applicationDefault(),
        });
      } catch (error) {
        throw new Error(
          'Service account credentials not found. Set FIREBASE_SERVICE_ACCOUNT_JSON, ' +
            'FIREBASE_SERVICE_ACCOUNT_PATH, or GOOGLE_APPLICATION_CREDENTIALS.'
        );
      }
    }
  }

  cachedAdmin = admin;
  return cachedAdmin;
}

function getFirestore() {
  return initializeFirebaseAdmin().firestore();
}

module.exports = {
  getAdmin: initializeFirebaseAdmin,
  getFirestore,
};
