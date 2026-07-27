import { BrowserRouter, Routes, Route } from 'react-router-dom'
import CodeEntry from './pages/participant/CodeEntry'
import Register from './pages/participant/Register'

function Placeholder({ label }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <p className="text-slate-400">{label} — pendiente de construir</p>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CodeEntry />} />
        <Route path="/registro/:campaignId" element={<Register />} />
        <Route path="/mi-quiniela" element={<Placeholder label="Panel del participante" />} />
      </Routes>
    </BrowserRouter>
  )
}
