import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyDlzQ-lwxenKoxGM-SLuHBJEsC3gjCK15U",
  authDomain: "timetrack-50e41.firebaseapp.com",
  databaseURL: "https://timetrack-50e41-default-rtdb.firebaseio.com",
  projectId: "timetrack-50e41",
  storageBucket: "timetrack-50e41.firebasestorage.app",
  messagingSenderId: "948951222910",
  appId: "1:948951222910:web:fd3d04c638f355e414262f"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);