import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { ClerkProvider } from '@clerk/react'
import { Chart as ChartJS } from 'chart.js'

// Chart.js defaults for the light slate theme
ChartJS.defaults.color = '#4B5563'
ChartJS.defaults.borderColor = 'rgba(15, 23, 42, 0.06)'
ChartJS.defaults.font.family = "'Inter', sans-serif"
ChartJS.defaults.plugins.tooltip.backgroundColor = '#0F172A'
ChartJS.defaults.plugins.tooltip.titleColor = '#FFFFFF'
ChartJS.defaults.plugins.tooltip.bodyColor = '#E5E7EB'
ChartJS.defaults.plugins.tooltip.padding = 10
ChartJS.defaults.plugins.tooltip.cornerRadius = 8

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkProvider
      publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY}
      afterSignOutUrl="/"
      appearance={{ variables: { colorPrimary: '#0F172A', colorText: '#0F172A', colorTextSecondary: '#4B5563' } }}
    >
      <App />
    </ClerkProvider>
  </StrictMode>,
)
