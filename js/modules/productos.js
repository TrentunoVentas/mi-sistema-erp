import { supabase } from '../config/supabase.js';
import {
    formatMoney, formatQty, PLACEHOLDER_IMG, Icons, openImageModal,
    downloadExcelTemplate, parseSpreadsheetFile, sortByProductFamily
} from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const ProductosModule = {
    id: 'productos',
    label: 'Catálogo',
    viewMode: 'kanban',

    async getStockStatsMap() {
        const [{ data: comprasDet }, { data: trasladosDet }] = await Promise.all([
            supabase.from('compras_detalle').select('producto_id, cantidad, costo_unitario, compras!inner(id, estado)'),
            supabase.from('traslados_detalle').select('producto_id, cantidad, traslados!inner(id, estado)')
        ]);

        const map = new Map();
        const ensure = (id) => {
            if (!map.has(id)) {
                map.set(id, { comprado: 0, salido: 0, enCamino: 0, costoTotal: 0 });
            }
            return map.get(id);
        };

        (comprasDet || []).forEach(r => {
            const st = r.compras?.estado;
            const qty = Number(r.cantidad) || 0;
            const cost = Number(r.costo_unitario) || 0;
            if (st === 'CONFIRMADO') {
                const s = ensure(r.producto_id);
                s.comprado += qty;
                s.costoTotal += qty * cost;
            } else if (st === 'POR_LLEGAR') {
                const s = ensure(r.producto_id);
                s.enCamino += qty;
            }
        });

        (trasladosDet || []).forEach(r => {
            if (r.traslados?.estado === 'CONFIRMADO') {
                const s = ensure(r.producto_id);
                s.salido += Number(r.cantidad) || 0;
            }
        });

        return map;
    },

    async render(container) {
        const [{ data: prods, error }, statsMap] = await Promise.all([
            supabase.from('productos').select('*'),
            this.getStockStatsMap()
        ]);

        if (error) return alert(error.message);

        const list = sortByProductFamily((prods || []).map(p => {
            const s = statsMap.get(p.id);
            const comprado = s ? s.comprado : 0;
            const salido = s ? s.salido : 0;
            const disponible = comprado - salido;
            const enCamino = s ? s.enCamino : 0;
            const costoProm = (s && s.comprado > 0) ? (s.costoTotal / s.comprado) : (Number(p.costo_promedio) || 0);

            return {
                ...p,
                categoria: (p.categoria && p.categoria.trim()) ? p.categoria.trim() : 'General',
                comprado,
                salido,
                disponible,
                en_camino: enCamino,
                costo_promedio: costoProm
            };
        }));

        const categories = Array.from(new Set(list.map(p => p.categoria))).sort((a, b) => a.localeCompare(b));
        const totalEnCamino = list.reduce((a, p) => a + p.en_camino, 0);

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-3 md:px-5 py-2.5 flex flex-col gap-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="btn-nuevo-prod" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1.5 rounded text-xs font-semibold">
                            Nuevo
                        </button>
                        <button id="btn-bulk-prod" class="inline-flex items-center gap-1.5 bg-[#D69C52] hover:bg-[#c58b42] text-[#44160D] px-3 py-1.5 rounded text-xs font-bold">
                            ${Icons.upload} <span class="hidden sm:inline">Carga Masiva</span><span class="sm:hidden">Importar</span>
                        </button>
                        <span id="prod-count" class="text-xs text-gray-500 font-semibold">${list.length} artículos</span>
                        ${totalEnCamino > 0 ? `
                            <span class="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold">
                                En camino: ${formatQty(totalEnCamino)} und
                            </span>
                        ` : ''}
                    </div>

                    <div class="inline-flex rounded border border-gray-300 overflow-hidden text-xs">
                        <button id="btn-view-kanban" class="px-2.5 py-1 flex items-center gap-1 font-semibold ${this.viewMode === 'kanban' ? 'bg-[#44160D] text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}" title="Vista Tarjetas (Kanban)">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                            <span>Tarjetas</span>
                        </button>
                        <button id="btn-view-list" class="px-2.5 py-1 flex items-center gap-1 font-semibold border-l border-gray-300 ${this.viewMode === 'list' ? 'bg-[#44160D] text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}" title="Vista Lista">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                            <span>Lista</span>
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div class="relative sm:col-span-6">
                        <span class="absolute left-2.5 top-2.5">${Icons.search}</span>
                        <input id="prod-filter" type="text" placeholder="Buscar por código o descripción..."
                            class="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                    </div>

                    <div class="sm:col-span-3">
                        <select id="prod-cat-filter" class="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white text-gray-700 focus:border-[#44160D] outline-none">
                            <option value="ALL">Todas las categorías (${categories.length})</option>
                            ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
                        </select>
                    </div>

                    <div class="sm:col-span-3">
                        <select id="prod-stock-filter" class="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white text-gray-700 focus:border-[#44160D] outline-none">
                            <option value="ALL">Todos los estados</option>
                            <option value="IN_STOCK">Con stock disponible</option>
                            <option value="INCOMING">Con mercancía en camino</option>
                            <option value="OUT_OF_STOCK">Sin stock (0 und)</option>
                        </select>
                    </div>
                </div>
            </div>

            <div id="prod-content" class="p-3 md:p-4 flex-1"></div>

            <!-- Modal Carga Masiva de Productos -->
            <div id="modal-bulk-prod" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
                <div class="bg-white border border-gray-300 rounded shadow-xl max-w-2xl w-full overflow-hidden">
                    <div class="bg-[#44160D] text-white px-4 py-2.5 flex justify-between items-center">
                        <span class="text-xs font-bold uppercase tracking-wider">Carga Masiva de Productos (Excel / CSV)</span>
                        <button id="close-bulk-prod" class="text-[#D69C52] hover:text-white font-bold">✕</button>
                    </div>
                    <div class="p-4 md:p-5 space-y-4 text-xs">
                        <div class="bg-[#FDFBF7] border border-[#E2D7CD] border-l-4 border-l-[#D69C52] p-3 rounded text-gray-700 space-y-1">
                            <p class="font-bold text-[#44160D]">Columnas soportadas en tu archivo Excel o CSV:</p>
                            <p class="font-mono text-[11px]">codigo | descripcion | categoria | costo_promedio | imagen_url</p>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <button type="button" id="btn-dl-tpl-prod" class="inline-flex items-center gap-1.5 border border-[#44160D] text-[#44160D] hover:bg-amber-50 px-3 py-1.5 rounded font-bold">
                                ${Icons.download} Descargar Plantilla (.xlsx)
                            </button>
                            <input type="file" id="inp-file-bulk-prod" accept=".xlsx,.xls,.csv" class="text-xs text-gray-700 max-w-full">
                        </div>

                        <div id="bulk-prod-preview" class="hidden border border-gray-200 rounded max-h-56 overflow-auto">
                            <table class="w-full text-left text-[11px]">
                                <thead class="bg-gray-100 font-bold text-gray-700 sticky top-0">
                                    <tr>
                                        <th class="p-2">Código</th>
                                        <th class="p-2">Descripción</th>
                                        <th class="p-2">Categoría</th>
                                        <th class="p-2 text-right">Costo</th>
                                    </tr>
                                </thead>
                                <tbody id="bulk-prod-preview-body" class="divide-y divide-gray-200"></tbody>
                            </table>
                        </div>

                        <div class="flex justify-end gap-2 pt-2 border-t border-gray-200">
                            <button type="button" id="cancel-bulk-prod" class="border border-gray-300 px-3 py-1.5 rounded text-gray-600">Cancelar</button>
                            <button type="button" id="confirm-bulk-prod" disabled class="bg-[#44160D] disabled:opacity-40 hover:bg-[#2B0D07] text-white font-semibold px-4 py-1.5 rounded">
                                Importar Productos
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const renderFiltered = () => {
            const q = document.getElementById('prod-filter').value.trim().toLowerCase();
            const cat = document.getElementById('prod-cat-filter').value;
            const st = document.getElementById('prod-stock-filter').value;

            const filtered = list.filter(p => {
                const matchText = !q || p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q);
                const matchCat = cat === 'ALL' || p.categoria === cat;
                const matchSt =
                    st === 'ALL' ||
                    (st === 'IN_STOCK' && p.disponible > 0) ||
                    (st === 'INCOMING' && p.en_camino > 0) ||
                    (st === 'OUT_OF_STOCK' && p.disponible <= 0);
                return matchText && matchCat && matchSt;
            });

            document.getElementById('prod-count').textContent = `${filtered.length} artículo${filtered.length === 1 ? '' : 's'}`;
            const contentEl = document.getElementById('prod-content');

            if (!filtered.length) {
                contentEl.innerHTML = `<div class="bg-white border border-gray-300 rounded p-8 text-center text-xs text-gray-400">No hay productos que coincidan con el filtro seleccionado.</div>`;
                return;
            }

            if (this.viewMode === 'kanban') {
                contentEl.innerHTML = `
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 md:gap-3">
                        ${filtered.map(p => `
                            <div class="bg-white border border-gray-300 hover:border-[#44160D] rounded-xs p-3 flex justify-between gap-2.5 cursor-pointer shadow-2xs transition prod-card" data-id="${p.id}">
                                <div class="min-w-0 flex-1 flex flex-col justify-between">
                                    <div>
                                        <div class="flex items-center gap-1.5 mb-1 flex-wrap">
                                            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-[#44160D] border border-amber-200/80 truncate max-w-[140px]">
                                                ${p.categoria}
                                            </span>
                                            ${p.en_camino > 0 ? `
                                                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                                                    +${formatQty(p.en_camino)} camino
                                                </span>
                                            ` : ''}
                                        </div>
                                        <h3 class="text-xs font-bold text-gray-900 line-clamp-2 leading-snug" title="${p.descripcion}">
                                            ${p.descripcion}
                                        </h3>
                                        <p class="text-[11px] font-mono text-gray-500 mt-0.5">[${p.codigo}]</p>
                                    </div>
                                    <div class="mt-2.5 space-y-0.5 text-[11px]">
                                        <p class="text-gray-600">
                                            Disponible: <strong class="${p.disponible > 0 ? 'text-gray-900' : 'text-[#B11917]'}">${formatQty(p.disponible)} Und</strong>
                                        </p>
                                        ${p.en_camino > 0 ? `
                                            <p class="text-sky-700 font-semibold">
                                                En camino: <strong>${formatQty(p.en_camino)} Und</strong>
                                            </p>
                                        ` : ''}
                                        <p class="text-[#8B2318]">
                                            Costo: <strong>${formatMoney(p.costo_promedio)}</strong>
                                        </p>
                                    </div>
                                </div>
                                <img src="${p.imagen_url || PLACEHOLDER_IMG}" alt="${p.codigo}"
                                     class="w-16 h-16 rounded object-cover border border-gray-200 shrink-0 self-center bg-gray-50">
                            </div>
                        `).join('')}
                    </div>
                `;
            } else {
                contentEl.innerHTML = `
                    <div class="bg-white border border-gray-300 rounded-xs overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr class="border-b border-gray-300 bg-gray-50 text-gray-600 font-bold">
                                    <th class="py-2 px-3 w-12">Foto</th>
                                    <th class="py-2 px-3">Código</th>
                                    <th class="py-2 px-3">Descripción</th>
                                    <th class="py-2 px-3 hidden md:table-cell">Categoría</th>
                                    <th class="py-2 px-3 text-right hidden sm:table-cell text-emerald-800">Entradas</th>
                                    <th class="py-2 px-3 text-right hidden sm:table-cell text-[#44160D]">Salidas</th>
                                    <th class="py-2 px-3 text-right">Disponible</th>
                                    <th class="py-2 px-3 text-right text-sky-800">En camino</th>
                                    <th class="py-2 px-3 text-right">Costo</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-200">
                                ${filtered.map(p => `
                                    <tr class="hover:bg-amber-50/40 cursor-pointer prod-card" data-id="${p.id}">
                                        <td class="py-2 px-3">
                                            <img src="${p.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200">
                                        </td>
                                        <td class="py-2 px-3 font-mono font-bold text-[#44160D] whitespace-nowrap">${p.codigo}</td>
                                        <td class="py-2 px-3 font-medium text-gray-900">
                                            <div>${p.descripcion}</div>
                                            <span class="md:hidden inline-block mt-0.5 text-[10px] px-1.5 py-0.2 bg-amber-50 text-[#44160D] border border-amber-200 rounded">${p.categoria}</span>
                                        </td>
                                        <td class="py-2 px-3 hidden md:table-cell">
                                            <span class="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-[#44160D] border border-amber-200">${p.categoria}</span>
                                        </td>
                                        <td class="py-2 px-3 text-right hidden sm:table-cell text-emerald-700">${formatQty(p.comprado)}</td>
                                        <td class="py-2 px-3 text-right hidden sm:table-cell text-[#44160D]">${formatQty(p.salido)}</td>
                                        <td class="py-2 px-3 text-right font-bold ${p.disponible > 0 ? 'text-gray-900' : 'text-[#B11917]'}">${formatQty(p.disponible)}</td>
                                        <td class="py-2 px-3 text-right font-bold ${p.en_camino > 0 ? 'text-sky-700' : 'text-gray-400'}">
                                            ${p.en_camino > 0 ? `+${formatQty(p.en_camino)}` : '0,00'}
                                        </td>
                                        <td class="py-2 px-3 text-right font-semibold text-[#8B2318] whitespace-nowrap">${formatMoney(p.costo_promedio)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            }

            document.querySelectorAll('.prod-card').forEach(el => {
                el.onclick = () => this.renderDetail(container, el.dataset.id);
            });
        };

        renderFiltered();

        document.getElementById('btn-view-kanban').onclick = () => {
            this.viewMode = 'kanban';
            this.render(container);
        };
        document.getElementById('btn-view-list').onclick = () => {
            this.viewMode = 'list';
            this.render(container);
        };

        document.getElementById('prod-filter').oninput = renderFiltered;
        document.getElementById('prod-cat-filter').onchange = renderFiltered;
        document.getElementById('prod-stock-filter').onchange = renderFiltered;
        document.getElementById('btn-nuevo-prod').onclick = () => this.renderDetail(container, null);

        // Modal Carga Masiva
        const modalBulk = document.getElementById('modal-bulk-prod');
        let parsedProds = [];

        document.getElementById('btn-bulk-prod').onclick = () => modalBulk.classList.remove('hidden');
        document.getElementById('close-bulk-prod').onclick = () => modalBulk.classList.add('hidden');
        document.getElementById('cancel-bulk-prod').onclick = () => modalBulk.classList.add('hidden');

        document.getElementById('btn-dl-tpl-prod').onclick = () => {
            downloadExcelTemplate('Plantilla_Catalogo_Productos.xlsx', 'Productos', [
                { codigo: 'BI-R-CF', descripcion: 'Bisagra Recta con Freno 35 mm', categoria: 'Bisagras', costo_promedio: 1.35, imagen_url: '' },
                { codigo: 'CO450-CF', descripcion: 'Corredera Montaje Oculto con Freno 45 cm', categoria: 'Correderas', costo_promedio: 11.80, imagen_url: '' }
            ]);
        };

        document.getElementById('inp-file-bulk-prod').onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const rows = await parseSpreadsheetFile(file);
                parsedProds = rows
                    .filter(r => r.codigo && r.descripcion)
                    .map(r => ({
                        codigo: String(r.codigo).trim().toUpperCase(),
                        descripcion: String(r.descripcion).trim(),
                        categoria: String(r.categoria || 'General').trim() || 'General',
                        costo_promedio: Number(r.costo_promedio || r.costo || 0),
                        imagen_url: r.imagen_url ? String(r.imagen_url).trim() : null
                    }));

                if (!parsedProds.length) return alert('El archivo no contiene filas con código y descripción.');

                document.getElementById('bulk-prod-preview').classList.remove('hidden');
                document.getElementById('bulk-prod-preview-body').innerHTML = parsedProds.map(p => `
                    <tr>
                        <td class="p-2 font-mono font-bold text-[#44160D]">${p.codigo}</td>
                        <td class="p-2">${p.descripcion}</td>
                        <td class="p-2">${p.categoria}</td>
                        <td class="p-2 text-right">${formatMoney(p.costo_promedio)}</td>
                    </tr>
                `).join('');

                document.getElementById('confirm-bulk-prod').disabled = false;
            } catch (err) {
                alert('Error al leer archivo: ' + err.message);
            }
        };

        document.getElementById('confirm-bulk-prod').onclick = async () => {
            const btn = document.getElementById('confirm-bulk-prod');
            btn.disabled = true;
            btn.textContent = 'Importando...';

            try {
                const { error: upErr } = await supabase
                    .from('productos')
                    .upsert(parsedProds, { onConflict: 'codigo' });
                if (upErr) throw upErr;

                modalBulk.classList.add('hidden');
                this.render(container);
            } catch (err) {
                alert('Error importando productos: ' + err.message);
                btn.disabled = false;
                btn.textContent = 'Importar Productos';
            }
        };
    },

    async renderDetail(container, productId, savedNotice = false) {
        let p = {
            codigo: '',
            descripcion: '',
            categoria: 'General',
            costo_promedio: 0,
            comprado: 0,
            salido: 0,
            disponible: 0,
            imagen_url: ''
        };
        let kardex = [];
        let enCamino = 0;

        const { data: allCats } = await supabase.from('productos').select('categoria');
        const existingCategories = Array.from(new Set(
            (allCats || []).map(x => (x.categoria && x.categoria.trim()) ? x.categoria.trim() : 'General')
        )).sort();

        if (productId) {
            const [{ data: prod }, { data: cDet }, { data: tDet }] = await Promise.all([
                supabase.from('productos').select('*').eq('id', productId).single(),
                supabase.from('compras_detalle').select('cantidad, costo_unitario, compras!inner(id, codigo_doc, fecha, fecha_eta, estado)').eq('producto_id', productId),
                supabase.from('traslados_detalle').select('cantidad, traslados!inner(id, codigo_doc, fecha, estado)').eq('producto_id', productId)
            ]);

            let comprado = 0;
            let salido = 0;
            let costoTotal = 0;

            (cDet || []).forEach(c => {
                const qty = Number(c.cantidad) || 0;
                const cost = Number(c.costo_unitario) || 0;
                if (c.compras.estado === 'CONFIRMADO') {
                    comprado += qty;
                    costoTotal += qty * cost;
                    kardex.push({
                        fecha: c.compras.fecha,
                        doc: c.compras.codigo_doc,
                        docId: c.compras.id,
                        mod: 'compras',
                        concepto: 'Entrada por Compra',
                        entrada: qty,
                        salida: 0,
                        enCamino: false
                    });
                } else if (c.compras.estado === 'POR_LLEGAR') {
                    enCamino += qty;
                    kardex.push({
                        fecha: c.compras.fecha,
                        doc: c.compras.codigo_doc,
                        docId: c.compras.id,
                        mod: 'compras',
                        concepto: `Por Llegar (ETA: ${c.compras.fecha_eta || 'Pend.'})`,
                        entrada: qty,
                        salida: 0,
                        enCamino: true
                    });
                }
            });

            (tDet || []).forEach(t => {
                if (t.traslados.estado === 'CONFIRMADO') {
                    const qty = Number(t.cantidad) || 0;
                    salido += qty;
                    kardex.push({
                        fecha: t.traslados.fecha,
                        doc: t.traslados.codigo_doc,
                        docId: t.traslados.id,
                        mod: 'traslados',
                        concepto: 'Salida a Tienda',
                        entrada: 0,
                        salida: qty,
                        enCamino: false
                    });
                }
            });

            // Orden cronológico ascendente para calcular saldo acumulado línea por línea
            kardex.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.doc.localeCompare(b.doc));
            let runningSaldo = 0;
            kardex = kardex.map(k => {
                if (!k.enCamino) {
                    runningSaldo += k.entrada - k.salida;
                }
                return { ...k, saldo: runningSaldo };
            });

            p = {
                ...prod,
                categoria: (prod.categoria && prod.categoria.trim()) ? prod.categoria.trim() : 'General',
                comprado,
                salido,
                disponible: comprado - salido,
                costo_promedio: comprado > 0 ? (costoTotal / comprado) : (Number(prod.costo_promedio) || 0)
            };
        }

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-3 md:px-5 py-2 flex items-center justify-between flex-wrap gap-2">
                <div class="flex items-center gap-2">
                    <button id="btn-p-new" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1.5 rounded text-xs font-semibold">Nuevo</button>
                    <button id="btn-p-save" class="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">Guardar</button>
                    <div class="text-xs leading-tight ml-1">
                        <button id="btn-p-back" class="text-[#44160D] hover:underline font-semibold block">Productos</button>
                        <span class="text-gray-500 font-bold truncate max-w-[140px] sm:max-w-xs block">${p.codigo || 'Nuevo artículo'}</span>
                    </div>
                    ${savedNotice ? `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">✓ Guardado</span>` : ''}
                </div>

                ${productId ? `
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <div class="flex items-center gap-1.5 border border-gray-300 px-2.5 py-1 rounded bg-white">
                            <span class="text-[#44160D]">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                            </span>
                            <div class="leading-tight">
                                <span class="block text-[10px] text-gray-500">Disponible</span>
                                <span class="block text-xs font-extrabold ${p.disponible > 0 ? 'text-gray-900' : 'text-[#B11917]'}">${formatQty(p.disponible)}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 border border-sky-200 px-2.5 py-1 rounded bg-sky-50/70">
                            <span class="text-sky-700">${Icons.truck}</span>
                            <div class="leading-tight">
                                <span class="block text-[10px] text-sky-700 font-semibold">En camino</span>
                                <span class="block text-xs font-extrabold text-sky-900">${formatQty(enCamino)}</span>
                            </div>
                        </div>
                    </div>
                ` : ''}
            </div>

            <div class="p-3 md:p-5 flex-1">
                <div class="w-full bg-white border border-gray-300 shadow-xs rounded-xs p-4 md:p-6">
                    <div class="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
                        <div class="flex-1 w-full">
                            <label class="block text-[11px] font-bold text-gray-500 uppercase mb-1">Nombre del producto</label>
                            <input id="p-desc" type="text" value="${p.descripcion}" placeholder="Ej. Bisagra Recta con Freno 35 mm"
                                class="sheet-input w-full text-lg md:text-2xl font-bold text-gray-900">
                        </div>

                        <div class="flex flex-col items-center self-center sm:self-start">
                            <img id="p-preview-img" src="${p.imagen_url || PLACEHOLDER_IMG}"
                                 class="w-24 h-24 rounded object-cover border border-gray-300 cursor-pointer shadow-2xs bg-gray-50">
                            <label class="mt-1.5 text-[11px] text-[#44160D] hover:underline font-semibold cursor-pointer">
                                Cambiar foto
                                <input id="p-file-img" type="file" accept="image/*" class="hidden">
                            </label>
                        </div>
                    </div>

                    <div class="border-b border-gray-300 flex gap-6 text-xs font-semibold mb-5">
                        <span class="border-t-2 border-x border-gray-300 border-t-[#44160D] bg-white px-4 py-2 -mb-px text-gray-900">
                            Información general y Kardex
                        </span>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-3 text-xs mb-8">
                        <div class="space-y-3">
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">Referencia / SKU</label>
                                <div class="col-span-2">
                                    <input id="p-cod" type="text" value="${p.codigo}" placeholder="Ej. BI-R-CF"
                                        class="sheet-input w-full font-mono uppercase font-bold text-[#44160D]">
                                </div>
                            </div>
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">Categoría</label>
                                <div class="col-span-2">
                                    <input id="p-cat" list="cat-suggestions" type="text" value="${p.categoria}" placeholder="Ej. Bisagras, Correderas..."
                                        class="sheet-input w-full font-semibold text-gray-800">
                                    <datalist id="cat-suggestions">
                                        ${existingCategories.map(c => `<option value="${c}">`).join('')}
                                    </datalist>
                                </div>
                            </div>
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">URL de imagen</label>
                                <div class="col-span-2">
                                    <input id="p-url" type="text" value="${p.imagen_url || ''}" placeholder="https://..."
                                        class="sheet-input w-full text-gray-600">
                                </div>
                            </div>
                        </div>

                        <div class="space-y-3">
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">Costo Promedio</label>
                                <div class="col-span-2 font-bold text-[#8B2318]">
                                    ${formatMoney(p.costo_promedio)}
                                </div>
                            </div>
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">Total Entradas</label>
                                <div class="col-span-2 font-semibold text-emerald-700">+${formatQty(p.comprado)} Unidades</div>
                            </div>
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-700">Total Salidas (Tienda)</label>
                                <div class="col-span-2 font-semibold text-[#44160D]">-${formatQty(p.salido)} Unidades</div>
                            </div>
                            <div class="grid grid-cols-3 items-center gap-2">
                                <label class="font-bold text-gray-900">Saldo Disponible</label>
                                <div class="col-span-2 font-extrabold text-gray-900">${formatQty(p.disponible)} Unidades</div>
                            </div>
                        </div>
                    </div>

                    ${productId ? `
                        <h4 class="text-xs font-bold uppercase text-gray-600 mb-2">Kardex de Movimientos</h4>
                        <div class="overflow-x-auto border border-gray-200 rounded-xs">
                            <table class="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr class="border-b border-gray-300 bg-gray-50 text-gray-600 font-bold">
                                        <th class="py-2 px-3">Fecha</th>
                                        <th class="py-2 px-3">Documento</th>
                                        <th class="py-2 px-3">Concepto</th>
                                        <th class="py-2 px-3 text-right text-emerald-800">Entrada (+)</th>
                                        <th class="py-2 px-3 text-right text-[#44160D]">Salida (-)</th>
                                        <th class="py-2 px-3 text-right">Saldo</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-200">
                                    ${kardex.map(k => `
                                        <tr class="hover:bg-gray-50 ${k.enCamino ? 'bg-sky-50/40' : ''}">
                                            <td class="py-2 px-3 text-gray-600 whitespace-nowrap">${k.fecha}</td>
                                            <td class="py-2 px-3">
                                                <button class="mov-link font-mono font-bold text-[#44160D] hover:underline" data-mod="${k.mod}" data-id="${k.docId}">
                                                    ${k.doc}
                                                </button>
                                            </td>
                                            <td class="py-2 px-3 ${k.enCamino ? 'text-sky-700 font-semibold' : ''}">${k.concepto}</td>
                                            <td class="py-2 px-3 text-right font-bold text-emerald-700">
                                                ${k.entrada > 0 ? `+${formatQty(k.entrada)}` : '—'}
                                            </td>
                                            <td class="py-2 px-3 text-right font-bold text-[#B11917]">
                                                ${k.salida > 0 ? `-${formatQty(k.salida)}` : '—'}
                                            </td>
                                            <td class="py-2 px-3 text-right font-extrabold text-gray-900">
                                                ${k.enCamino ? '<span class="text-sky-700 font-normal">En tránsito</span>' : formatQty(k.saldo)}
                                            </td>
                                        </tr>
                                    `).join('') || `<tr><td colspan="6" class="py-6 text-center text-gray-400">Sin movimientos registrados aún.</td></tr>`}
                                </tbody>
                            </table>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        document.getElementById('btn-p-back').onclick = () => this.render(container);
        document.getElementById('btn-p-new').onclick = () => this.renderDetail(container, null);
        document.getElementById('p-preview-img').onclick = () => openImageModal(document.getElementById('p-preview-img').src, p.descripcion || 'Producto');

        document.querySelectorAll('.mov-link').forEach(btn => {
            btn.onclick = () => navigateTo(btn.dataset.mod, btn.dataset.id);
        });

        document.getElementById('p-url').oninput = (e) => {
            document.getElementById('p-preview-img').src = e.target.value.trim() || PLACEHOLDER_IMG;
        };

        document.getElementById('p-file-img').onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                document.getElementById('p-preview-img').src = reader.result;
                document.getElementById('p-url').value = reader.result;
            };
            reader.readAsDataURL(file);
        };

        document.getElementById('btn-p-save').onclick = async () => {
            const payload = {
                codigo: document.getElementById('p-cod').value.trim().toUpperCase(),
                descripcion: document.getElementById('p-desc').value.trim(),
                categoria: document.getElementById('p-cat').value.trim() || 'General',
                imagen_url: document.getElementById('p-url').value.trim() || null
            };
            if (!payload.codigo || !payload.descripcion) return alert('Código y descripción son obligatorios.');

            if (productId) {
                const { error } = await supabase.from('productos').update(payload).eq('id', productId);
                if (error) return alert(error.message);
                this.renderDetail(container, productId, true);
            } else {
                const { data, error } = await supabase.from('productos').insert([payload]).select().single();
                if (error) return alert(error.message);
                this.renderDetail(container, data.id, true);
            }
        };
    }
};