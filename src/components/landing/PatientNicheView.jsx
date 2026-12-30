import { ArrowRight, CheckCircle2 } from 'lucide-react'
import ServiceCatalog from '../catalog/ServiceCatalog'
import { TestimonialsCarousel } from './TestimonialsCarousel'

function PatientNicheView({ onOpenAuth, onGoToSignup, onAddToCart }) {
  return (
    <div className="w-full flex-1 space-y-16 pb-16">
      <section className="relative isolate overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=2000&q=85"
          alt="Profissional de saúde em um ambiente de atendimento"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-emerald-950/85 via-emerald-900/70 to-slate-900/45" aria-hidden="true" />
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 py-14 md:grid-cols-12 md:px-10 md:py-20">
          <div className="space-y-5 md:col-span-7">
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl">
              Encontre exames e serviços de saúde com mais clareza.
            </h1>
            <p className="max-w-2xl text-lg leading-relaxed text-white/90">
              Compare valores de referência, orientações de preparo e convênios aceitos pela rede.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onGoToSignup}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                Cadastre-se <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('patient')}
                className="rounded-lg border border-white/70 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
              >
                Entrar
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm md:col-span-5">
            <h2 className="text-lg font-semibold text-slate-900">O que você encontra</h2>
            <ul className="mt-5 space-y-4 text-sm text-slate-600">
              <li className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> Busca por nome e código TUSS</li>
              <li className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> Preços de referência e convênios aceitos</li>
              <li className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" /> Orientações para se preparar para o atendimento</li>
            </ul>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl space-y-16 px-6 md:px-10">
        <ServiceCatalog onAddToCart={onAddToCart} />

        <section id="jornada-paciente" className="rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-800 p-6 text-white shadow-md md:p-9">
          <h2 className="text-2xl font-bold md:text-3xl">Informação clara em cada etapa!</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['01', 'Encontre exames e especialistas.', 'Busque por região, convênio, especialidade ou tipo de exame.'],
              ['02', 'Escolha como e onde quer ser atendido.', 'Compare valores e conheça outras opções de referência para fazer a melhor escolha.'],
              ['03', 'Prepare-se com tranquilidade.', 'Consulte todas as orientações necessárias para o seu atendimento.'],
              ['04', 'Acompanhe as confirmações no portal', 'A taxa é de R$ 5,00 por clínica no pedido, após a primeira confirmação de cada clínica. Consulte também as orientações de preparo.'],
            ].map(([number, title, description]) => (
              <article key={number} className="rounded-xl border border-white/15 bg-white/10 p-4">
                <p className="text-sm font-bold text-emerald-200 tabular-nums">{number}</p>
                <h3 className="mt-2 font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-emerald-50">{description}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm font-semibold text-emerald-100 md:text-base">
            Viu como é simples e rápido?
          </p>
        </section>

        <TestimonialsCarousel audience="patient" />
      </main>
    </div>
  )
}

export default PatientNicheView
