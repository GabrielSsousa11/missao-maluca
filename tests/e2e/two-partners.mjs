// Teste ponta a ponta no MODO DEMONSTRAÇÃO: dois parceiros em duas abas.
// Uso: npx vite --port 5173 & node tests/e2e/two-partners.mjs
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173/';
const SHOTS = process.env.SHOTS_DIR;
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], geolocation: { latitude: -23.5614, longitude: -46.6559 }, permissions: ['geolocation'] });
const errors = [];
const watch = (p, who) => {
  p.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/tile|Failed to load resource|nominatim/i.test(m.text()) && errors.push(`${who} console: ${m.text()}`));
};
const shot = async (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });
const step = (s) => console.log('✔', s);

const A = await ctx.newPage();
watch(A, 'Ana');
await A.goto(BASE);
await A.evaluate(() => localStorage.clear());
await A.reload();
await A.getByLabel('Seu nome').fill('Ana Souza');
await A.getByLabel('E-mail').fill('ana@teste.com');
await A.getByLabel('Senha').fill('segredo1');
await shot(A, '01-cadastro');
await A.getByRole('button', { name: /Começar a jogar/ }).click();
await A.getByRole('button', { name: /Criar casal/ }).click();
const code = (await A.getByTestId('invite-code').first().textContent()).trim();
step(`Ana criou casal com código ${code}`);
await shot(A, '02-dashboard-sem-parceiro');

const B = await ctx.newPage();
watch(B, 'Bruno');
await B.goto(`${BASE}#/convite/${code}`);
// nova aba herda a última sessão no modo demo: sai para criar a conta do parceiro
await B.getByRole('navigation').getByRole('link', { name: 'Perfil' }).click();
await B.getByRole('button', { name: 'Sair da conta' }).click();
await B.goto(`${BASE}#/convite/${code}`);
await B.getByText(/Você recebeu um convite/).waitFor();
await B.getByLabel('Seu nome').fill('Bruno Lima');
await B.getByLabel('E-mail').fill('bruno@teste.com');
await B.getByLabel('Senha').fill('segredo2');
await B.getByRole('button', { name: /Começar a jogar/ }).click();
await B.getByLabel('Código de convite').waitFor();
if ((await B.getByLabel('Código de convite').inputValue()) !== code) throw new Error('código do convite não foi preenchido');
await B.getByRole('button', { name: /Entrar no casal/ }).click();
await B.getByTestId('greeting').filter({ hasText: 'Ana' }).waitFor();
step('Bruno entrou no casal pelo link de convite');

// Ana recebe a notificação de casal formado (sincronização entre abas)
await A.getByTestId('greeting').filter({ hasText: 'Bruno' }).waitFor({ timeout: 5000 });
step('Ana vê o Bruno no dashboard (sync entre abas)');

// Ana cadastra um prêmio
await A.getByRole('navigation').getByRole('link', { name: 'Prêmios' }).click();
await A.getByRole('button', { name: '＋ Prêmio' }).click();
await A.getByRole('button', { name: /Escolher o próximo filme/ }).click();
await A.getByRole('button', { name: 'Salvar prêmio' }).click();
await A.getByTestId('reward-card').first().waitFor();
step('Prêmio cadastrado');

// Ana cria missão para Bruno com local no mapa
await A.getByRole('navigation').getByRole('link', { name: 'Início' }).click();
await A.getByRole('link', { name: /Nova missão/ }).click();
await A.getByRole('button', { name: /TRAGA UM CAFÉ/ }).click();
await A.locator('.leaflet-container').first().click({ position: { x: 150, y: 110 } });
await A.getByText(/📍 /).last().waitFor();
await A.getByRole('button', { name: /Aumentar Pontos/ }).click();
await shot(A, '03-nova-missao');
await A.getByRole('button', { name: /Enviar missão/ }).click();
await A.getByRole('button', { name: 'CONTINUAR' }).click();
await A.getByTestId('mission-title').waitFor();
step('Missão criada com localização');

// Bruno recebe a missão
await B.getByRole('navigation').getByRole('link', { name: 'Início' }).click();
await B.getByTestId('unread-badge').waitFor({ timeout: 5000 });
await B.getByTestId('mission-card').first().waitFor();
await shot(B, '04-dashboard-bruno');
await B.getByRole('link', { name: /Notificações/ }).click();
await B.getByText('🚨 NOVA MISSÃO DESBLOQUEADA!').first().waitFor();
step('Bruno recebeu notificação de nova missão');

// Mapa
await B.getByRole('navigation').getByRole('link', { name: 'Mapa' }).click();
await B.locator('.mission-marker').first().waitFor();
await B.locator('.user-marker').waitFor();
await B.locator('.mission-marker').first().click();
await B.getByRole('dialog').getByText('TRAGA UM CAFÉ').waitFor();
const navHref = await B.getByRole('link', { name: /Navegar/ }).getAttribute('href');
if (!navHref.startsWith('https://www.google.com/maps/dir/')) throw new Error('link de navegação inválido');
await shot(B, '05-mapa');
step('Mapa mostra marcador, posição do usuário e card com navegação');

// Bruno aceita e conclui
await B.getByRole('link', { name: 'Ver missão' }).click();
await B.getByRole('button', { name: /Aceitar missão/ }).click();
await B.getByRole('button', { name: /Concluir missão/ }).click();
await B.getByLabel('Recado (opcional)').fill('Café gelado entregue ☕');
await B.getByRole('button', { name: /Marcar como concluída/ }).click();
await B.getByText(/Aguardando Ana confirmar/).waitFor();
step('Bruno concluiu a missão');

// Ana aprova
await A.getByText(/Aprovar/).first().waitFor({ timeout: 5000 });
await shot(A, '06-aprovar');
await A.getByRole('button', { name: /🏆 Aprovar/ }).click();
await A.getByRole('button', { name: 'CONTINUAR' }).click();
step('Ana aprovou');

// Bruno vê comemoração e recompensa
await B.getByText('Missão cumprida!').waitFor({ timeout: 5000 });
await shot(B, '07-missao-cumprida');
await B.getByRole('button', { name: 'CONTINUAR' }).click();
await B.getByRole('navigation').getByRole('link', { name: 'Prêmios' }).click();
const pts = await B.getByTestId('points-balance').textContent();
if (pts.trim() !== '40') throw new Error(`saldo esperado 40, veio ${pts}`);
step('Bruno recebeu 40 pontos');

// Perfil com conquista
await B.getByRole('navigation').getByRole('link', { name: 'Perfil' }).click();
await B.getByTestId('achievement-unlocked').first().waitFor({ timeout: 8000 });
await shot(B, '08-perfil');
step('Conquista "Primeira missão" desbloqueada');

// Missão com prazo curto gera lembrete para o responsável
await A.goto(`${BASE}#/missoes/nova`);
await A.getByLabel('Nome da missão *').fill('Busque a roupa na lavanderia');
await A.getByRole('button', { name: /Rua e compromissos/ }).click();
const soon = await A.evaluate(() => { const d = new Date(Date.now() + 50 * 60000); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; });
await A.locator('#deadline').fill(soon);
await A.getByRole('button', { name: /Enviar missão/ }).click();
await A.getByRole('button', { name: 'CONTINUAR' }).click();
await B.getByRole('navigation').getByRole('link', { name: 'Início' }).click();
await B.getByRole('link', { name: /Notificações/ }).click();
await B.getByText('⏰ MISSÃO PERTO DO PRAZO!').first().waitFor({ timeout: 8000 });
step('Lembrete de prazo enviado ao responsável');

// Todas as rotas sem erro
for (const p of ['/', '/mapa', '/missoes', '/missoes?f=done', '/recompensas', '/perfil', '/notificacoes', '/sobre']) {
  await A.goto(`${BASE}#${p}`);
  await A.waitForTimeout(250);
  const w = await A.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (w > 1) throw new Error(`overflow horizontal em ${p}: ${w}px`);
}
step('Todas as rotas abrem sem overflow horizontal');

await browser.close();
if (errors.length) {
  console.error('Erros no console:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('\nTODOS OS PASSOS OK');
