import { supabase } from '../config/supabase.js';
import {
    formatMoney, formatQty, PLACEHOLDER_IMG, Icons, statusBadge, pipelineBar,
    openImageModal, openPrintableReport, sortByProductFamily, attachProductAutocomplete
} from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const TrasladosModule = {
    id: 'traslados',
    label: 'Traslados',
    productosCache: [],

    async render(container) {
        await this.renderList(container);
    },

    async renderList(container) {
        const { data: ordenes, error } = await supabase
            .from('traslados')
            .select('*')
            .order('correlativo', { ascending: false });

        if (error) return alert(error.message);
        const list = ordenes || [];

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2.5 flex items-center justify-between gap-4">
                <div class="flex items-center gap-3">
                    <button id="btn-nuevo-tr" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                        Nuevo
                    </button>
                    <span class="text-sm font-semibold text-gray-700">Órdenes de Traslado (General ➔ Tienda)</span>
                </div>

                <div class="relative w-72">
                    <span class="absolute left-2.5 top-2">${Icons.search}</span>
                    <input id="tr-filter" type="text" placeholder="Buscar por correlativo o nota..."
                        class="w-full pl-8 pr-3 py-1 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                </div>
            </div>

            <div class="bg-white flex-1 overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                            <th class="py-2.5 px-5">Correlativo</th>
                            <th class="py-2.5 px-4">Fecha</th>
                            <th class="py-2.5 px-4">Ubicación Origen</th>
                            <th class="py-2.5 px-4">Ubicación Destino</th>
                            <th class="py-2.5 px-4">Observaciones</th>
                            <th class="py-2.5 px-5 text-center">Estado</th>
                        </tr>
                    </thead>
                    <tbody id="tr-tbody" class="divide-y divide-gray-200"></tbody>
                </table>
            </div>
        `;

        const draw = (rows) => {
            document.getElementById('tr-tbody').innerHTML = rows.map(t => `
                <tr class="hover:bg-amber-50/40 cursor-pointer tr-row" data-id="${t.id}">
                    <td class="py-2.5 px-5 font-mono font-bold text-[#44160D]">${t.codigo_doc}</td>
                    <td class="py-2.5 px-4 text-gray-600">${t.fecha}</td>
                    <td class="py-2.5 px-4">Almacén General</td>
                    <td class="py-2.5 px-4 font-medium text-[#44160D]">Almacén Tienda</td>
                    <td class="py-2.5 px-4 text-gray-600">${t.nota || '—'}</td>
                    <td class="py-2.5 px-5 text-center">${statusBadge(t.estado)}</td>
                </tr>
            `).join('') || `<tr><td colspan="6" class="py-10 text-center text-gray-400">Sin traslados registrados. Haz clic en "Nuevo".</td></tr>`;

            document.querySelectorAll('.tr-row').forEach(tr => {
                tr.onclick = () => this.renderForm(container, tr.dataset.id);
            });
        };

        draw(list);
        document.getElementById('btn-nuevo-tr').onclick = () => this.renderForm(container, null);
        document.getElementById('tr-filter').oninput = (e) => {
            const q = e.target.value.toLowerCase();
            draw(list.filter(x => x.codigo_doc.toLowerCase().includes(q) || (x.nota || '').toLowerCase().includes(q)));
        };
    },

    async renderForm(container, trasladoId, savedNotice = false) {
        const { data: prods } = await supabase.from('productos').select('*').order('codigo');
        this.productosCache = sortByProductFamily(prods || []);

        let orden = {
            codigo_doc: 'Nuevo',
            fecha: new Date().toISOString().slice(0, 10),
            estado: 'BORRADOR',
            nota: '',
            compra_origen_id: null
        };
        let lineas = [];

        if (trasladoId) {
            const { data: tr } = await supabase.from('traslados').select('*').eq('id', trasladoId).single();
            const { data: det } = await supabase
                .from('traslados_detalle')
                .select('*, productos(codigo, descripcion, imagen_url, stock_general, costo_promedio)')
                .eq('traslado_id', trasladoId);
            orden = tr;
            lineas = sortByProductFamily((det || []).map(d => ({
                producto_id: d.producto_id,
                codigo: d.productos.codigo,
                descripcion: d.productos.descripcion,
                imagen_url: d.productos.imagen_url,
                stock_general: d.productos.stock_general,
                costo_unitario: Number(d.productos.costo_promedio) || 0,
                cantidad: Number(d.cantidad) || 0
            })));
        }

        const isEditable = orden.estado !== 'CANCELADO';

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2 flex items-center justify-between flex-wrap gap-3">
                <div class="flex items-center gap-2.5">
                    <button id="btn-tr-new" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1 rounded text-xs font-semibold">Nuevo</button>
                    <div class="text-xs leading-tight">
                        <button id="btn-tr-back" class="text-[#44160D] hover:underline font-semibold block">Órdenes de Traslado</button>
                        <span class="text-gray-500 font-bold">${orden.codigo_doc}</span>
                    </div>
                    ${savedNotice ? `<span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">✓ Cambios guardados</span>` : ''}
                </div>

                <div class="flex items-center gap-2">
                    ${orden.compra_origen_id ? `
                        <button id="btn-go-oc-origen" class="border border-gray-300 hover:bg-gray-50 px-3 py-1 rounded text-xs font-bold text-[#44160D]">
                            Ver Orden de Compra Origen
                        </button>
                    ` : ''}
                </div>
            </div>

            <div class="bg-white border-b border-gray-300 px-5 py-2 flex items-center justify-between flex-wrap gap-2">
                <div class="flex items-center gap-2 flex-wrap">
                    ${orden.estado === 'BORRADOR' ? `
                        <button id="btn-tr-validar" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                            Validar Traslado
                        </button>
                        <button id="btn-tr-guardar" class="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Guardar Cambios
                        </button>
                    ` : ''}
                    ${orden.estado === 'CONFIRMADO' ? `
                        <button id="btn-tr-guardar" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                            Guardar Cambios
                        </button>
                        <button id="btn-tr-cancelar" class="bg-gray-100 hover:bg-red-50 text-[#B11917] border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Cancelar Traslado
                        </button>
                    ` : ''}
                    ${trasladoId ? `
                        <button id="btn-report-tr-qty" class="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.report} Reporte Cantidades
                        </button>
                        <button id="btn-report-tr-cost" class="inline-flex items-center gap-1.5 bg-[#FDFBF7] hover:bg-amber-50 text-[#44160D] border border-[#D69C52] px-3 py-1.5 rounded text-xs font-bold">
                            ${Icons.report} Reporte con Costo
                        </button>
                    ` : ''}
                </div>

                ${pipelineBar(orden.estado)}
            </div>

            <div class="p-3 md:p-5 flex-1">
                <div class="w-full bg-white border border-gray-300 shadow-xs rounded-xs p-6">
                    <h1 class="text-3xl font-bold text-gray-900 mb-6 tracking-tight font-mono">${orden.codigo_doc}</h1>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-2.5 mb-8 text-xs">
                        <div class="space-y-2.5">
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Ubicación origen</label>
                                <div class="col-span-2 text-gray-800">Almacén General</div>
                            </div>
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Ubicación destino</label>
                                <div class="col-span-2 font-semibold text-[#44160D]">Almacén Tienda</div>
                            </div>
                        </div>

                        <div class="space-y-2.5">
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Fecha</label>
                                <div class="col-span-2">
                                    <input id="tr-fecha" type="date" value="${orden.fecha}" ${!isEditable ? 'disabled' : ''} class="sheet-input">
                                </div>
                            </div>
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Observaciones</label>
                                <div class="col-span-2">
                                    <input id="tr-nota" type="text" value="${orden.nota || ''}" ${!isEditable ? 'disabled' : ''} placeholder="Nota de envío..." class="sheet-input w-full">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border-b border-gray-300 flex gap-6 text-xs font-semibold">
                        <span class="border-t-2 border-x border-gray-300 border-t-[#44160D] bg-white px-4 py-2 -mb-px text-gray-900">
                            Operaciones de traslado
                        </span>
                    </div>

                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr class="border-b border-gray-300 text-gray-700 font-bold">
                                    <th class="py-2.5 px-2 w-12">Foto</th>
                                    <th class="py-2.5 px-2">Producto</th>
                                    <th class="py-2.5 px-2 text-right w-28">Disp. General</th>
                                    <th class="py-2.5 px-2 text-center w-16">Estado</th>
                                    <th class="py-2.5 px-2 text-right w-28">Cantidad</th>
                                    <th class="py-2.5 px-2 text-right w-28">Costo Unit.</th>
                                    <th class="py-2.5 px-2 text-right w-32">Valorizado</th>
                                    ${isEditable ? `<th class="py-2.5 px-2 w-8"></th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="tr-lines" class="divide-y divide-gray-200"></tbody>
                        </table>
                    </div>

                    ${isEditable ? `
                        <div class="py-2.5 px-2 border-b border-gray-200 flex items-center gap-5 text-xs">
                            <button type="button" id="btn-tr-add-line" class="text-[#44160D] hover:underline font-semibold">
                                Agregar un producto
                            </button>
                        </div>
                    ` : ''}

                    <div class="mt-6 flex justify-end">
                        <div class="w-72 space-y-1.5 text-xs">
                            <div class="flex justify-between text-gray-600">
                                <span>Total Unidades:</span>
                                <span id="tr-total-unds" class="font-semibold">0,00 und</span>
                            </div>
                            <div class="flex justify-between text-sm font-bold text-gray-900 border-t border-gray-300 pt-1.5">
                                <span>Total Valorizado:</span>
                                <span id="tr-total-valor" class="text-[#44160D]">$ 0,00</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const renderLines = (focusIdx = null) => {
            document.getElementById('tr-lines').innerHTML = lineas.map((l, idx) => {
                const enough = l.stock_general >= l.cantidad || orden.estado === 'CONFIRMADO';
                const costo = Number(l.costo_unitario) || 0;
                const subtotal = (Number(l.cantidad) || 0) * costo;
                const displayText = l.producto_id ? `[${l.codigo}] ${l.descripcion}` : '';

                return `
                    <tr class="hover:bg-gray-50">
                        <td class="py-2 px-2">
                            <img src="${l.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200 cursor-pointer zoom-img"
                                 data-url="${l.imagen_url || PLACEHOLDER_IMG}" data-title="${displayText}">
                        </td>
                        <td class="py-2 px-2">
                            ${isEditable ? `
                                <div class="relative flex items-center">
                                    <input type="text" data-idx="${idx}" value="${displayText}" placeholder="Buscar un producto..."
                                        autocomplete="off"
                                        class="tr-ac-prod sheet-input w-full pr-6 text-[#44160D] font-semibold placeholder:font-normal placeholder:text-gray-400">
                                    <span class="pointer-events-none absolute right-1.5 text-[10px] text-gray-400">▼</span>
                                </div>
                            ` : `<span class="text-[#44160D] font-semibold">${displayText}</span>`}
                        </td>
                        <td class="py-2 px-2 text-right text-gray-600">${formatQty(l.stock_general)}</td>
                        <td class="py-2 px-2 text-center">${enough ? Icons.stockOk : Icons.stockLow}</td>
                        <td class="py-2 px-2 text-right font-bold">
                            ${isEditable ? `<input type="number" min="1" value="${l.cantidad}" data-idx="${idx}" class="tr-inp-cant w-24 text-right sheet-input font-bold">` : formatQty(l.cantidad)}
                        </td>
                        <td class="py-2 px-2 text-right text-gray-600">${formatMoney(costo)}</td>
                        <td class="py-2 px-2 text-right font-bold text-gray-900">${formatMoney(subtotal)}</td>
                        ${isEditable ? `
                            <td class="py-2 px-2 text-center">
                                <button data-idx="${idx}" class="tr-del-line text-gray-400 hover:text-[#B11917]">${Icons.trash}</button>
                            </td>
                        ` : ''}
                    </tr>
                `;
            }).join('');

            const totalUnds = lineas.reduce((a, l) => a + (Number(l.cantidad) || 0), 0);
            const totalValor = lineas.reduce((a, l) => a + ((Number(l.cantidad) || 0) * (Number(l.costo_unitario) || 0)), 0);
            document.getElementById('tr-total-unds').textContent = `${formatQty(totalUnds)} und`;
            document.getElementById('tr-total-valor').textContent = formatMoney(totalValor);

            document.querySelectorAll('.zoom-img').forEach(img => {
                img.onclick = () => openImageModal(img.dataset.url, img.dataset.title);
            });

            if (isEditable) {
                document.querySelectorAll('.tr-ac-prod').forEach(inp => {
                    const idx = parseInt(inp.dataset.idx);
                    attachProductAutocomplete(inp, this.productosCache, (p) => {
                        lineas[idx] = {
                            producto_id: p.id,
                            codigo: p.codigo,
                            descripcion: p.descripcion,
                            imagen_url: p.imagen_url,
                            stock_general: p.stock_general,
                            costo_unitario: Number(p.costo_promedio) || 0,
                            cantidad: lineas[idx].cantidad || 1
                        };
                        renderLines();
                    });
                    if (focusIdx === idx) inp.focus();
                });

                document.querySelectorAll('.tr-inp-cant').forEach(inp => {
                    inp.onchange = () => {
                        lineas[inp.dataset.idx].cantidad = parseFloat(inp.value) || 1;
                        renderLines();
                    };
                });

                document.querySelectorAll('.tr-del-line').forEach(btn => {
                    btn.onclick = () => {
                        lineas.splice(parseInt(btn.dataset.idx), 1);
                        renderLines();
                    };
                });
            }
        };

        renderLines();

        document.getElementById('btn-tr-back').onclick = () => this.renderList(container);
        document.getElementById('btn-tr-new').onclick = () => this.renderForm(container, null);

        if (document.getElementById('btn-go-oc-origen')) {
            document.getElementById('btn-go-oc-origen').onclick = () => navigateTo('compras', orden.compra_origen_id);
        }

        const generarReporteTraslado = (incluirCostos) => {
            const ordered = sortByProductFamily(lineas);
            const totalUnds = ordered.reduce((a, l) => a + (Number(l.cantidad) || 0), 0);
            const totalValor = ordered.reduce((a, l) => a + ((Number(l.cantidad) || 0) * (Number(l.costo_unitario) || 0)), 0);

            openPrintableReport({
                title: incluirCostos ? 'Guía de Traslado Interno (Valorizada)' : 'Guía de Traslado Interno (Cantidades)',
                docCode: orden.codigo_doc,
                subtitle: `Estado: ${orden.estado}`,
                metaPairs: [
                    { label: 'Correlativo', value: orden.codigo_doc },
                    { label: 'Fecha de Traslado', value: orden.fecha },
                    { label: 'Ubicación Origen', value: 'Almacén General' },
                    { label: 'Ubicación Destino', value: 'Almacén Tienda' },
                    { label: 'Observaciones', value: orden.nota || 'Reposición de inventario' },
                    { label: 'Total Unidades', value: `${formatQty(totalUnds)} und` }
                ],
                tableHeaders: incluirCostos
                    ? [
                        '<th style="width:36px;">Foto</th>',
                        '<th>Código SKU</th>',
                        '<th>Descripción del Producto</th>',
                        '<th class="text-right">Cantidad</th>',
                        '<th class="text-right">Costo Unit.</th>',
                        '<th class="text-right">Valorizado</th>'
                    ]
                    : [
                        '<th style="width:36px;">Foto</th>',
                        '<th>Código SKU</th>',
                        '<th>Descripción del Producto</th>',
                        '<th class="text-right">Cantidad Trasladada</th>'
                    ],
                tableRows: ordered.map(l => {
                    const costo = Number(l.costo_unitario) || 0;
                    const sub = (Number(l.cantidad) || 0) * costo;
                    return incluirCostos
                        ? `
                            <tr>
                                <td><img src="${l.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                                <td class="mono">${l.codigo}</td>
                                <td>${l.descripcion}</td>
                                <td class="text-right bold">${formatQty(l.cantidad)}</td>
                                <td class="text-right">${formatMoney(costo)}</td>
                                <td class="text-right bold">${formatMoney(sub)}</td>
                            </tr>
                        `
                        : `
                            <tr>
                                <td><img src="${l.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                                <td class="mono">${l.codigo}</td>
                                <td>${l.descripcion}</td>
                                <td class="text-right bold">${formatQty(l.cantidad)}</td>
                            </tr>
                        `;
                }),
                footerHtml: incluirCostos
                    ? `
                        <div style="width:250px; border:1px solid #E2D7CD; background:#FDFBF7; padding:7px 12px; border-radius:4px;">
                            <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:800; color:#44160D;">
                                <span>TOTAL VALORIZADO:</span>
                                <span>${formatMoney(totalValor)}</span>
                            </div>
                        </div>
                    `
                    : '',
                showSignatures: true
            });
        };

        const btnReportQty = document.getElementById('btn-report-tr-qty');
        if (btnReportQty) btnReportQty.onclick = () => generarReporteTraslado(false);

        const btnReportCost = document.getElementById('btn-report-tr-cost');
        if (btnReportCost) btnReportCost.onclick = () => generarReporteTraslado(true);

        if (isEditable) {
            document.getElementById('btn-tr-add-line').onclick = () => {
                lineas.push({ producto_id: '', codigo: '', descripcion: '', imagen_url: null, stock_general: 0, costo_unitario: 0, cantidad: 1 });
                renderLines(lineas.length - 1);
            };

            const persistTr = async () => {
                const validLines = lineas.filter(l => l.producto_id && l.cantidad > 0);
                if (!validLines.length) throw new Error('Agrega al menos un producto.');

                const payload = {
                    fecha: document.getElementById('tr-fecha').value,
                    nota: document.getElementById('tr-nota').value.trim()
                };

                let id = trasladoId;
                if (!id) {
                    const { data, error } = await supabase.from('traslados').insert([payload]).select().single();
                    if (error) throw error;
                    id = data.id;
                } else {
                    const { error } = await supabase.from('traslados').update(payload).eq('id', id);
                    if (error) throw error;
                    await supabase.from('traslados_detalle').delete().eq('traslado_id', id);
                }

                const rows = validLines.map(l => ({
                    traslado_id: id,
                    producto_id: l.producto_id,
                    cantidad: l.cantidad
                }));
                const { error: detErr } = await supabase.from('traslados_detalle').insert(rows);
                if (detErr) throw detErr;
                return id;
            };

            document.getElementById('btn-tr-guardar').onclick = async () => {
                try {
                    const id = await persistTr();
                    this.renderForm(container, id, true);
                } catch (e) { alert(e.message); }
            };

            if (document.getElementById('btn-tr-validar')) {
                document.getElementById('btn-tr-validar').onclick = async () => {
                    try {
                        const id = await persistTr();
                        const { error } = await supabase.from('traslados').update({ estado: 'CONFIRMADO' }).eq('id', id);
                        if (error) throw error;
                        this.renderForm(container, id, true);
                    } catch (e) { alert(e.message); }
                };
            }
        }

        if (orden.estado === 'CONFIRMADO') {
            document.getElementById('btn-tr-cancelar').onclick = async () => {
                if (!confirm('¿Cancelar traslado y regresar las unidades al Almacén General?')) return;
                const { error } = await supabase.from('traslados').update({ estado: 'CANCELADO' }).eq('id', trasladoId);
                if (error) return alert(error.message);
                this.renderForm(container, trasladoId, true);
            };
        }
    }
};