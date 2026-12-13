import { defineConfig } from 'vite'

export default defineConfig({
    server: {
        host: '0.0.0.0',
        allowedHosts: ['kudamono.local'],
        proxy: {
            '/api/dataset-stats': 'http://localhost:8080',
            '/api': 'http://localhost:3001'
        }
    }
})
