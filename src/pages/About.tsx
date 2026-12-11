import { Link } from 'react-router-dom';
import { useApp } from '../state/app';

export default function AboutPage() {
  const { mode } = useApp();
  return (
    <div className="relative z-[1] mx-auto max-w-md space-y-4 px-5 py-8">
      <Link to="/" className="btn-ghost !py-2 text-xs">
        ← Voltar
      </Link>
      <h1 className="font-display text-3xl font-bold">
        <span className="neon-text">LOVE</span> QUEST
      </h1>
      <p className="text-white/70">Um jogo de missões para casais: um cria desafios para o outro, as missões aparecem no mapa, e cada conclusão aprovada rende XP, pontos e corações para trocar por prêmios.</p>
      <div className={`hud-panel p-4 text-sm ${mode === 'demo' ? 'border-amber-400/50' : 'border-emerald-400/50'}`}>
        <div className="font-display mb-1 font-bold">{mode === 'demo' ? '⚠️ Modo demonstração ativo' : '✅ Conectado ao Supabase'}</div>
        {mode === 'demo' ? (
          <ul className="list-disc space-y-1 pl-5 text-white/70">
            <li>O Supabase ainda não foi configurado (variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).</li>
            <li>Contas e dados ficam apenas no armazenamento deste navegador — nada é enviado a servidores.</li>
            <li>Para testar o casal: crie uma conta, crie o casal, abra uma nova aba e crie a conta do parceiro usando o código.</li>
            <li>Com o Supabase configurado, cada parceiro usa o próprio celular e tudo sincroniza em tempo real.</li>
          </ul>
        ) : (
          <p className="text-white/70">Autenticação e dados no Supabase, com regras de segurança que permitem a cada casal ver apenas os próprios dados.</p>
        )}
      </div>
      <div className="hud-panel space-y-1 p-4 text-sm text-white/70">
        <div className="font-display font-bold text-white">Privacidade e localização</div>
        <p>O GPS só é usado depois que você autoriza no navegador, para mostrar sua posição e a distância até as missões. A busca de endereço usa o serviço Nominatim do OpenStreetMap apenas quando você pesquisa.</p>
        <p>Mapas © colaboradores do OpenStreetMap.</p>
      </div>
    </div>
  );
}
