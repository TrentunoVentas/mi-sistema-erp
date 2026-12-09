const routes = new Map();
let currentModule = null;

export function registerRoute(moduleObj) {
    routes.set(moduleObj.id, moduleObj);
}

export async function navigateTo(moduleId, param = null) {
    const mod = routes.get(moduleId);
    if (!mod) return;

    currentModule = moduleId;
    renderNav();

    const container = document.getElementById('app-container');
    if (!container) return;

    if (param && moduleId === 'productos' && typeof mod.renderDetail === 'function') {
        await mod.renderDetail(container, param);
    } else if (param && typeof mod.renderForm === 'function') {
        await mod.renderForm(container, param);
    } else {
        await mod.render(container);
    }
}

export function initRouter(defaultModule = 'compras') {
    renderNav();
    navigateTo(defaultModule);
}

function renderNav() {
    const nav = document.getElementById('main-nav');
    if (!nav) return;

    nav.innerHTML = Array.from(routes.values()).map(mod => {
        const active = mod.id === currentModule;
        return `
            <button data-route="${mod.id}"
                class="px-2.5 py-1.5 rounded text-xs font-semibold transition whitespace-nowrap ${
                    active
                        ? 'bg-[#2B0D07] text-[#D69C52] border border-[#D69C52]/40'
                        : 'text-gray-200 hover:bg-[#2B0D07]/60 hover:text-white'
                }">
                ${mod.label}
            </button>
        `;
    }).join('');

    nav.querySelectorAll('button[data-route]').forEach(btn => {
        btn.onclick = () => navigateTo(btn.dataset.route);
    });
}