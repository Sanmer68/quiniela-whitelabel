import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

export default function CodeEntry() {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const cleanCode = code.trim().toUpperCase()

    const { data: accessCode, error: fetchError } = await supabase
      .from('access_codes')
      .select('id, status, expires_at, campaign_id, campaigns(name, slug, status)')
      .eq('code', cleanCode)
      .maybeSingle()

    setLoading(false)

    if (fetchError) {
      setError('Ocurrió un error al validar el código. Intenta de nuevo.')
      return
    }

    if (!accessCode) {
      setError('Ese código no existe. Verifícalo e intenta de nuevo.')
      return
    }

    if (accessCode.status === 'used') {
      setError('Este código ya fue utilizado.')
      return
    }

    if (accessCode.status === 'disabled') {
      setError('Este código ya no está disponible.')
      return
    }

    if (accessCode.expires_at && new Date(accessCode.expires_at) < new Date()) {
      setError('Este código expiró.')
      return
    }

    if (accessCode.campaigns?.status !== 'active') {
      setError('Esta campaña no está activa en este momento.')
      return
    }

    // Código válido: pasamos a la pantalla de cuestionario + registro
    navigate(`/registro/${accessCode.campaign_id}`, {
      state: { accessCodeId: accessCode.id, campaignName: accessCode.campaigns.name },
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-xl font-semibold text-slate-900 mb-1">Ingresa tu código</h1>
        <p className="text-sm text-slate-500 mb-6">
          Escribe el código de acceso que recibiste para entrar a la quiniela.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="EJ: ABCD1234"
            className="w-full px-4 py-3 rounded-lg border border-slate-300 text-center tracking-widest uppercase font-mono text-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            maxLength={12}
            autoFocus
          />

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || !code.trim()}
            className="w-full bg-slate-900 text-white rounded-lg py-3 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? 'Validando...' : 'Continuar'}
          </button>
        </form>
      </div>
    </div>
  )
}
