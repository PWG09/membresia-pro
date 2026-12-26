// MembresíaPro: demo sin servidor. Las cuentas y los planes se guardan solo en este navegador.
const $ = (id) => document.getElementById(id);
const STORE = 'membresiapro_accounts';
const LIMITS = { prompts: 5, ideas: 3 }; // plan Free, por día

const PRICES = { monthly: { pro: 12, business: 29 }, yearly: { pro: 10, business: 23 } };
const PLANS = {
  free: { name: 'Free', desc: 'Acceso básico con límites diarios.' },
  pro: { name: 'Pro', desc: 'Generaciones ilimitadas + biblioteca premium.' },
  business: { name: 'Business', desc: 'Todo Pro + equipos y soporte prioritario.' },
};

const TOOLS = {
  prompts: ['Generador de Prompts', 'Crea prompts profesionales optimizados para cualquier modelo de IA.'],
  ideas: ['Ideas de Contenido', 'Genera ideas para tus redes y canales de contenido.'],
  calculator: ['Calculadora de Precios', 'Calcula el precio justo para tus proyectos freelance.'],
  library: ['Biblioteca de Recursos', 'Plantillas y recursos para tu negocio.'],
};

const LIBRARY = [
  ['Plantilla de Contrato Freelance', 'Contrato profesional listo para usar', true],
  ['Propuesta Comercial', 'Estructura de propuesta que cierra clientes', true],
  ['Email de Follow-up', 'Secuencia de 5 emails de seguimiento', false],
  ['Checklist de Lanzamiento', 'Lista completa para lanzar un producto digital', false],
  ['Script de Ventas', 'Guión para llamadas de discovery y cierre', false],
  ['Plantilla de Factura', 'Factura profesional editable', true],
  ['Calendario de Contenido 30 días', 'Plan de contenido listo para redes', false],
  ['Kit de Onboarding Cliente', 'Emails + formularios de bienvenida', false],
];

// {t} = tema
const HOOKS = [
  'Cómo mejorar en {t} en 7 días',
  'El error #1 que cometen los principiantes en {t}',
  'Lo que nadie te dice sobre {t}',
  'Mi sistema de {t} explicado paso a paso',
  'Lo que dejé de hacer en {t} (y qué hago ahora)',
  '3 herramientas gratuitas para {t}',
  'La verdad incómoda sobre {t}',
  'De 0 a avanzado en {t}: el proceso completo',
  'Lo que aprendí después de 100 días de {t}',
  'Si solo pudiera dar un consejo sobre {t}',
  'El framework que uso para {t}',
  'Antes vs. después: transformación en {t}',
  '5 mitos sobre {t} que debes dejar de creer',
  'La estrategia de {t} que mejor me ha funcionado',
  'Cómo cobrar más por tus servicios de {t}',
];

const PLATFORM_TIPS = {
  instagram: 'carrusel o Reels',
  tiktok: 'hook en 3 s + tendencia',
  youtube: 'título SEO + idea de miniatura',
  blog: 'artículo largo SEO',
  linkedin: 'post profesional + historia',
  newsletter: 'asunto + valor semanal',
};

const PROMPTS = {
  chatgpt: (t, tone, length) => `Actúa como un experto en ${t}.\n\nEscribe un contenido con tono ${tone}, de longitud ${length}.\n\nIncluye:\n- Introducción atractiva\n- Puntos clave claros\n- Llamado a la acción\n- Formato fácil de leer`,
  midjourney: (t) => `A highly detailed, professional image of ${t}, cinematic lighting, sharp focus --ar 16:9 --style raw\n\nVariations:\n1. ${t} in a minimalist style\n2. ${t} with dramatic atmosphere\n3. ${t} product photography style`,
  video: (t, tone) => `Crea un script de video corto (30-60 s) sobre: ${t}\n\nTono: ${tone}\nEstructura:\n1. Hook (primeros 3 segundos)\n2. Problema / contexto\n3. Solución / valor\n4. Llamado a la acción\n\nIncluye sugerencias de texto en pantalla y ritmo de edición.`,
  email: (t, tone, length) => `Escribe un email con tono ${tone} sobre: ${t}\n\nLongitud: ${length}\n\nIncluye:\n- Asunto atractivo (3 opciones)\n- Apertura personalizada\n- Cuerpo con valor claro\n- Un único llamado a la acción\n- PD opcional`,
  code: (t) => `Eres un ingeniero de software senior. Ayúdame con: ${t}\n\nProporciona:\n- Código limpio y comentado\n- Explicación de la lógica\n- Mejores prácticas\n- Posibles casos límite\n- Ejemplo de uso`,
};

// ===== Datos =====
const store = (() => {
  try {
    return { session: null, users: {}, ...JSON.parse(localStorage.getItem(STORE)) };
  } catch {
    return { session: null, users: {} };
  }
})();
let authMode = 'login';
let pendingPlan = null;
let activeTool = 'prompts';

const me = () => store.users[store.session] ?? null;
const isPaid = () => ['pro', 'business'].includes(me()?.plan);
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify(store)); } catch { /* modo privado: la sesión dura hasta cerrar la página */ }
};

/** Pone a cero los contadores cuando empieza un nuevo día o mes. */
function refreshCounters(user) {
  const now = new Date();
  const day = now.toDateString();
  const month = `${now.getFullYear()}-${now.getMonth()}`;
  if (user.daily?.key !== day) user.daily = { key: day, prompts: 0, ideas: 0 };
  if (user.usage?.key !== month) user.usage = { key: month, prompts: 0, ideas: 0, calc: 0 };
}

const usesLeft = (tool) => (isPaid() ? Infinity : LIMITS[tool] - me().daily[tool]);

// ===== Pantalla =====
function render() {
  const user = me();
  const show = (id, visible, display = 'inline-flex') => { $(id).style.display = visible ? display : 'none'; };
  show('btnLogin', !user);
  show('btnSignup', !user);
  show('userMenu', user, 'block');
  show('navDashboard', user, 'inline');
  renderLibrary();
  if (!user) return;

  refreshCounters(user);
  save();
  const plan = PLANS[user.plan];
  $('userNameDisplay').textContent = user.name.split(' ')[0];
  $('userAvatar').textContent = user.name.charAt(0).toUpperCase();
  $('planBadge').textContent = plan.name;
  $('accName').value = user.name;
  $('accEmail').value = user.email;
  $('accPlanName').textContent = plan.name;
  $('accPlanPrice').textContent = isPaid() ? `$${PRICES[user.billing ?? 'monthly'][user.plan]} / mes` : '$0 / siempre';
  $('accPlanDesc').textContent = plan.desc;
  show('btnCancelSub', isPaid());
  $('statPrompts').textContent = user.usage.prompts;
  $('statIdeas').textContent = user.usage.ideas;
  $('statCalc').textContent = user.usage.calc;

  for (const [id, label] of [['Free', 'Bajar a Free'], ['Pro', 'Activar Pro'], ['Business', 'Activar Business']]) {
    const current = user.plan === id.toLowerCase();
    $(`btnSelect${id}`).textContent = current ? 'Plan actual' : label;
    $(`btnSelect${id}`).disabled = current;
  }

  const limited = activeTool in LIMITS;
  show('usageBadge', limited, 'block');
  if (limited) {
    const left = usesLeft(activeTool);
    $('usageText').textContent = left === Infinity ? 'Ilimitado ✓' : `${Math.max(0, left)} / ${LIMITS[activeTool]} restantes hoy`;
  }
}

function renderLibrary() {
  $('libraryGrid').replaceChildren(...LIBRARY.map(([title, desc, free]) => {
    const card = document.createElement('div');
    const locked = !free && !isPaid();
    card.className = `library-card${locked ? ' locked' : ''}`;
    card.innerHTML = `<h4>${title}</h4><p>${desc}</p><span class="lock-badge">${locked ? '🔒 Solo Pro / Business' : 'Próximamente'}</span>`;
    return card;
  }));
}

function showView(view) {
  if (view !== 'landing' && !me()) return openAuthModal('login');
  for (const name of ['landing', 'dashboard', 'account', 'pricing']) $(`view-${name}`).style.display = name === view ? 'block' : 'none';
  $('navLinks').classList.remove('open');
  $('userDropdown').classList.remove('open');
  if (view === 'dashboard') setTool(activeTool);
  render();
  window.scrollTo(0, 0);
}

function setTool(tool) {
  activeTool = tool;
  document.querySelectorAll('.tool-panel').forEach((panel) => { panel.style.display = panel.id === `tool-${tool}` ? 'block' : 'none'; });
  document.querySelectorAll('.sidebar-item').forEach((item) => item.classList.toggle('active', item.dataset.tool === tool));
  [$('toolTitle').textContent, $('toolDesc').textContent] = TOOLS[tool];
  render();
}

function setBilling(cycle) {
  if (me()) me().billing = cycle;
  for (const suffix of ['', '2']) {
    $(`pricePro${suffix}`).textContent = `$${PRICES[cycle].pro}`;
    $(`priceBusiness${suffix}`).textContent = `$${PRICES[cycle].business}`;
    $(`toggleMonthly${suffix}`).classList.toggle('active', cycle === 'monthly');
    $(`toggleYearly${suffix}`).classList.toggle('active', cycle === 'yearly');
  }
  render();
}

const toggleMobileNav = () => $('navLinks').classList.toggle('open');
const toggleUserDropdown = () => $('userDropdown').classList.toggle('open');

let toastTimer;
function showToast(message, type = 'success') {
  $('toast').textContent = message;
  $('toast').className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3200);
}

// ===== Cuenta =====
function openAuthModal(mode) {
  authMode = mode;
  const register = mode === 'register';
  $('authTitle').textContent = register ? 'Crear cuenta' : 'Iniciar sesión';
  $('authSub').textContent = register ? 'Empieza gratis. Sin tarjeta de crédito.' : 'Accede a tu cuenta de MembresíaPro';
  $('nameGroup').style.display = register ? 'block' : 'none';
  $('authName').required = register;
  $('authSubmit').textContent = register ? 'Crear cuenta gratis' : 'Iniciar sesión';
  $('authSwitchText').textContent = register ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?';
  $('authSwitchLink').textContent = register ? 'Inicia sesión' : 'Regístrate';
  $('authModal').style.display = 'flex';
  $(register ? 'authName' : 'authEmail').focus();
}

function closeAuthModal() {
  $('authModal').style.display = 'none';
  $('authForm').reset();
  pendingPlan = null;
}

function toggleAuthMode(event) {
  event.preventDefault();
  openAuthModal(authMode === 'login' ? 'register' : 'login');
}

function handleAuth(event) {
  event.preventDefault();
  const email = $('authEmail').value.trim().toLowerCase();
  const name = $('authName').value.trim();
  const exists = email in store.users;
  if (authMode === 'login' && !exists) return showToast('No hay una cuenta con ese email en este navegador. Regístrate primero.', 'error');
  if (authMode === 'register' && exists) return showToast('Ese email ya tiene cuenta. Inicia sesión.', 'error');
  if (authMode === 'register' && !name) return showToast('Ingresa tu nombre', 'error');

  if (!exists) store.users[email] = { name, email, plan: 'free' };
  store.session = email;
  if (pendingPlan) me().plan = pendingPlan;
  closeAuthModal();
  showView('dashboard');
  showToast(exists ? 'Sesión iniciada correctamente' : '¡Cuenta creada! Bienvenido a MembresíaPro 🎉');
}

function logout() {
  store.session = null;
  save();
  showView('landing');
  showToast('Sesión cerrada');
}

function saveProfile() {
  const name = $('accName').value.trim();
  if (!name) return showToast('El nombre no puede estar vacío', 'error');
  me().name = name;
  render();
  showToast('Perfil actualizado');
}

// ===== Planes (simulados) =====
function selectPlan(plan) {
  if (me()) return changePlan(plan);
  openAuthModal('register');
  pendingPlan = plan;
}

function changePlan(plan) {
  me().plan = plan;
  showView('dashboard');
  showToast(`Plan ${PLANS[plan].name} activado (demo, sin cobro)`);
}

function cancelSubscription() {
  me().plan = 'free';
  render();
  showToast('Suscripción cancelada. Ahora estás en el plan Free.');
}

// ===== Herramientas =====
function canUse(tool) {
  if (!me()) { openAuthModal('login'); return false; }
  refreshCounters(me());
  if (usesLeft(tool) > 0) return true;
  showToast('Límite diario alcanzado. Mejora a Pro para uso ilimitado.', 'error');
  return false;
}

function countUse(tool) {
  me().usage[tool]++;
  if (tool in LIMITS) me().daily[tool]++;
  render();
}

function generatePrompt() {
  if (!canUse('prompts')) return;
  const topic = $('promptInput').value.trim();
  if (!topic) return showToast('Describe el tema del prompt', 'error');
  $('promptResultText').textContent = PROMPTS[$('promptType').value](topic, $('promptTone').value, $('promptLength').value);
  $('promptResult').style.display = 'block';
  countUse('prompts');
  showToast('Prompt generado ✓');
}

function generateIdeas() {
  if (!canUse('ideas')) return;
  const topic = $('ideasTopic').value.trim();
  if (!topic) return showToast('Ingresa un nicho o tema', 'error');
  const ideas = HOOKS.slice(0, Number($('ideasCount').value));
  const tip = PLATFORM_TIPS[$('ideasPlatform').value];
  // textContent: lo que escribe el usuario nunca se interpreta como HTML
  $('ideasResultText').replaceChildren(...ideas.map((hook, i) => {
    const row = document.createElement('div');
    row.className = 'idea-item';
    row.innerHTML = '<span class="idea-num"></span><span></span>';
    row.children[0].textContent = `${i + 1}.`;
    row.children[1].textContent = `${hook.replace('{t}', () => topic)} (${tip})`;
    return row;
  }));
  $('ideasResult').style.display = 'block';
  countUse('ideas');
  showToast(`${ideas.length} ideas generadas ✓`);
}

function calculatePrice() {
  if (!me()) return openAuthModal('login');
  const [hours, rate, experience, margin, extras] = ['calcHours', 'calcRate', 'calcExperience', 'calcMargin', 'calcExtras'].map((id) => Number($(id).value));
  if (!(hours > 0 && rate > 0)) return showToast('Ingresa horas y tarifa válidas', 'error');
  if (!(margin >= 0 && extras >= 0)) return showToast('El margen y los gastos no pueden ser negativos', 'error');

  const base = hours * rate;
  const withExperience = base * experience;
  const withMargin = withExperience * (1 + margin / 100);
  const total = withMargin + extras;
  const money = (n) => `$${Math.round(n).toLocaleString('es-MX')}`;
  $('calcBase').textContent = money(base);
  $('calcExp').textContent = money(withExperience);
  $('calcWithMargin').textContent = money(withMargin);
  $('calcFinal').textContent = money(total);
  $('calcTip').textContent = total < 500
    ? '💡 Tip: Para proyectos pequeños considera un mínimo de $500-800 para proteger tu tiempo.'
    : total > 5000
      ? '💡 Tip: Proyectos grandes justifican un anticipo del 40-50% y entregas por hitos.'
      : '💡 Tip: Presenta este precio con confianza. Incluye el valor y el resultado, no solo las horas.';
  $('calcResult').style.display = 'block';
  countUse('calc');
  showToast('Cálculo listo ✓');
}

async function copyResult(id) {
  try {
    await navigator.clipboard.writeText($(id).innerText);
    showToast('Copiado al portapapeles ✓');
  } catch {
    showToast('No se pudo copiar', 'error');
  }
}

// ===== Inicio =====
document.addEventListener('click', (event) => {
  if (!event.target.closest('#userMenu')) $('userDropdown').classList.remove('open');
  if (event.target.id === 'authModal') closeAuthModal();
  if (event.target.matches('a[href="#"]')) event.preventDefault();

  // Los enlaces del menú primero abren su pantalla y luego bajan a la sección.
  const link = event.target.closest('.nav-link');
  if (!link) return;
  event.preventDefault();
  showView(link.dataset.view);
  if (link.dataset.view === 'landing') $(link.hash.slice(1)).scrollIntoView({ behavior: 'smooth' });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAuthModal();
});
render();
