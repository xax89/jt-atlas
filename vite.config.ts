import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 950,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Keep the edition's data separately cacheable when only the reader changes.
          groups: [
            { name: 'glossary', test: /\/src\/(originals|glossaryMedia)\.json$/ },
            {
              name: 'editorial',
              test: /\/src\/(additions|themeIndex|chapterReview)\.json$|\/src\/(countryCodes|editorial|cardPrompts)\.ts$/,
            },
            { name: 'book-index', test: /\/src\/catalog\.generated\.json$/ },
            {
              name: 'edition-2020',
              test: /\/src\/(reading|tables|annual|book|guide|topics|locations|definitions)\.json$/,
            },
          ],
        },
      },
    },
  },
})
