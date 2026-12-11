import { Link } from 'react-router-dom';
import { Empty, PageHeader, timeAgo } from '../components/ui';
import { useApp, useData } from '../state/app';

export default function NotificationsPage() {
  const d = useData();
  const app = useApp();
  const unread = d.notifications.filter((n) => !n.read).length;
  const list = [...d.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <div>
      <PageHeader
        title="Notificações"
        subtitle={unread ? `${unread} não lidas` : 'Tudo em dia'}
        back
        right={
          unread > 0 ? (
            <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => app.markAllRead()}>
              Marcar lidas
            </button>
          ) : undefined
        }
      />
      {list.length === 0 ? (
        <Empty icon="🔔" title="Nenhuma notificação" text="Avisos de novas missões, aprovações e prêmios aparecem aqui." />
      ) : (
        <div className="stagger space-y-2">
          {list.map((n) => {
            const inner = (
              <>
                {!n.read && <span className="absolute left-0 top-0 h-full w-1 rounded-l-[14px] bg-pink-500 shadow-[0_0_10px_#ff2d95]" />}
                <div className="font-display text-sm font-bold tracking-wide">{n.title}</div>
                <div className="mt-0.5 text-sm text-white/65">{n.body}</div>
                <div className="mt-1 text-[11px] text-white/35">{timeAgo(n.created_at)}</div>
              </>
            );
            const cls = `hud-panel relative block p-3.5 pl-4 ${n.read ? 'opacity-70' : ''}`;
            return n.mission_id && d.missions.some((m) => m.id === n.mission_id) ? (
              <Link key={n.id} to={`/missoes/${n.mission_id}`} className={`${cls} tap`} onClick={() => !n.read && app.markAllRead()} data-testid="notification">
                {inner}
              </Link>
            ) : (
              <div key={n.id} className={cls} data-testid="notification">
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
