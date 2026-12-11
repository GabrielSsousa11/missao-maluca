import { useState } from 'react';
import { DemoBanner } from '../components/Layout';
import { Avatar } from '../components/ui';
import { firstName } from '../lib/game';
import { useApp, useData } from '../state/app';

export default function CoupleSetup() {
  const app = useApp();
  const d = useData();
  const [code, setCode] = useState(() => sessionStorage.getItem('lq.pendingInvite') ?? '');
  const [loading, setLoading] = useState(false);

  async function join() {
    setLoading(true);
    if (await app.joinCouple(code)) sessionStorage.removeItem('lq.pendingInvite');
    setLoading(false);
  }

  return (
    <div className="relative z-[1] mx-auto flex min-h-full max-w-md flex-col">
      <DemoBanner />
      <div className="flex flex-1 flex-col justify-center gap-5 px-6 py-10">
        <div className="page-in flex items-center gap-3">
          <Avatar name={d.me.name} url={d.me.avatar_url} size={56} />
          <div>
            <p className="font-display text-xs tracking-[0.3em] text-white/50">JOGADOR 1</p>
            <h1 className="font-display text-2xl font-bold">Olá, {firstName(d.me.name)}!</h1>
          </div>
        </div>
        {app.mode === 'demo' && (
          <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3 text-sm text-amber-100" data-testid="demo-couple-warning">
            <b>⚠️ Modo demonstração:</b> o código do casal só funciona <b>neste aparelho</b>. Para conectar o celular do seu parceiro, o app precisa estar ligado ao servidor (Supabase).
          </div>
        )}
        <p className="text-white/65">Para começar as missões, conecte sua conta à do seu parceiro. Um de vocês cria o casal e envia o código; o outro entra com ele.</p>

        <div className="hud-panel hud-corner page-in space-y-3 p-5">
          <h2 className="section-title">Tenho um código</h2>
          <input className="field font-display text-center text-2xl font-bold uppercase tracking-[0.4em]" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABC123" aria-label="Código de convite" />
          <button className="btn-cyan w-full" disabled={code.length !== 6 || loading} onClick={join}>
            💞 Entrar no casal
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-white/35">
          <div className="h-px flex-1 bg-white/10" /> OU <div className="h-px flex-1 bg-white/10" />
        </div>

        <div className="hud-panel page-in space-y-3 p-5">
          <h2 className="section-title">Criar nosso casal</h2>
          <p className="text-sm text-white/55">Você recebe um código e um link para enviar ao seu parceiro.</p>
          <button
            className="btn-primary w-full"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              await app.createCouple();
              setLoading(false);
            }}
          >
            ✨ Criar casal
          </button>
        </div>
        <button className="mx-auto text-sm text-white/40 underline" onClick={() => app.signOut()}>
          Sair da conta
        </button>
      </div>
    </div>
  );
}
