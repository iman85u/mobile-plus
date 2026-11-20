
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15', 

  

  devtools: { enabled: true },

  runtimeConfig: {
  adminUsername: '',
  adminPasswordHash: '',
},

css: [
  '@fontsource/poppins/400.css',
  '@fontsource/poppins/500.css',
  '@fontsource/poppins/600.css',
  '@fontsource/poppins/700.css',
  '@fontsource/poppins/800.css',
  '@fontsource/poppins/900.css',
  '~/assets/css/main.css',
],

 modules: ['@nuxthub/core', 'nuxt-auth-utils'],

hub: {
  db: 'postgresql',
  blob: true,
},

  vite: {
    plugins: [
      tailwindcss(),
    ],
  },
})
