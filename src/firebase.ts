import { initializeApp } from 'firebase/app'
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging'

/** Firebase Web 配置（公开信息，可提交） */
const firebaseConfig = {
  apiKey: 'AIzaSyB6JeffifD2XSdpgBj-vFocSVmLG78HFDc',
  authDomain: 'seito-licence-fcm.firebaseapp.com',
  projectId: 'seito-licence-fcm',
  storageBucket: 'seito-licence-fcm.firebasestorage.app',
  messagingSenderId: '598942187695',
  appId: '1:598942187695:web:500b216a630e6d68db145a',
  measurementId: 'G-TSJQKH2FJD',
} as const

/** Web Push 证书（Firebase 控制台 → 云消息传递 → Web 推送证书） */
export const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as
  | string
  | undefined

const firebaseApp = initializeApp(firebaseConfig)

/** 浏览器不支持时返回 null（如 Safari 隐私模式、非 HTTPS） */
export async function getMessagingIfSupported(): Promise<Messaging | null> {
  return (await isSupported()) ? getMessaging(firebaseApp) : null
}
