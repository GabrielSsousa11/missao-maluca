import { isNative } from '../lib/native';
import { useData } from '../state/app';
import { useUI } from '../state/ui';

export function inviteLink(code: string) {
  return `${window.location.origin}${window.location.pathname}#/convite/${code}`;
}

export function InviteCard({ compact = false }: { compact?: boolean }) {
  const d = useData();
  const ui = useUI();
  if (!d.couple) return null;
  const code = d.couple.invite_code;
  const link = inviteLink(code);
  async function share() {
    const text = isNative
      ? `💘 Bora jogar LOVE QUEST comigo? Instale o app e use o código ${code} para entrar no nosso casal.`
      : `💘 Bora jogar LOVE QUEST comigo? Use o código ${code} ou abra: ${link}`;
    if (navigator.share) {
      try {
        await navigator.share(isNative ? { title: 'LOVE QUEST', text } : { title: 'LOVE QUEST', text, url: link });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      ui.toast('Convite copiado! Cole e envie para seu parceiro.', 'success');
    } catch {
      ui.toast(`Código: ${code}`, 'info');
    }
  }
  return (
    <div className={`hud-panel hud-corner ${compact ? 'p-4' : 'p-5'} space-y-3`} data-testid="invite-card">
      {!compact && (
        <>
          <h2 className="section-title">Convide seu parceiro</h2>
          <p className="text-sm text-white/60">As missões começam quando vocês dois estiverem conectados. Envie o código ou o link:</p>
        </>
      )}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-pink-500/50 bg-pink-500/5 px-4 py-3">
        <div className="min-w-0">
          <div className="label !mb-0">Código do casal</div>
          <div className="font-display text-2xl font-bold tracking-[0.25em] text-pink-300 min-[380px]:text-3xl min-[380px]:tracking-[0.35em]" data-testid="invite-code">
            {code}
          </div>
        </div>
        <button className="btn-primary shrink-0 !px-4 !py-2.5 text-xs" onClick={share}>
          Enviar
        </button>
      </div>
      {!isNative && (
      <button
        className="w-full truncate text-left text-xs text-white/40 underline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            ui.toast('Link copiado!', 'success');
          } catch {
            ui.toast(link, 'info');
          }
        }}
      >
        🔗 {link}
      </button>
      )}
    </div>
  );
}
