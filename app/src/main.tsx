import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App.tsx'
import { installTestApi } from './testing/testApi.ts'

installTestApi()
const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')
createRoot(root).render(<StrictMode><App /></StrictMode>)
