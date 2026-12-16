import 'element-plus/dist/index.css'
import './assets/element-theme.css'
import './assets/main.css'

import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import { createPinia } from 'pinia'

import App from './App.vue'
import { installUnauthorizedHandler } from './api/session'
import { applyDocumentLocale, i18n } from './i18n'
import router from './router'

const app = createApp(App)

app.use(ElementPlus)
app.use(createPinia())
app.use(i18n)
app.use(router)

installUnauthorizedHandler(router)

applyDocumentLocale(i18n.global.locale.value)

app.mount('#app')
