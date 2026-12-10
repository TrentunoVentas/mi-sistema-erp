import { supabase } from '../config/supabase.js';
import {
    formatMoney, formatQty, PLACEHOLDER_IMG, Icons,
    openImageModal, openPrintableReport, downloadExcelTemplate, sortByProductFamily
} from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const InventarioModule = {
    id: 'existencias',
    label: 'Existencias',

    async render(container) {
        const [{ data: prods, error }, { data: comprasDet }, { data: trasladosDet }] = await Promise.all([
            supabase.from('productos').select('*'),
            supabase.from('compras_detalle').select('producto_id, cantidad, costo_unitario, compras!inner(id, estado)'),
            supabase.from('traslados_detalle').select('producto_id, cantidad, traslados!inner(id, estado)')
        ]);

        if (error) return alert(error.message);

        const statsMap = new Map();
        const ensure = (id) => {
            if (!statsMap.has(id)) {
                statsMap.set(id, { comprado: 0, salido: 0, enCamino: 0, costoTotal: 0 });
            }
            return statsMap.get(id);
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

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-3 md:px-5 py-2.5 flex flex-col gap-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs md:text-sm font-bold text-gray-800">Kardex Consolidado y Existencias Disponibles</span>

                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="btn-export-xlsx-stock" class="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 md:px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.download} <span class="hidden sm:inline">Exportar</span> Excel
                        </button>
                        <button id="btn-print-stock" class="inline-flex items-center gap-1.5 bg-[#44160D] hover:bg-[#2B0D07] text-white px-2.5 md:px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.report} <span class="hidden sm:inline">Imprimir</span> PDF
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div class="relative sm:col-span-6">
                        <span class="absolute left-2.5 top-2.5">${Icons.search}</span>
                        <input id="stock-filter" type="text" placeholder="Filtrar por código, producto o categoría..."
                            class="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                    </div>
                    <div class="sm:col-span-3">
                        <select id="stock-cat-filter" class="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white text-gray-700 focus:border-[#44160D] outline-none">
                            <option value="ALL">Todas las categorías</option>
                            ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <select id="stock-mode-filter" class="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white text-gray-700 focus:border-[#44160D] outline-none">
                            <option value="ALL">Todos los artículos</option>
                            <option value="IN_STOCK">Con disponible (> 0)</option>
                            <option value="INCOMING">Con mercancía en camino</option>
                            <option value="ZERO">Agotados (0 und)</option>
                        </select>
                    </div>
                </div>
            </div>

            <div class="bg-white flex-1 overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                            <th class="py-2.5 px-3 w-12">Foto</th>
                            <th class="py-2.5 px-3">Código</th>
                            <th class="py-2.5 px-3">Producto</th>
                            <th class="py-2.5 px-3 hidden lg:table-cell">Categoría</th>
                            <th class="py-2.5 px-3 text-right text-emerald-800">Entradas</th>
                            <th class="py-2.5 px-3 text-right text-[#44160D]">Salidas</th>
                            <th class="py-2.5 px-3 text-right">Disponible</th>
                            <th class="py-2.5 px-3 text-right text-sky-800">En camino</th>
                            <th class="py-2.5 px-3 text-right hidden md:table-cell">Costo Prom.</th>
                            <th class="py-2.5 px-3 text-right">Valorizado</th>
                        </tr>
                    </thead>
                    <tbody id="stock-tbody" class="divide-y divide-gray-200"></tbody>
                    <tfoot id="stock-tfoot" class="border-t-2 border-gray-400 bg-gray-100 font-bold text-gray-900"></tfoot>
                </table>
            </div>
        `;

        let currentFiltered = list;

        const draw = () => {
            const q = document.getElementById('stock-filter').value.trim().toLowerCase();
            const cat = document.getElementById('stock-cat-filter').value;
            const mode = document.getElementById('stock-mode-filter').value;

            currentFiltered = list.filter(p => {
                const matchQ = !q || p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q);
                const matchCat = cat === 'ALL' || p.categoria === cat;
                const matchMode =
                    mode === 'ALL' ||
                    (mode === 'IN_STOCK' && p.disponible > 0) ||
                    (mode === 'INCOMING' && p.en_camino > 0) ||
                    (mode === 'ZERO' && p.disponible <= 0);
                return matchQ && matchCat && matchMode;
            });

            let sumEnt = 0, sumSal = 0, sumDisp = 0, sumCamino = 0, sumVal = 0;

            document.getElementById('stock-tbody').innerHTML = currentFiltered.map(p => {
                const val = p.disponible * p.costo_promedio;

                sumEnt += p.comprado;
                sumSal += p.salido;
                sumDisp += p.disponible;
                sumCamino += p.en_camino;
                sumVal += val;

                return `
                    <tr class="hover:bg-amber-50/40">
                        <td class="py-2 px-3">
                            <img src="${p.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200 cursor-pointer zoom-img"
                                 data-url="${p.imagen_url || PLACEHOLDER_IMG}" data-title="[${p.codigo}] ${p.descripcion}">
                        </td>
                        <td class="py-2 px-3 font-mono font-bold text-[#44160D] whitespace-nowrap">${p.codigo}</td>
                        <td class="py-2 px-3 font-medium">
                            <button class="go-prod text-left hover:underline text-gray-900" data-id="${p.id}">${p.descripcion}</button>
                            <span class="lg:hidden block text-[10px] text-gray-500">${p.categoria}</span>
                        </td>
                        <td class="py-2 px-3 hidden lg:table-cell text-gray-600">${p.categoria}</td>
                        <td class="py-2 px-3 text-right text-emerald-700">${formatQty(p.comprado)}</td>
                        <td class="py-2 px-3 text-right font-semibold text-[#44160D]">${formatQty(p.salido)}</td>
                        <td class="py-2 px-3 text-right font-bold ${p.disponible < 0 ? 'text-[#B11917]' : 'text-gray-900'}">${formatQty(p.disponible)}</td>
                        <td class="py-2 px-3 text-right font-bold ${p.en_camino > 0 ? 'text-sky-700' : 'text-gray-400'}">
                            ${p.en_camino > 0 ? `+${formatQty(p.en_camino)}` : '0,00'}
                        </td>
                        <td class="py-2 px-3 text-right text-gray-600 hidden md:table-cell">${formatMoney(p.costo_promedio)}</td>
                        <td class="py-2 px-3 text-right font-bold text-gray-900 whitespace-nowrap">${formatMoney(val)}</td>
                    </tr>
                `;
            }).join('') || `<tr><td colspan="10" class="py-10 text-center text-gray-400">Sin productos en esta vista.</td></tr>`;

            document.getElementById('stock-tfoot').innerHTML = `
                <tr>
                    <td colspan="3" class="py-2.5 px-3 text-right">TOTALES:</td>
                    <td class="hidden lg:table-cell"></td>
                    <td class="py-2.5 px-3 text-right text-emerald-700">${formatQty(sumEnt)}</td>
                    <td class="py-2.5 px-3 text-right text-[#44160D]">${formatQty(sumSal)}</td>
                    <td class="py-2.5 px-3 text-right">${formatQty(sumDisp)}</td>
                    <td class="py-2.5 px-3 text-right text-sky-700">+${formatQty(sumCamino)}</td>
                    <td class="hidden md:table-cell"></td>
                    <td class="py-2.5 px-3 text-right text-[#44160D] whitespace-nowrap">${formatMoney(sumVal)}</td>
                </tr>
            `;

            document.querySelectorAll('.zoom-img').forEach(img => {
                img.onclick = () => openImageModal(img.dataset.url, img.dataset.title);
            });
            document.querySelectorAll('.go-prod').forEach(btn => {
                btn.onclick = () => navigateTo('productos', btn.dataset.id);
            });
        };

        draw();

        document.getElementById('stock-filter').oninput = draw;
        document.getElementById('stock-cat-filter').onchange = draw;
        document.getElementById('stock-mode-filter').onchange = draw;

        document.getElementById('btn-export-xlsx-stock').onclick = () => {
            const rows = currentFiltered.map(p => ({
                Codigo: p.codigo,
                Descripcion: p.descripcion,
                Categoria: p.categoria,
                Entradas_Compras: p.comprado,
                Salidas_Tienda: p.salido,
                Saldo_Disponible: p.disponible,
                En_Camino_ETA: p.en_camino,
                Costo_Promedio: Number(p.costo_promedio.toFixed(4)),
                Valor_Inventario: Number((p.disponible * p.costo_promedio).toFixed(2))
            }));
            downloadExcelTemplate(`Kardex_Existencias_${new Date().toISOString().slice(0, 10)}.xlsx`, 'Existencias', rows);
        };

        document.getElementById('btn-print-stock').onclick = () => {
            const today = new Date().toISOString().slice(0, 10);
            let sumEnt = 0, sumSal = 0, sumDisp = 0, sumCamino = 0, sumVal = 0;

            const rowsHtml = currentFiltered.map(p => {
                const val = p.disponible * p.costo_promedio;
                sumEnt += p.comprado; sumSal += p.salido; sumDisp += p.disponible; sumCamino += p.en_camino; sumVal += val;

                return `
                    <tr>
                        <td><img src="${p.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                        <td class="mono">${p.codigo}</td>
                        <td>${p.descripcion} <span style="color:#666; font-size:9px;">(${p.categoria})</span></td>
                        <td class="text-right">${formatQty(p.comprado)}</td>
                        <td class="text-right">${formatQty(p.salido)}</td>
                        <td class="text-right bold">${formatQty(p.disponible)}</td>
                        <td class="text-right" style="color:#0369A1;">${p.en_camino > 0 ? `+${formatQty(p.en_camino)}` : '0,00'}</td>
                        <td class="text-right">${formatMoney(p.costo_promedio)}</td>
                        <td class="text-right bold">${formatMoney(val)}</td>
                    </tr>
                `;
            }).join('');

            openPrintableReport({
                title: 'Kardex General y Existencias Disponibles',
                docCode: `KDX-${today}`,
                subtitle: 'Entradas por Compra - Salidas a Tienda = Saldo Disponible',
                metaPairs: [
                    { label: 'Fecha de Corte', value: today },
                    { label: 'Artículos Listados', value: `${currentFiltered.length} SKU` },
                    { label: 'Saldo Disponible', value: `${formatQty(sumDisp)} und` },
                    { label: 'Total En Camino', value: `${formatQty(sumCamino)} und` }
                ],
                tableHeaders: [
                    '<th style="width:36px;">Foto</th>',
                    '<th>SKU</th>',
                    '<th>Descripción</th>',
                    '<th class="text-right">Entradas</th>',
                    '<th class="text-right">Salidas</th>',
                    '<th class="text-right">Disponible</th>',
                    '<th class="text-right">En camino</th>',
                    '<th class="text-right">Costo</th>',
                    '<th class="text-right">Valorizado</th>'
                ],
                tableRows: [
                    rowsHtml,
                    `<tr style="background:#F5EFE6; font-weight:800;">
                        <td colspan="3" class="text-right">TOTALES:</td>
                        <td class="text-right">${formatQty(sumEnt)}</td>
                        <td class="text-right">${formatQty(sumSal)}</td>
                        <td class="text-right">${formatQty(sumDisp)}</td>
                        <td class="text-right" style="color:#0369A1;">+${formatQty(sumCamino)}</td>
                        <td></td>
                        <td class="text-right">${formatMoney(sumVal)}</td>
                    </tr>`
                ]
            });
        };
    }
};