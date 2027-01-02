import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Permite atualizar os componentes React durante o desenvolvimento.
  plugins: [react()],

  // Estas opções configuram o servidor que usamos ao executar npm run dev.
  server: {
    // Esta porta corresponde ao endereço de regresso configurado no Microsoft Entra ID.
    port: 5173,
    // Se a porta estiver ocupada, o Vite interrompe o arranque para manter o endereço configurado.
    strictPort: true,

    // O proxy permite chamar a API através do mesmo endereço que usamos para abrir o frontend.
    proxy: {
      '/api': {
        // O Vite envia os pedidos que começam por /api para o servidor local da API.
        target: 'http://localhost:5080',
        // O cabeçalho Host passa a indicar o endereço do servidor que recebe o pedido.
        changeOrigin: true,
      },
    },
  },
})
