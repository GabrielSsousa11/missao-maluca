# 💘 LOVE QUEST

Aplicativo mobile (web app instalável) de **missões para casais**, com visual inspirado em jogos de mundo aberto: um parceiro cria missões para o outro, as missões aparecem num mapa estilo GPS de jogo, e cada conclusão aprovada rende **XP, pontos e corações** que podem ser trocados por prêmios.

> Identidade visual própria (dark mode, rosa/roxo/azul neon). Nenhum logotipo, personagem, mapa ou fonte de GTA é usado.

## Funcionalidades

| Área | O que tem |
| --- | --- |
| **Conta e casal** | Cadastro/login, criação do casal com **código de 6 letras** e **link de convite** (`#/convite/CODIGO`), vínculo de exatamente duas contas. |
| **Início** | Avatares e nomes do casal, saudação por horário, nível, barra de XP, pontos, corações, missões concluídas/pendentes, atalhos para mapa e nova missão, seção **MISSÕES DE HOJE**. |
| **Missões** | Nome, descrição, responsável (parceiro ou você mesmo), 7 categorias, local (busca de endereço, toque no mapa ou GPS), data/hora limite, dificuldade (Fácil 50 XP · Médio 100 · Difícil 200 · Lendária 400), pontos, corações e foto de referência. Modelos prontos ("TRAGA UM CAFÉ PARA ELA", "OPERAÇÃO JANTAR"…). |
| **Status** | Nova missão → Em andamento → Concluída → Aprovada, além de Expirada (prazo vencido) e devolução para ajustes. **Só o outro parceiro aprova** — é ele que libera a recompensa. |
| **Mapa** | Leaflet + OpenStreetMap com estilo escuro de jogo, marcadores neon por categoria, distância até cada missão, card ao tocar no marcador, botão **Navegar** (Google Maps), filtro por categoria, "missão mais próxima". A localização só é lida **depois da autorização** do usuário — nunca é simulada. |
| **Recompensas** | Catálogo de prêmios do casal (com sugestões), resgate com pontos/corações, aviso ao parceiro, marcação de "entregue" e extrato de pontuação. |
| **Perfil** | Foto, nome, nível, XP, concluídas/pendentes, 12 conquistas (compartilháveis), histórico de atividades, estatísticas do casal, nome e foto do casal, configurações. |
| **Notificações** | Nova missão, missão concluída, missão aprovada, recompensa desbloqueada, prêmio resgatado/entregue, subida de nível, conquista e **missão perto do prazo** (menos de 2h). Badge no sino, toast, som e notificação do sistema opcional. |
| **Experiência** | Tela de "MISSÃO CUMPRIDA!" com confete e +XP, animações de entrada, efeitos sonoros sintetizados (desligáveis), feedback em toda ação, layout para celular. |

Níveis: **1** Iniciante (0 XP) · **2** Parceiro dedicado (300) · **3** Especialista em agradar (800) · **4** Mestre das missões (1600) · **5** Lenda do relacionamento (3000).

## Tecnologias

React 19 · TypeScript · Vite · Tailwind CSS 4 · React Router · Supabase (Auth, Postgres, RLS, Realtime) · Leaflet + OpenStreetMap (tiles) + Nominatim (busca de endereço) · Vitest · Playwright.

## Rodando

```bash
npm install
```

```bash
npm run dev
```

Abra `http://localhost:5173`. No celular, use o IP da máquina na mesma rede (`npm run dev -- --host`).

### Dois modos

**1. Supabase (modo real)** — cada parceiro usa o próprio celular e tudo sincroniza em tempo real.

1. Crie um projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, execute o arquivo [`supabase/migrations/0001_love_quest.sql`](supabase/migrations/0001_love_quest.sql) (ou `supabase db push` com a CLI).
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (em *Project Settings → API*).
4. Em *Authentication → URL Configuration*, adicione a URL onde o app vai rodar (para o link de confirmação de e-mail). Se preferir testar sem confirmar e-mail, desative *Confirm email* em *Authentication → Providers → Email*.

**2. Modo demonstração** — usado automaticamente quando o `.env` não está configurado. Uma faixa amarela avisa isso em todas as telas. Contas e dados ficam **somente no `localStorage` deste navegador**; nada é enviado a servidores. Para testar o casal: crie a primeira conta e o casal, abra **outra aba**, toque em *Perfil → Sair da conta*, abra o link de convite e crie a conta do parceiro. As abas sincronizam entre si.

## App Android (APK)

O projeto Android fica em `android/` (Capacitor). Para gerar o APK (requer JDK 21, Android SDK com plataforma 37 e Node 24 para a CLI do Capacitor):

```bash
npm run build && npx cap sync android
```

```bash
cd android && ./gradlew assembleDebug
```

O arquivo sai em `android/app/build/outputs/apk/debug/app-debug.apk`. Configure o `.env` **antes** do `npm run build` para o APK usar o Supabase; sem ele, o APK roda em modo demonstração (dados só no aparelho). Para publicar na Play Store, gere um build de release assinado com sua própria chave (`./gradlew bundleRelease`).

## Segurança (Supabase)

- **Row Level Security** em todas as tabelas: cada usuário só lê o próprio perfil, o do parceiro e os dados do próprio casal; notificações são visíveis apenas ao destinatário.
- O cliente só pode editar `name`/`avatar_url` do próprio perfil e `name`/`photo_url` do casal (permissões por coluna). **XP, pontos, corações e status de missões não podem ser alterados diretamente.**
- Regras do jogo ficam em funções `SECURITY DEFINER` validadas no servidor: `create_couple`, `join_couple`, `create_mission`, `mission_action` (iniciar/concluir/aprovar/devolver), `delete_mission`, `expire_missions`, `redeem_reward`, `deliver_redemption`. Ex.: só o responsável conclui, só o parceiro aprova, resgate exige saldo, casal tem no máximo 2 membros.

Tabelas: `profiles` (usuários + saldo), `couples`, `missions`, `rewards`, `redemptions`, `score_events` (pontuações), `achievements`, `notifications`.

## Testes

```bash
npm test
```

Testes unitários das regras do jogo (níveis, ciclo da missão, permissões, isolamento entre casais, resgates, conquistas).

```bash
npm run dev -- --port 5173
```

```bash
npm run test:e2e
```

Teste ponta a ponta com **dois parceiros em duas abas** (modo demonstração): cadastro, convite por link, criação de prêmio, criação de missão com local no mapa, notificação, mapa com GPS, aceitar → concluir → aprovar, comemoração, saldo, conquista, lembrete de prazo e verificação de todas as rotas.

O SQL também foi validado num PostgreSQL 16 local (com `auth.uid()` simulado): fluxo completo, bloqueio de edição direta de XP, isolamento de um terceiro usuário e bloqueio de chamadas anônimas.

## Limitações conhecidas

- **Notificações com o app fechado** (push real) exigem um servidor de Web Push / service worker que não está configurado. Hoje os avisos chegam em tempo real com o app aberto (toast, som e notificação do sistema quando a aba está em segundo plano).
- Fotos são reduzidas no aparelho (máx. 640px) e salvas junto aos registros; para muitos usuários, o ideal é migrar para o Supabase Storage.
- A busca de endereço usa o Nominatim público (limite de 1 requisição/s); para produção em escala use um provedor próprio de geocodificação.
- No modo demonstração, abas diferentes compartilham o mesmo armazenamento local; ações simultâneas nas duas abas no mesmo instante podem raramente se sobrepor.

## Estrutura

```
src/
  backend/      interface + Supabase + modo demonstração (engine.ts espelha as funções SQL)
  state/        sessão/dados (app.tsx), GPS (geo.tsx), toasts e comemorações (ui.tsx)
  pages/        Início, Mapa, Missões, Detalhe, Nova missão, Recompensas, Perfil, Notificações, Login, Casal
  components/   layout com barra inferior, cards, mapas, componentes de UI
  lib/          regras de jogo (níveis, categorias, conquistas), geo, imagem, sons
supabase/migrations/0001_love_quest.sql
tests/          unitários (Vitest) e e2e (Playwright)
```
