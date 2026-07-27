import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

export default function Register() {
  const { campaignId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const accessCodeId = location.state?.accessCodeId
  const campaignName = location.state?.campaignName

  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [form, setForm] = useState({ displayName: '', email: '', phone: '', password: '' })
  const [consentText, setConsentText] = useState('')
  const [consentChecked, setConsentChecked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Si alguien llega directo a esta URL sin pasar por el código, lo regresamos
    if (!accessCodeId) {
      navigate('/')
      return
    }
    loadCampaignData()
  }, [])

  async function loadCampaignData() {
    setLoading(true)

    const [{ data: questionsData }, { data: campaignData }] = await Promise.all([
      supabase
        .from('campaign_questions')
        .select('id, question_text, question_type, options, required, sort_order')
        .eq('campaign_id', campaignId)
        .order('sort_order', { ascending: true }),
      supabase.from('campaigns').select('consent_text').eq('id', campaignId).maybeSingle(),
    ])

    setQuestions(questionsData || [])
    setConsentText(campaignData?.consent_text || 'Acepto que mis datos sean compartidos con la marca organizadora de esta campaña.')
    setLoading(false)
  }

  function handleAnswerChange(questionId, value) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!consentChecked) {
      setError('Debes aceptar el aviso de privacidad para continuar.')
      return
    }

    const missingRequired = questions.find(
      (q) => q.required && !answers[q.id]?.toString().trim()
    )
    if (missingRequired) {
      setError('Falta responder: ' + missingRequired.question_text)
      return
    }

    setSubmitting(true)

    // 1. Crear cuenta de autenticación
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
    })

    if (authError) {
      setSubmitting(false)
      setError(authError.message === 'User already registered'
        ? 'Ya existe una cuenta con ese correo.'
        : 'No se pudo crear tu cuenta: ' + authError.message)
      return
    }

    const userId = authData.user?.id

    // 2. Crear fila de participante
    const { data: participant, error: participantError } = await supabase
      .from('participants')
      .insert({
        campaign_id: campaignId,
        user_id: userId,
        display_name: form.displayName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        consent_given: true,
        consent_at: new Date().toISOString(),
        access_code_id: accessCodeId,
      })
      .select()
      .single()

    if (participantError) {
      setSubmitting(false)
      setError('No se pudo completar tu registro: ' + participantError.message)
      return
    }

    // 3. Guardar respuestas del cuestionario
    if (questions.length > 0) {
      const answerRows = questions.map((q) => ({
        participant_id: participant.id,
        question_id: q.id,
        answer_text: q.question_type === 'text' || q.question_type === 'number' ? String(answers[q.id] ?? '') : null,
        answer_choice: q.question_type === 'single_choice' || q.question_type === 'multi_choice' || q.question_type === 'scale'
          ? answers[q.id] ?? null
          : null,
      }))

      const { error: answersError } = await supabase.from('participant_answers').insert(answerRows)
      if (answersError) {
        // El registro ya existe; no bloqueamos al usuario por esto, pero lo dejamos visible en consola
        console.error('Error guardando respuestas del cuestionario:', answersError)
      }
    }

    // 4. Marcar el código como usado
    await supabase
      .from('access_codes')
      .update({ status: 'used', used_by: participant.id, used_at: new Date().toISOString() })
      .eq('id', accessCodeId)

    setSubmitting(false)
    navigate('/mi-quiniela')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Cargando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-xl font-semibold text-slate-900 mb-1">
          {campaignName || 'Regístrate'}
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Completa tus datos para participar.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Nombre completo"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
            <input
              type="email"
              placeholder="Correo electrónico"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
            <input
              type="tel"
              placeholder="Teléfono / WhatsApp"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
            <input
              type="password"
              placeholder="Crea una contraseña"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
              minLength={6}
              required
            />
          </div>

          {questions.length > 0 && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              {questions.map((q) => (
                <QuestionField
                  key={q.id}
                  question={q}
                  value={answers[q.id]}
                  onChange={(val) => handleAnswerChange(q.id, val)}
                />
              ))}
            </div>
          )}

          <label className="flex items-start gap-2 text-sm text-slate-600 pt-2 border-t border-slate-100">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-1"
            />
            <span>{consentText}</span>
          </label>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-slate-900 text-white rounded-lg py-3 font-medium disabled:opacity-40"
          >
            {submitting ? 'Creando tu cuenta...' : 'Registrarme y jugar'}
          </button>
        </form>
      </div>
    </div>
  )
}

function QuestionField({ question, value, onChange }) {
  const { question_text, question_type, options, required } = question

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {question_text} {required && <span className="text-red-500">*</span>}
      </label>

      {question_type === 'text' && (
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      )}

      {question_type === 'number' && (
        <input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      )}

      {(question_type === 'single_choice' || question_type === 'scale') && (
        <div className="space-y-2">
          {(options || []).map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="radio"
                name={question.id}
                checked={value === opt}
                onChange={() => onChange(opt)}
              />
              {opt}
            </label>
          ))}
        </div>
      )}

      {question_type === 'multi_choice' && (
        <div className="space-y-2">
          {(options || []).map((opt) => {
            const selected = Array.isArray(value) && value.includes(opt)
            return (
              <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => {
                    const current = Array.isArray(value) ? value : []
                    onChange(
                      selected ? current.filter((v) => v !== opt) : [...current, opt]
                    )
                  }}
                />
                {opt}
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}
