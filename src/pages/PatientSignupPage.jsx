import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
} from 'lucide-react'
import brandLogo from '../assets/logo-500-sem-fundo.png'
import FormField from '../components/common/FormField'
import PasswordInput from '../components/common/PasswordInput'
import Toast from '../components/common/Toast'
import PatientSignupStepper from '../components/patient/PatientSignupStepper'
import { INSURANCES, togglePatientInsurance } from '../data/insurances'
import { useRegisterPatient } from '../hooks/usePatientProfile'
import { inputClassName } from '../utils/formUtils'
import {
  formatCpf,
  formatPhone,
  PATIENT_SIGNUP_STEP_FIELDS,
  validatePatientSignup,
  validatePatientSignupField,
} from '../utils/patientSignupValidation'

const INITIAL_FORM = {
  fullName: '',
  cpf: '',
  birthDate: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  insuranceIds: ['ins-particular'],
  acceptTerms: false,
}
const PENDING_ORDER_STORAGE_KEY = 'gms_return_to_exam_list'

function PatientSignupPage() {
  const navigate = useNavigate()
  const registerMutation = useRegisterPatient()

  const submitting = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [focusField, setFocusField] = useState(null)

  useEffect(() => {
    if (focusField) document.getElementById(focusField.id)?.focus()
  }, [focusField])

  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [toast, setToast] = useState({ isVisible: false, message: '', type: 'success' })

  const showToast = (message, type = 'success') => {
    setToast({ isVisible: true, message, type })
  }

  const hideToast = () => {
    setToast((prev) => ({ ...prev, isVisible: false }))
  }

  // Atualiza campo genérico
  const handleChange = (field, value) => {
    let formattedValue = value

    if (field === 'cpf') {
      formattedValue = formatCpf(value)
    } else if (field === 'phone') {
      formattedValue = formatPhone(value)
    }

    const next = { ...formData, [field]: formattedValue }
    setFormData(next)
    const updates = {}
    if (touched[field]) updates[field] = validatePatientSignupField(field, formattedValue, next)
    if (field === 'password' && (touched.confirmPassword || next.confirmPassword)) {
      setTouched((prev) => ({ ...prev, confirmPassword: true }))
      updates.confirmPassword = validatePatientSignupField('confirmPassword', next.confirmPassword, next)
    }
    setErrors((prev) => ({ ...prev, ...updates }))
  }

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const fieldError = validatePatientSignupField(field, formData[field], formData)
    setErrors((prev) => ({
      ...prev,
      [field]: fieldError,
    }))
  }

  const handleToggleInsurance = (insuranceId) => {
    setFormData((prev) => ({
      ...prev,
      insuranceIds: togglePatientInsurance(prev.insuranceIds, insuranceId),
    }))
  }

  const validateThrough = (lastStep) => {
    const checked = {}
    const messages = {}
    for (let current = 1; current <= lastStep; current += 1) {
      const issues = validatePatientSignup(formData, current)
      const fields = PATIENT_SIGNUP_STEP_FIELDS[current]
      for (const field of fields) {
        checked[field] = true
        messages[field] = issues[field] || ''
      }
      const invalid = fields.find((field) => issues[field])
      if (invalid) {
        setTouched((prev) => ({ ...prev, ...checked }))
        setErrors((prev) => ({ ...prev, ...messages }))
        setStep(current)
        setFocusField({ id: invalid })
        showToast(`Por favor, corrija as pendências na Etapa ${current}.`, 'error')
        return false
      }
    }
    setTouched((prev) => ({ ...prev, ...checked }))
    setErrors((prev) => ({ ...prev, ...messages }))
    return true
  }

  const handleSelectStep = (targetStep) => {
    if (submitting.current || targetStep === step) return
    if (targetStep > step && !validateThrough(targetStep - 1)) return
    setStep(targetStep)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleNextStep = () => handleSelectStep(step + 1)
  const handlePrevStep = () => handleSelectStep(step - 1)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting.current || !validateThrough(3)) return
    submitting.current = true
    setIsSubmitting(true)
    try {
      await registerMutation.mutateAsync({
        fullName: formData.fullName,
        cpf: formData.cpf,
        birthDate: formData.birthDate,
        email: formData.email,
        phone: formData.phone,
        insuranceIds: formData.insuranceIds,
        termsAccepted: formData.acceptTerms,
      })

      showToast('Cadastro realizado com sucesso!', 'success')

      setTimeout(() => {
        window.sessionStorage.setItem('gms_patient_authenticated', 'true')
        if (window.sessionStorage.getItem(PENDING_ORDER_STORAGE_KEY) === 'true') {
          navigate('/')
          return
        }
        navigate('/paciente/inicio', {
          state: { email: formData.email, name: formData.fullName, welcomeMessage: 'Cadastro realizado com sucesso!' },
        })
      }, 700)
    } catch {
      submitting.current = false
      setIsSubmitting(false)
      showToast('Não foi possível concluir seu cadastro. Tente novamente.', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header simplificado e seguro */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <img src={brandLogo} alt="Gerenciar Mais Saúde" className="h-10 w-10 object-contain" />
            <div>
              <p className="font-semibold text-slate-900">Gerenciar Mais Saúde</p>
              <p className="text-xs text-slate-500">Credenciamento de Paciente</p>
            </div>
          </Link>

          <Link
            to="/"
            className="text-sm font-medium text-slate-600 transition hover:text-emerald-700"
          >
            Voltar ao início
          </Link>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto max-w-3xl px-6 py-10">
        <div className="mb-8 text-center">
          <h1 className="mt-0 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Crie sua conta de paciente
          </h1>
          <p className="mt-2 text-base text-slate-600">
            Cadastre-se para consultar agendamentos, acompanhar preparos de exames e usufruir de
            nossa rede credenciada no app.
          </p>
        </div>

        {/* Stepper */}
        <div className="mb-8">
          <PatientSignupStepper currentStep={step} onSelectStep={handleSelectStep} />
        </div>

        {/* Card do Formulário */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <form onSubmit={handleSubmit} noValidate>
            {/* ETAPA 1: DADOS PESSOAIS */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-xl font-bold text-slate-900">1. Dados Pessoais</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Preencha suas informações para identificação segura na plataforma.
                  </p>
                </div>

                <FormField
                  label="Nome Completo"
                  htmlFor="fullName"
                  required
                  error={touched.fullName ? errors.fullName : undefined}
                  hint="Nome e sobrenome, sem abreviações."
                >
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Ex.: Maria Silva Santos"
                    value={formData.fullName}
                    onChange={(e) => handleChange('fullName', e.target.value)}
                    onBlur={() => handleBlur('fullName')}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'fullName-error' : undefined}
                    className={inputClassName(Boolean(touched.fullName && errors.fullName))}
                  />
                </FormField>

                <div className="grid gap-6 sm:grid-cols-2">
                  <FormField
                    label="CPF"
                    htmlFor="cpf"
                    required
                    error={touched.cpf ? errors.cpf : undefined}
                    hint="Digite apenas números ou com pontuação."
                  >
                    <input
                      id="cpf"
                      name="cpf"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      placeholder="000.000.000-00"
                      maxLength={14}
                      value={formData.cpf}
                      onChange={(e) => handleChange('cpf', e.target.value)}
                      onBlur={() => handleBlur('cpf')}
                      aria-invalid={Boolean(errors.cpf)}
                      aria-describedby={errors.cpf ? 'cpf-error' : undefined}
                      className={inputClassName(Boolean(touched.cpf && errors.cpf))}
                    />
                  </FormField>

                  <FormField
                    label="Data de Nascimento"
                    htmlFor="birthDate"
                    required
                    error={touched.birthDate ? errors.birthDate : undefined}
                    hint="Você deve ter pelo menos 18 anos."
                  >
                    <input
                      id="birthDate"
                      name="birthDate"
                      type="date"
                      autoComplete="bday"
                      required
                      value={formData.birthDate}
                      onChange={(e) => handleChange('birthDate', e.target.value)}
                      onBlur={() => handleBlur('birthDate')}
                      aria-invalid={Boolean(errors.birthDate)}
                      aria-describedby={errors.birthDate ? 'birthDate-error' : undefined}
                      className={inputClassName(Boolean(touched.birthDate && errors.birthDate))}
                    />
                  </FormField>
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                  >
                    Continuar
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 2: ACESSO E CONTATO */}
            {step === 2 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-xl font-bold text-slate-900">2. Acesso e Contato</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Defina suas credenciais para entrar no sistema e receber atualizações.
                  </p>
                </div>

                <FormField
                  label="E-mail"
                  htmlFor="email"
                  required
                  error={touched.email ? errors.email : undefined}
                  hint="Será utilizado para acessar o portal e o aplicativo."
                >
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="seuemail@exemplo.com"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    onBlur={() => handleBlur('email')}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    className={inputClassName(Boolean(touched.email && errors.email))}
                  />
                </FormField>

                <div className="grid gap-6 sm:grid-cols-2">
                  <FormField
                    label="Senha de Acesso"
                    htmlFor="password"
                    required
                    error={touched.password ? errors.password : undefined}
                    hint="Mínimo 8 caracteres com letras e números."
                  >
                    <PasswordInput
                      id="password"
                      name="password"
                      autoComplete="new-password"
                      required
                      placeholder="Crie sua senha"
                      value={formData.password}
                      onChange={(e) => handleChange('password', e.target.value)}
                      onBlur={() => handleBlur('password')}
                      hasError={Boolean(touched.password && errors.password)}
                    />
                  </FormField>

                  <FormField
                    label="Confirmação de Senha"
                    htmlFor="confirmPassword"
                    required
                    error={touched.confirmPassword ? errors.confirmPassword : undefined}
                    hint="Repita exatamente a mesma senha."
                  >
                    <PasswordInput
                      id="confirmPassword"
                      name="confirmPassword"
                      autoComplete="new-password"
                      required
                      placeholder="Repita sua senha"
                      value={formData.confirmPassword}
                      onChange={(e) => handleChange('confirmPassword', e.target.value)}
                      onBlur={() => handleBlur('confirmPassword')}
                      hasError={Boolean(touched.confirmPassword && errors.confirmPassword)}
                    />
                  </FormField>
                </div>

                <FormField
                  label="Telefone / Celular (com WhatsApp)"
                  htmlFor="phone"
                  required
                  error={touched.phone ? errors.phone : undefined}
                  hint="DDD + número do celular para confirmação de agendamento."
                >
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    placeholder="(71) 98888-7777"
                    maxLength={15}
                    value={formData.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    onBlur={() => handleBlur('phone')}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? 'phone-error' : undefined}
                    className={inputClassName(Boolean(touched.phone && errors.phone))}
                  />
                </FormField>

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar
                  </button>

                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
                  >
                    Continuar
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 3: SAÚDE E TERMOS */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-xl font-bold text-slate-900">3. Saúde e Termos</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Indique os convênios que você utiliza (opcional) e revise os termos de privacidade.
                  </p>
                </div>

                {/* Seleção de Convênios em Pills */}
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Planos de Saúde e Convênios (Opcional)
                  </label>
                  <p className="mt-1 text-xs text-slate-500">
                    Selecione um ou mais convênios para filtrarmos serviços cobertos pelo seu plano.
                    Caso não tenha plano ou prefira pagamento direto, mantenha selecionado Particular.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {INSURANCES.map((insurance) => {
                      const isSelected = formData.insuranceIds.includes(insurance.id)

                      return (
                        <button
                          key={insurance.id}
                          aria-pressed={isSelected}
                          disabled={isSubmitting}
                          type="button"
                          onClick={() => handleToggleInsurance(insurance.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm ring-1 ring-emerald-600'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {isSelected && <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />}
                          <span>{insurance.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Aceite de Termos e LGPD */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-start gap-3">
                    <input
                      id="acceptTerms"
                      name="acceptTerms"
                      type="checkbox"
                      required
                      checked={formData.acceptTerms}
                      disabled={isSubmitting}
                      aria-invalid={Boolean(errors.acceptTerms)}
                      aria-describedby={errors.acceptTerms ? 'acceptTerms-error' : undefined}
                      onChange={(e) => handleChange('acceptTerms', e.target.checked)}
                      onBlur={() => handleBlur('acceptTerms')}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <label htmlFor="acceptTerms" className="text-sm text-slate-700">
                      Declaro que li e concordo com os{' '}
                      <span className="font-semibold text-emerald-800 underline">
                        Termos de Uso
                      </span>{' '}
                      e a{' '}
                      <span className="font-semibold text-emerald-800 underline">
                        Política de Privacidade (LGPD)
                      </span>{' '}
                      do Gerenciar Mais Saúde para fins de atendimento médico e gestão de saúde.
                    </label>
                  </div>
                  {touched.acceptTerms && errors.acceptTerms && (
                    <p className="mt-2 text-sm text-red-600" role="alert" id="acceptTerms-error">
                      {errors.acceptTerms}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isSubmitting ? 'Salvando...' : 'Concluir Cadastro'}
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Rodapé informativo */}
        <div className="mt-8 text-center text-xs text-slate-500">
          <p>
            Já possui cadastro?{' '}
            <Link to="/" className="font-semibold text-emerald-700 hover:text-emerald-800">
              Acesse sua conta na página inicial
            </Link>
          </p>
        </div>
      </main>

      <Toast
        isVisible={toast.isVisible}
        message={toast.message}
        type={toast.type}
        onClose={hideToast}
      />
    </div>
  )
}

export default PatientSignupPage
