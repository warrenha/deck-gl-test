import { defineConfig } from 'vite'

export default defineConfig({
    server: {
        host: '0.0.0.0',
        allowedHosts: ['kudamono.local'],
        proxy: {
            '/api/live/ws': { target: 'ws://127.0.0.1:8081', ws: true },
            '/api/dataset-stats': 'http://localhost:8080',
            '/api': 'http://localhost:3001'
        }
    }
})
