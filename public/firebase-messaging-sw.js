/* global firebase, importScripts, clients */
importScripts('https://www.gstatic.com/firebasejs/13.5.0/firebase-app-compat.js')
importScripts(
  'https://www.gstatic.com/firebasejs/13.5.0/firebase-messaging-compat.js',
)

firebase.initializeApp({
  apiKey: 'AIzaSyB6JeffifD2XSdpgBj-vFocSVmLG78HFDc',
  authDomain: 'seito-licence-fcm.firebaseapp.com',
  projectId: 'seito-licence-fcm',
  storageBucket: 'seito-licence-fcm.firebasestorage.app',
  messagingSenderId: '598942187695',
  appId: '1:598942187695:web:500b216a630e6d68db145a',
  measurementId: 'G-TSJQKH2FJD',
})

const messaging = firebase.messaging()

messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {}
  const body = [data.type, data.jobNo].filter(Boolean).join(' · ') || '新訊息'

  self.registration.showNotification('Seito Licence', {
    body,
    data,
    tag: data.eventId || data.jobNo || 'seito-push',
  })
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(clients.openWindow('/'))
})
