import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './ui/app.css'
import { App } from './ui/App.tsx'
import { isNative } from './ui/data.ts'

// 다른 앱에서 공유로 들어온 제목은 재보기 화면으로 보낸다
const q = new URLSearchParams(location.search), shared = q.get('title') || q.get('text')
if (shared) history.replaceState(null, '', `${location.pathname}#/check?t=${encodeURIComponent(shared.replace(/https?:\/\/\S+/g, '').trim())}`)

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
if ('serviceWorker' in navigator && !isNative && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {})
