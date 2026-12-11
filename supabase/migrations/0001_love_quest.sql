-- =====================================================================
-- LOVE QUEST — esquema do banco (Supabase / PostgreSQL)
-- Cada casal só enxerga os próprios dados (Row Level Security).
-- Escritas sensíveis (missões, pontuação, resgates) passam por funções
-- SECURITY DEFINER que validam as regras do jogo no servidor.
-- =====================================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------ tabelas
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  name text,
  photo_url text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Jogador',
  avatar_url text,
  couple_id uuid references public.couples(id) on delete set null,
  xp integer not null default 0 check (xp >= 0),
  points integer not null default 0 check (points >= 0),
  hearts integer not null default 0 check (hearts >= 0),
  created_at timestamptz not null default now()
);
create index on public.profiles(couple_id);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  assigned_to uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text not null default '',
  category text not null check (category in ('romance','daily','food','home','surprise','street','together')),
  location_name text,
  lat double precision,
  lng double precision,
  deadline timestamptz,
  difficulty smallint not null check (difficulty between 1 and 4),
  xp integer not null,
  points integer not null check (points between 0 and 10000),
  hearts integer not null check (hearts between 0 and 100),
  photo_url text,
  status text not null default 'new' check (status in ('new','in_progress','completed','approved','expired')),
  review_note text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  approved_at timestamptz
);
create index on public.missions(couple_id);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '',
  icon text not null default '🎁',
  cost_points integer not null default 0 check (cost_points >= 0),
  cost_hearts integer not null default 0 check (cost_hearts >= 0),
  created_at timestamptz not null default now()
);
create index on public.rewards(couple_id);

create table public.redemptions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  reward_id uuid references public.rewards(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  icon text not null default '🎁',
  cost_points integer not null,
  cost_hearts integer not null,
  status text not null default 'pending' check (status in ('pending','delivered')),
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index on public.redemptions(couple_id);

-- pontuações (extrato de XP / pontos / corações)
create table public.score_events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  xp integer not null default 0,
  points integer not null default 0,
  hearts integer not null default 0,
  reason text not null,
  mission_id uuid references public.missions(id) on delete set null,
  redemption_id uuid references public.redemptions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.score_events(couple_id);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  unique (user_id, code)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  mission_id uuid references public.missions(id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications(user_id, created_at desc);

-- ------------------------------------------------------------ helpers
create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select couple_id from public.profiles where id = auth.uid()
$$;

create or replace function public.level_of(p_xp integer)
returns integer language sql immutable as $$
  select case when p_xp >= 3000 then 5 when p_xp >= 1600 then 4 when p_xp >= 800 then 3 when p_xp >= 300 then 2 else 1 end
$$;

create or replace function public.level_title(p_level integer)
returns text language sql immutable as $$
  select case p_level when 1 then 'Iniciante' when 2 then 'Parceiro dedicado' when 3 then 'Especialista em agradar'
    when 4 then 'Mestre das missões' else 'Lenda do relacionamento' end
$$;

create or replace function public.push_notification(p_couple uuid, p_user uuid, p_type text, p_title text, p_body text, p_mission uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(couple_id, user_id, type, title, body, mission_id)
  values (p_couple, p_user, p_type, p_title, p_body, p_mission)
$$;
revoke execute on function public.push_notification(uuid, uuid, text, text, text, uuid) from public, anon, authenticated;

-- perfil criado automaticamente no cadastro
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- ------------------------------------------------------------ RLS
alter table public.couples enable row level security;
alter table public.profiles enable row level security;
alter table public.missions enable row level security;
alter table public.rewards enable row level security;
alter table public.redemptions enable row level security;
alter table public.score_events enable row level security;
alter table public.achievements enable row level security;
alter table public.notifications enable row level security;

create policy "perfil próprio e do parceiro" on public.profiles for select
  using (id = auth.uid() or (couple_id is not null and couple_id = public.my_couple_id()));
create policy "editar o próprio perfil" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- só nome e foto são editáveis pelo cliente; XP/pontos/casal mudam apenas via funções
revoke update on public.profiles from anon, authenticated;
grant update (name, avatar_url) on public.profiles to authenticated;

create policy "ver o próprio casal" on public.couples for select using (id = public.my_couple_id());
create policy "editar o próprio casal" on public.couples for update
  using (id = public.my_couple_id()) with check (id = public.my_couple_id());
revoke update on public.couples from anon, authenticated;
grant update (name, photo_url) on public.couples to authenticated;

create policy "missões do casal" on public.missions for select using (couple_id = public.my_couple_id());

create policy "prêmios do casal" on public.rewards for select using (couple_id = public.my_couple_id());
create policy "criar prêmio" on public.rewards for insert
  with check (couple_id = public.my_couple_id() and created_by = auth.uid());
create policy "editar prêmio" on public.rewards for update
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "apagar prêmio" on public.rewards for delete using (couple_id = public.my_couple_id());

create policy "resgates do casal" on public.redemptions for select using (couple_id = public.my_couple_id());
create policy "pontuações do casal" on public.score_events for select using (couple_id = public.my_couple_id());

create policy "conquistas do casal" on public.achievements for select using (couple_id = public.my_couple_id());
create policy "desbloquear conquista" on public.achievements for insert
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());

create policy "minhas notificações" on public.notifications for select using (user_id = auth.uid());
create policy "marcar como lida" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "apagar notificação" on public.notifications for delete using (user_id = auth.uid());
create policy "notificar alguém do casal" on public.notifications for insert
  with check (
    couple_id = public.my_couple_id()
    and exists (select 1 from public.profiles p where p.id = user_id and p.couple_id = public.my_couple_id())
  );
revoke update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

-- ------------------------------------------------------------ funções do jogo
create or replace function public.create_couple()
returns public.couples language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_couple public.couples;
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  if (select couple_id from profiles where id = auth.uid()) is not null then
    raise exception 'Você já faz parte de um casal.';
  end if;
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
               from generate_series(1, 6));
    exit when not exists (select 1 from couples where invite_code = v_code);
  end loop;
  insert into couples(invite_code, created_by) values (v_code, auth.uid()) returning * into v_couple;
  update profiles set couple_id = v_couple.id where id = auth.uid();
  return v_couple;
end $$;

create or replace function public.join_couple(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_couple uuid;
  v_me profiles;
  r record;
begin
  select * into v_me from profiles where id = auth.uid();
  if v_me.id is null then raise exception 'Não autenticado'; end if;
  if v_me.couple_id is not null then raise exception 'Você já faz parte de um casal.'; end if;
  select id into v_couple from couples where invite_code = upper(trim(p_code));
  if v_couple is null then raise exception 'Código de convite inválido.'; end if;
  if (select count(*) from profiles where couple_id = v_couple) >= 2 then
    raise exception 'Este casal já está completo.';
  end if;
  update profiles set couple_id = v_couple where id = auth.uid();
  for r in select id from profiles where couple_id = v_couple and id <> auth.uid() loop
    perform push_notification(v_couple, r.id, 'partner_joined', '💑 CASAL FORMADO!',
      v_me.name || ' aceitou seu convite. Que comecem as missões!');
  end loop;
end $$;

create or replace function public.create_mission(
  p_title text, p_description text, p_category text, p_assigned_to uuid,
  p_location_name text, p_lat double precision, p_lng double precision,
  p_deadline timestamptz, p_difficulty smallint, p_points integer, p_hearts integer, p_photo_url text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_me profiles;
  v_id uuid;
begin
  select * into v_me from profiles where id = auth.uid();
  if v_me.couple_id is null then raise exception 'Você ainda não está vinculado a um casal.'; end if;
  if (select count(*) from profiles where couple_id = v_me.couple_id) < 2 then
    raise exception 'Convide seu parceiro antes de criar missões.';
  end if;
  if not exists (select 1 from profiles where id = p_assigned_to and couple_id = v_me.couple_id) then
    raise exception 'Responsável inválido.';
  end if;
  if char_length(trim(p_title)) < 3 then raise exception 'Dê um nome à missão (mínimo 3 letras).'; end if;
  if p_deadline is not null and p_deadline < now() then raise exception 'O prazo precisa estar no futuro.'; end if;
  insert into missions(couple_id, created_by, assigned_to, title, description, category, location_name, lat, lng,
                       deadline, difficulty, xp, points, hearts, photo_url)
  values (v_me.couple_id, auth.uid(), p_assigned_to, trim(p_title), coalesce(trim(p_description), ''), p_category,
          p_location_name, p_lat, p_lng, p_deadline, p_difficulty,
          case p_difficulty when 1 then 50 when 2 then 100 when 3 then 200 else 400 end,
          p_points, p_hearts, p_photo_url)
  returning id into v_id;
  if p_assigned_to <> auth.uid() then
    perform push_notification(v_me.couple_id, p_assigned_to, 'mission_new', '🚨 NOVA MISSÃO DESBLOQUEADA!',
      v_me.name || ' te enviou: ' || trim(p_title), v_id);
  end if;
  return v_id;
end $$;

create or replace function public.mission_action(p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me profiles;
  v_m missions;
  v_approver uuid;
  v_hero profiles;
  v_old_level int;
  v_new_level int;
  r record;
begin
  select * into v_me from profiles where id = auth.uid();
  select * into v_m from missions where id = p_id and couple_id = v_me.couple_id for update;
  if v_m.id is null then raise exception 'Missão não encontrada.'; end if;
  select id into v_approver from profiles where couple_id = v_m.couple_id and id <> v_m.assigned_to limit 1;

  if v_m.status in ('new', 'in_progress') and v_m.deadline is not null and v_m.deadline < now() then
    update missions set status = 'expired' where id = p_id;
    raise exception 'O prazo desta missão já acabou.';
  end if;

  if p_action = 'start' then
    if v_m.assigned_to <> auth.uid() then raise exception 'Só o responsável pode iniciar a missão.'; end if;
    if v_m.status <> 'new' then raise exception 'Esta missão já foi iniciada.'; end if;
    update missions set status = 'in_progress', started_at = now() where id = p_id;

  elsif p_action = 'complete' then
    if v_m.assigned_to <> auth.uid() then raise exception 'Só o responsável pode concluir a missão.'; end if;
    if v_m.status not in ('new', 'in_progress') then raise exception 'Esta missão não pode ser concluída agora.'; end if;
    update missions set status = 'completed', completed_at = now(), started_at = coalesce(started_at, now()),
      review_note = nullif(trim(p_note), '') where id = p_id;
    if v_approver is not null then
      perform push_notification(v_m.couple_id, v_approver, 'mission_completed', '✅ MISSÃO CONCLUÍDA!',
        v_me.name || ' concluiu "' || v_m.title || '". Confirme para liberar a recompensa.', p_id);
    end if;

  elsif p_action = 'approve' then
    if v_approver is distinct from auth.uid() then raise exception 'Só seu parceiro pode aprovar esta missão.'; end if;
    if v_m.status <> 'completed' then raise exception 'A missão ainda não foi concluída.'; end if;
    update missions set status = 'approved', approved_at = now() where id = p_id;
    select * into v_hero from profiles where id = v_m.assigned_to for update;
    v_old_level := level_of(v_hero.xp);
    update profiles set xp = xp + v_m.xp, points = points + v_m.points, hearts = hearts + v_m.hearts
      where id = v_hero.id;
    insert into score_events(couple_id, user_id, xp, points, hearts, reason, mission_id)
      values (v_m.couple_id, v_hero.id, v_m.xp, v_m.points, v_m.hearts, 'Missão: ' || v_m.title, p_id);
    perform push_notification(v_m.couple_id, v_hero.id, 'mission_approved', '🏆 MISSÃO APROVADA!',
      'Você ganhou ' || v_m.xp || ' XP, ' || v_m.points || ' pontos e ' || v_m.hearts || ' ❤️ em "' || v_m.title || '".', p_id);
    v_new_level := level_of(v_hero.xp + v_m.xp);
    if v_new_level > v_old_level then
      perform push_notification(v_m.couple_id, v_hero.id, 'level_up', '⬆️ NÍVEL ' || v_new_level || '!',
        'Você agora é ' || level_title(v_new_level) || '.');
    end if;
    for r in select title from rewards
      where couple_id = v_m.couple_id
        and not (v_hero.points >= cost_points and v_hero.hearts >= cost_hearts)
        and (v_hero.points + v_m.points >= cost_points and v_hero.hearts + v_m.hearts >= cost_hearts)
    loop
      perform push_notification(v_m.couple_id, v_hero.id, 'reward_unlocked', '🎁 RECOMPENSA DESBLOQUEADA!',
        'Você já pode resgatar: ' || r.title);
    end loop;

  elsif p_action = 'reject' then
    if v_approver is distinct from auth.uid() then raise exception 'Só seu parceiro pode devolver esta missão.'; end if;
    if v_m.status <> 'completed' then raise exception 'A missão ainda não foi concluída.'; end if;
    update missions set status = 'in_progress', completed_at = null, review_note = nullif(trim(p_note), '') where id = p_id;
    perform push_notification(v_m.couple_id, v_m.assigned_to, 'mission_rejected', '↩️ MISSÃO DEVOLVIDA',
      v_me.name || ' pediu ajustes em "' || v_m.title || '"' || coalesce(': ' || nullif(trim(p_note), ''), '.'), p_id);
  else
    raise exception 'Ação inválida.';
  end if;
end $$;

create or replace function public.delete_mission(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_m missions;
begin
  select * into v_m from missions where id = p_id and couple_id = my_couple_id();
  if v_m.id is null then raise exception 'Missão não encontrada.'; end if;
  if v_m.created_by <> auth.uid() then raise exception 'Só quem criou pode cancelar a missão.'; end if;
  if v_m.status = 'approved' then raise exception 'Missões aprovadas ficam no histórico.'; end if;
  delete from missions where id = p_id;
end $$;

create or replace function public.expire_missions()
returns void language sql security definer set search_path = public as $$
  update missions set status = 'expired'
  where couple_id = my_couple_id() and status in ('new', 'in_progress') and deadline is not null and deadline < now()
$$;

create or replace function public.redeem_reward(p_reward uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me profiles;
  v_r rewards;
  v_red uuid;
  r record;
begin
  select * into v_me from profiles where id = auth.uid() for update;
  select * into v_r from rewards where id = p_reward and couple_id = v_me.couple_id;
  if v_r.id is null then raise exception 'Recompensa não encontrada.'; end if;
  if v_me.points < v_r.cost_points or v_me.hearts < v_r.cost_hearts then
    raise exception 'Saldo insuficiente para este prêmio.';
  end if;
  update profiles set points = points - v_r.cost_points, hearts = hearts - v_r.cost_hearts where id = v_me.id;
  insert into redemptions(couple_id, reward_id, user_id, title, icon, cost_points, cost_hearts)
    values (v_me.couple_id, v_r.id, v_me.id, v_r.title, v_r.icon, v_r.cost_points, v_r.cost_hearts)
    returning id into v_red;
  insert into score_events(couple_id, user_id, points, hearts, reason, redemption_id)
    values (v_me.couple_id, v_me.id, -v_r.cost_points, -v_r.cost_hearts, 'Resgate: ' || v_r.title, v_red);
  for r in select id from profiles where couple_id = v_me.couple_id and id <> v_me.id loop
    perform push_notification(v_me.couple_id, r.id, 'reward_redeemed', '🎁 PRÊMIO RESGATADO!',
      v_me.name || ' resgatou "' || v_r.title || '". Hora de entregar!');
  end loop;
end $$;

create or replace function public.deliver_redemption(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me profiles;
  v_red redemptions;
begin
  select * into v_me from profiles where id = auth.uid();
  select * into v_red from redemptions where id = p_id and couple_id = v_me.couple_id for update;
  if v_red.id is null then raise exception 'Resgate não encontrado.'; end if;
  if v_red.user_id = v_me.id then raise exception 'Quem entrega o prêmio é seu parceiro.'; end if;
  if v_red.status <> 'pending' then raise exception 'Este prêmio já foi entregue.'; end if;
  update redemptions set status = 'delivered', delivered_at = now() where id = p_id;
  perform push_notification(v_me.couple_id, v_red.user_id, 'reward_delivered', '💝 PRÊMIO ENTREGUE!',
    v_me.name || ' marcou "' || v_red.title || '" como entregue.');
end $$;

revoke execute on function public.create_couple() from public, anon;
revoke execute on function public.join_couple(text) from public, anon;
revoke execute on function public.create_mission(text, text, text, uuid, text, double precision, double precision, timestamptz, smallint, integer, integer, text) from public, anon;
revoke execute on function public.mission_action(uuid, text, text) from public, anon;
revoke execute on function public.delete_mission(uuid) from public, anon;
revoke execute on function public.expire_missions() from public, anon;
revoke execute on function public.redeem_reward(uuid) from public, anon;
revoke execute on function public.deliver_redemption(uuid) from public, anon;
grant execute on function public.create_couple() to authenticated;
grant execute on function public.join_couple(text) to authenticated;
grant execute on function public.create_mission(text, text, text, uuid, text, double precision, double precision, timestamptz, smallint, integer, integer, text) to authenticated;
grant execute on function public.mission_action(uuid, text, text) to authenticated;
grant execute on function public.delete_mission(uuid) to authenticated;
grant execute on function public.expire_missions() to authenticated;
grant execute on function public.redeem_reward(uuid) to authenticated;
grant execute on function public.deliver_redemption(uuid) to authenticated;

-- ------------------------------------------------------------ realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.missions, public.notifications, public.rewards, public.redemptions,
      public.profiles, public.couples, public.achievements;
  end if;
end $$;
