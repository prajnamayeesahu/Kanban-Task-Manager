import dotenv from 'dotenv';
dotenv.config();
const apiKey = process.env['API_KEY'];
const authDomain = process.env['AUTH_DOMAIN'];
const projectId = process.env['PROJECTID'];
const storageBucket = process.env['STORAGE_BUCKET'];
const messagingSenderId = process.env['MESSAGING_SENDER_ID'];
const appId = process.env['APP_ID'];

export const environment = {
  production: false,
  firebase: {
    apiKey: apiKey,
    authDomain: authDomain,
    projectId: projectId,
    storageBucket: storageBucket,
    messagingSenderId: messagingSenderId,
    appId: appId,
  },
};
