import { supabase } from '../config/supabase.js';
import { formatMoney, formatQty, PLACEHOLDER_IMG, Icons, openImageModal, openPrintableReport, sortByProductFamily } from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const InventarioModule = {
    id: 'inventario',
    label: 'Existencias',

    async render(container) {
        const [{ data: prods }, { data: trs }, { data: ocsTransit }] = await Promise.all([
            supabase.from('productos').select('*').order('codigo'),
            supabase
                .from('traslados_detalle')
                .select('producto_id, cantidad, traslados!inner(estado)')
                .eq('traslados.estado', 'CONFIRMADO'),
            supabase
                .from('compras_detalle')
                .select('producto_id, cantidad, compras!inner(estado, fecha_eta)')
                .eq('compras.estado', 'POR_LLEGAR')
        ]);

        const tiendaMap = new Map();
        (trs || []).forEach(r => {
            tiendaMap.set(r.producto_id, (tiendaMap.get(r.producto_id) || 0) + (Number(r.cantidad) || 0));
        });

        const transitMap = new Map();
        (ocsTransit || []).forEach(r => {
            transitMap.set(r.producto_id, (transitMap.get(r.producto_id) || 0) + (Number(r.cantidad) || 0));
        });

        const rows = sortByProductFamily(prods || []).map(p => {
            const gen = Number(p.stock_general) || 0;
            const tie = tiendaMap.get(p.id) || 0;
            const porLlegar = transitMap.get(p.id) || 0;
            const costo = Number(p.costo_promedio) || 0;
            return {
                ...p,
                stock_general: gen,
                stock_tienda: tie,
                por_llegar: porLlegar,
                total_fisico: gen + tie,
                val_general: gen * costo,
                val_tienda: tie * costo,
                val_total: (gen + tie) * costo
            };
        });

        let activeTab = 'GENERAL';

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm font-bold text-[#44160D] mr-2">Existencias por Almacén</span>
                    <button data-tab="GENERAL" class="inv-tab bg-[#44160D] text-white px-3 py-1 rounded text-xs font-semibold">
                        Almacén General
                    </button>
                    <button data-tab="TIENDA" class="inv-tab bg-gray-100 text-gray-700 hover:bg-gray-200 px-3 py-1 rounded text-xs font-semibold">
                        Almacén Tienda
                    </button>
                    <button data-tab="CONSOLIDADO" class="inv-tab bg-gray-100 text-gray-700 hover:bg-gray-200 px-3 py-1 rounded text-xs font-semibold">
                        Consolidado Total
                    </button>
                </div>

                <div class="flex items-center gap-2.5">
                    <button id="btn-report-inv" class="inline-flex items-center gap-1.5 bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1.5 rounded text-xs font-semibold">
                        ${Icons.report} Descargar Reporte
                    </button>
                    <div class="relative w-64">
                        <span class="absolute left-2.5 top-2">${Icons.search}</span>
                        <input id="inv-filter" type="text" placeholder="Filtrar código o producto..."
                            class="w-full pl-8 pr-3 py-1 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                    </div>
                </div>
            </div>

            <div class="bg-white border-b border-gray-200 px-5 py-2 flex flex-wrap items-center gap-6 text-xs" id="inv-kpis"></div>

            <div class="bg-white flex-1 overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead id="inv-thead"></thead>
                    <tbody id="inv-tbody" class="divide-y divide-gray-200"></tbody>
                </table>
            </div>
        `;

        const renderTable = () => {
            const q = document.getElementById('inv-filter').value.toLowerCase();
            const filtered = rows.filter(r => r.codigo.toLowerCase().includes(q) || r.descripcion.toLowerCase().includes(q));

            const sumUndGen = filtered.reduce((a, r) => a + r.stock_general, 0);
            const sumUndTie = filtered.reduce((a, r) => a + r.stock_tienda, 0);
            const sumTransit = filtered.reduce((a, r) => a + r.por_llegar, 0);
            const sumValGen = filtered.reduce((a, r) => a + r.val_general, 0);
            const sumValTie = filtered.reduce((a, r) => a + r.val_tienda, 0);

            document.getElementById('inv-kpis').innerHTML = `
                <div><span class="text-gray-500">Artículos:</span> <strong>${filtered.length}</strong></div>
                <div><span class="text-gray-500">Und. General:</span> <strong class="text-[#44160D]">${formatQty(sumUndGen)}</strong></div>
                <div><span class="text-gray-500">Por Llegar (ETA):</span> <strong class="text-sky-700">+${formatQty(sumTransit)}</strong></div>
                <div><span class="text-gray-500">Und. Tienda:</span> <strong class="text-emerald-700">${formatQty(sumUndTie)}</strong></div>
                <div><span class="text-gray-500">Valorizado General:</span> <strong>${formatMoney(sumValGen)}</strong></div>
                <div><span class="text-gray-500">Valorizado Tienda:</span> <strong>${formatMoney(sumValTie)}</strong></div>
            `;

            const thead = document.getElementById('inv-thead');
            const tbody = document.getElementById('inv-tbody');

            if (activeTab === 'CONSOLIDADO') {
                thead.innerHTML = `
                    <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                        <th class="py-2.5 px-4 w-12">Foto</th>
                        <th class="py-2.5 px-3">Código SKU</th>
                        <th class="py-2.5 px-3">Descripción</th>
                        <th class="py-2.5 px-3 text-right">Costo Unit.</th>
                        <th class="py-2.5 px-3 text-right">Por Llegar</th>
                        <th class="py-2.5 px-3 text-right">Almacén General</th>
                        <th class="py-2.5 px-3 text-right">Almacén Tienda</th>
                        <th class="py-2.5 px-3 text-right">Total Físico</th>
                        <th class="py-2.5 px-4 text-right">Valorizado Total</th>
                    </tr>
                `;
                tbody.innerHTML = filtered.map(r => `
                    <tr class="hover:bg-amber-50/40">
                        <td class="py-2 px-4">
                            <img src="${r.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200 cursor-pointer zoom-inv"
                                 data-url="${r.imagen_url || PLACEHOLDER_IMG}" data-title="[${r.codigo}] ${r.descripcion}">
                        </td>
                        <td class="py-2 px-3">
                            <button data-id="${r.id}" class="open-kardex font-mono font-bold text-[#44160D] hover:underline">${r.codigo}</button>
                        </td>
                        <td class="py-2 px-3">
                            <button data-id="${r.id}" class="open-kardex text-left font-medium text-gray-900 hover:underline">${r.descripcion}</button>
                        </td>
                        <td class="py-2 px-3 text-right text-gray-600">${formatMoney(r.costo_promedio)}</td>
                        <td class="py-2 px-3 text-right font-semibold text-sky-700">${r.por_llegar > 0 ? `+${formatQty(r.por_llegar)}` : '—'}</td>
                        <td class="py-2 px-3 text-right font-semibold text-[#44160D]">${formatQty(r.stock_general)}</td>
                        <td class="py-2 px-3 text-right font-semibold text-emerald-700">${formatQty(r.stock_tienda)}</td>
                        <td class="py-2 px-3 text-right font-extrabold text-gray-900">${formatQty(r.total_fisico)}</td>
                        <td class="py-2 px-4 text-right font-bold text-gray-900">${formatMoney(r.val_total)}</td>
                    </tr>
                `).join('');
            } else {
                const isGen = activeTab === 'GENERAL';
                thead.innerHTML = `
                    <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                        <th class="py-2.5 px-4 w-12">Foto</th>
                        <th class="py-2.5 px-3">Código SKU</th>
                        <th class="py-2.5 px-3">Descripción</th>
                        <th class="py-2.5 px-3 text-right">Costo Unit.</th>
                        ${isGen ? `<th class="py-2.5 px-3 text-right">Por Llegar</th>` : ''}
                        <th class="py-2.5 px-3 text-right">Existencia (${isGen ? 'General' : 'Tienda'})</th>
                        <th class="py-2.5 px-4 text-right">Valorizado</th>
                    </tr>
                `;
                tbody.innerHTML = filtered.map(r => {
                    const qty = isGen ? r.stock_general : r.stock_tienda;
                    const val = isGen ? r.val_general : r.val_tienda;
                    return `
                        <tr class="hover:bg-amber-50/40">
                            <td class="py-2 px-4">
                                <img src="${r.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200 cursor-pointer zoom-inv"
                                     data-url="${r.imagen_url || PLACEHOLDER_IMG}" data-title="[${r.codigo}] ${r.descripcion}">
                            </td>
                            <td class="py-2 px-3">
                                <button data-id="${r.id}" class="open-kardex font-mono font-bold text-[#44160D] hover:underline">${r.codigo}</button>
                            </td>
                            <td class="py-2 px-3">
                                <button data-id="${r.id}" class="open-kardex text-left font-medium text-gray-900 hover:underline">${r.descripcion}</button>
                            </td>
                            <td class="py-2 px-3 text-right text-gray-600">${formatMoney(r.costo_promedio)}</td>
                            ${isGen ? `<td class="py-2 px-3 text-right font-semibold text-sky-700">${r.por_llegar > 0 ? `+${formatQty(r.por_llegar)}` : '—'}</td>` : ''}
                            <td class="py-2 px-3 text-right font-extrabold ${qty > 0 ? 'text-gray-900' : 'text-[#B11917]'}">${formatQty(qty)}</td>
                            <td class="py-2 px-4 text-right font-bold text-gray-900">${formatMoney(val)}</td>
                        </tr>
                    `;
                }).join('');
            }

            document.querySelectorAll('.zoom-inv').forEach(img => {
                img.onclick = () => openImageModal(img.dataset.url, img.dataset.title);
            });
            document.querySelectorAll('.open-kardex').forEach(btn => {
                btn.onclick = () => navigateTo('productos', btn.dataset.id);
            });
        };

        renderTable();

        document.querySelectorAll('.inv-tab').forEach(tab => {
            tab.onclick = () => {
                activeTab = tab.dataset.tab;
                document.querySelectorAll('.inv-tab').forEach(t => {
                    t.className = 'inv-tab bg-gray-100 text-gray-700 hover:bg-gray-200 px-3 py-1 rounded text-xs font-semibold';
                });
                tab.className = 'inv-tab bg-[#44160D] text-white px-3 py-1 rounded text-xs font-semibold';
                renderTable();
            };
        });

        document.getElementById('inv-filter').oninput = renderTable;

        document.getElementById('btn-report-inv').onclick = () => {
            const q = document.getElementById('inv-filter').value.toLowerCase();
            const filtered = rows.filter(r => r.codigo.toLowerCase().includes(q) || r.descripcion.toLowerCase().includes(q));
            const todayCode = 'INV-' + new Date().toISOString().slice(0, 10).replace(/-/g, '');

            if (activeTab === 'CONSOLIDADO') {
                const totUnd = filtered.reduce((a, r) => a + r.total_fisico, 0);
                const totVal = filtered.reduce((a, r) => a + r.val_total, 0);
                openPrintableReport({
                    title: 'Reporte Consolidado de Existencias',
                    docCode: todayCode,
                    subtitle: 'Almacén General + Almacén Tienda',
                    metaPairs: [
                        { label: 'Ubicación', value: 'Consolidado (General + Tienda)' },
                        { label: 'Total Artículos', value: `${filtered.length} SKU` },
                        { label: 'Unidades Físicas Totales', value: formatQty(totUnd) },
                        { label: 'Valorizado Total', value: formatMoney(totVal) }
                    ],
                    tableHeaders: [
                        '<th style="width:36px;">Foto</th>',
                        '<th>Código SKU</th>',
                        '<th>Descripción</th>',
                        '<th class="text-right">Costo</th>',
                        '<th class="text-right">Por Llegar</th>',
                        '<th class="text-right">General</th>',
                        '<th class="text-right">Tienda</th>',
                        '<th class="text-right">Total</th>',
                        '<th class="text-right">Valorizado</th>'
                    ],
                    tableRows: filtered.map(r => `
                        <tr>
                            <td><img src="${r.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                            <td class="mono">${r.codigo}</td>
                            <td>${r.descripcion}</td>
                            <td class="text-right">${formatMoney(r.costo_promedio)}</td>
                            <td class="text-right">${r.por_llegar > 0 ? `+${formatQty(r.por_llegar)}` : '—'}</td>
                            <td class="text-right">${formatQty(r.stock_general)}</td>
                            <td class="text-right">${formatQty(r.stock_tienda)}</td>
                            <td class="text-right bold">${formatQty(r.total_fisico)}</td>
                            <td class="text-right bold">${formatMoney(r.val_total)}</td>
                        </tr>
                    `)
                });
            } else {
                const isGen = activeTab === 'GENERAL';
                const totUnd = filtered.reduce((a, r) => a + (isGen ? r.stock_general : r.stock_tienda), 0);
                const totVal = filtered.reduce((a, r) => a + (isGen ? r.val_general : r.val_tienda), 0);
                openPrintableReport({
                    title: `Reporte de Existencias — ${isGen ? 'Almacén General' : 'Almacén Tienda'}`,
                    docCode: todayCode,
                    subtitle: 'Inventario físico disponible y valorizado',
                    metaPairs: [
                        { label: 'Ubicación', value: isGen ? 'Almacén General' : 'Almacén Tienda' },
                        { label: 'Total Artículos', value: `${filtered.length} SKU` },
                        { label: 'Unidades Disponibles', value: formatQty(totUnd) },
                        { label: 'Valorizado Total', value: formatMoney(totVal) }
                    ],
                    tableHeaders: [
                        '<th style="width:36px;">Foto</th>',
                        '<th>Código SKU</th>',
                        '<th>Descripción</th>',
                        '<th class="text-right">Costo Unit.</th>',
                        '<th class="text-right">Existencia</th>',
                        '<th class="text-right">Valorizado</th>'
                    ],
                    tableRows: filtered.map(r => {
                        const qty = isGen ? r.stock_general : r.stock_tienda;
                        const val = isGen ? r.val_general : r.val_tienda;
                        return `
                            <tr>
                                <td><img src="${r.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                                <td class="mono">${r.codigo}</td>
                                <td>${r.descripcion}</td>
                                <td class="text-right">${formatMoney(r.costo_promedio)}</td>
                                <td class="text-right bold">${formatQty(qty)}</td>
                                <td class="text-right bold">${formatMoney(val)}</td>
                            </tr>
                        `;
                    })
                });
            }
        };
    }
};