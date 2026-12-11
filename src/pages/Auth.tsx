import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DemoBanner } from '../components/Layout';
import { useApp } from '../state/app';

export default function AuthPage() {
  const app = useApp();
  const [tab, setTab] = useState<'login' | 'signup'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const invite = sessionStorage.getItem('lq.pendingInvite');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    if (tab === 'login') await app.signIn(email, password);
    else await app.signUp(name, email, password);
    setLoading(false);
  }

  return (
    <div className="relative z-[1] mx-auto flex min-h-full max-w-md flex-col">
      <DemoBanner />
      <div className="flex flex-1 flex-col justify-center px-6 py-10">
        <div className="page-in mb-8 text-center">
          <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-3xl border border-pink-500/50 bg-pink-500/10 text-4xl shadow-[0_0_40px_rgba(255,45,149,0.35)]">💘</div>
          <h1 className="font-display text-4xl font-bold tracking-[0.18em]">
            <span className="neon-text">LOVE</span> QUEST
          </h1>
          <p className="mt-2 text-white/60">Transforme a rotina do casal em missões, desafios e recompensas.</p>
          {invite && (
            <p className="mt-4 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-sm text-cyan-100">
              💌 Você recebeu um convite (código <b>{invite}</b>). Crie sua conta para entrar no casal.
            </p>
          )}
        </div>

        <div className="hud-panel hud-corner page-in p-5">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1" role="tablist">
            {(['signup', 'login'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`font-display rounded-lg py-2 text-sm font-semibold uppercase tracking-wider transition ${tab === t ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white' : 'text-white/50'}`}>
                {t === 'signup' ? 'Criar conta' : 'Entrar'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="space-y-4">
            {tab === 'signup' && (
              <div>
                <label className="label" htmlFor="name">
                  Seu nome
                </label>
                <input id="name" className="field" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder="Como seu parceiro te chama?" />
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">
                E-mail
              </label>
              <input id="email" className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="voce@email.com" />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Senha
              </label>
              <input id="password" className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} placeholder="mínimo 6 caracteres" />
            </div>
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'Carregando…' : tab === 'login' ? '▶ Entrar no jogo' : '▶ Começar a jogar'}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-white/40">
          {app.mode === 'demo' ? (
            <>
              Dica: abra outra aba para criar a conta do parceiro e testar os dois lados. <Link to="/sobre" className="underline">Como funciona</Link>
            </>
          ) : (
            'Seus dados ficam protegidos e visíveis apenas para o seu casal.'
          )}
        </p>
      </div>
    </div>
  );
}
