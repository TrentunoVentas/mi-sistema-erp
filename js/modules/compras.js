import { supabase } from '../config/supabase.js';
import {
    formatMoney, formatQty, PLACEHOLDER_IMG, Icons, statusBadge, pipelineBar,
    openImageModal, openPrintableReport, downloadExcelTemplate, parseSpreadsheetFile, normalizeDateStr, sortByProductFamily
} from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const ComprasModule = {
    id: 'compras',
    label: 'Compras',
    productosCache: [],

    async render(container) {
        await this.renderList(container);
    },

    async renderList(container) {
        const { data: ordenes, error } = await supabase
            .from('compras')
            .select('*')
            .order('correlativo', { ascending: false });

        if (error) return alert(error.message);
        const list = ordenes || [];
        let activeStatus = 'ALL';
        const countPorLlegar = list.filter(x => x.estado === 'POR_LLEGAR').length;

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-2.5 flex-wrap">
                    <button id="btn-nueva-oc" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                        Nuevo
                    </button>
                    <button id="btn-bulk-oc" class="inline-flex items-center gap-1.5 bg-[#D69C52] hover:bg-[#c58b42] text-[#44160D] px-3 py-1.5 rounded text-xs font-bold">
                        ${Icons.upload} Carga Masiva Compras
                    </button>
                    <span class="text-gray-300">|</span>
                    <div class="flex items-center gap-1 text-xs">
                        <button data-st="ALL" class="oc-tab bg-[#44160D] text-white px-2.5 py-1 rounded font-semibold">Todas (${list.length})</button>
                        <button data-st="POR_LLEGAR" class="oc-tab bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-1 rounded font-semibold">
                            Por Llegar (${countPorLlegar})
                        </button>
                        <button data-st="CONFIRMADO" class="oc-tab bg-gray-100 text-gray-700 px-2.5 py-1 rounded font-semibold">Confirmadas</button>
                        <button data-st="BORRADOR" class="oc-tab bg-gray-100 text-gray-700 px-2.5 py-1 rounded font-semibold">Borradores</button>
                    </div>
                </div>

                <div class="relative w-64">
                    <span class="absolute left-2.5 top-2">${Icons.search}</span>
                    <input id="oc-filter" type="text" placeholder="Buscar correlativo o nota..."
                        class="w-full pl-8 pr-3 py-1 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                </div>
            </div>

            <div class="bg-white flex-1 overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                            <th class="py-2.5 px-5">Correlativo</th>
                            <th class="py-2.5 px-4">Fecha Orden</th>
                            <th class="py-2.5 px-4">Fecha ETA (Llegada)</th>
                            <th class="py-2.5 px-4">Observaciones</th>
                            <th class="py-2.5 px-4 text-right">Total</th>
                            <th class="py-2.5 px-5 text-center">Estado</th>
                        </tr>
                    </thead>
                    <tbody id="oc-tbody" class="divide-y divide-gray-200"></tbody>
                </table>
            </div>

            <!-- Modal Carga Masiva de Compras -->
            <div id="modal-bulk-oc" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                <div class="bg-white border border-gray-300 rounded shadow-xl max-w-2xl w-full overflow-hidden">
                    <div class="bg-[#44160D] text-white px-4 py-2.5 flex justify-between items-center">
                        <span class="text-xs font-bold uppercase tracking-wider">Carga Masiva de Compras (Excel / CSV)</span>
                        <button id="close-bulk-oc" class="text-[#D69C52] hover:text-white font-bold">✕</button>
                    </div>
                    <div class="p-5 space-y-4 text-xs">
                        <div class="bg-[#FDFBF7] border border-[#E2D7CD] border-l-4 border-l-[#D69C52] p-3 rounded text-gray-700 space-y-1">
                            <p class="font-bold text-[#44160D]">Columnas requeridas en tu archivo Excel o CSV:</p>
                            <p class="font-mono text-[11px]">codigo | descripcion | cantidad | costo_unitario | fecha_eta | estado</p>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <button type="button" id="btn-dl-tpl-oc" class="inline-flex items-center gap-1.5 border border-[#44160D] text-[#44160D] hover:bg-amber-50 px-3 py-1.5 rounded font-bold">
                                ${Icons.download} Descargar Plantilla Excel (.xlsx)
                            </button>
                            <input type="file" id="inp-file-bulk-oc" accept=".xlsx,.xls,.csv" class="text-xs text-gray-700">
                        </div>

                        <div id="bulk-oc-preview" class="hidden border border-gray-200 rounded max-h-56 overflow-y-auto">
                            <table class="w-full text-left text-[11px]">
                                <thead class="bg-gray-100 font-bold text-gray-700 sticky top-0">
                                    <tr>
                                        <th class="p-2">Código</th>
                                        <th class="p-2">Descripción</th>
                                        <th class="p-2 text-right">Cant.</th>
                                        <th class="p-2 text-right">Costo</th>
                                        <th class="p-2">Fecha ETA</th>
                                        <th class="p-2">Estado</th>
                                    </tr>
                                </thead>
                                <tbody id="bulk-oc-preview-body" class="divide-y divide-gray-200"></tbody>
                            </table>
                        </div>

                        <div class="flex justify-end gap-2 pt-2 border-t border-gray-200">
                            <button type="button" id="cancel-bulk-oc" class="border border-gray-300 px-3 py-1.5 rounded text-gray-600">Cancelar</button>
                            <button type="button" id="confirm-bulk-oc" disabled class="bg-[#44160D] disabled:opacity-40 hover:bg-[#2B0D07] text-white font-semibold px-4 py-1.5 rounded">
                                Procesar e Importar Compras
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const applyFilters = () => {
            const q = document.getElementById('oc-filter').value.toLowerCase();
            const filtered = list.filter(x => {
                const matchSt = activeStatus === 'ALL' || x.estado === activeStatus;
                const matchQ = x.codigo_doc.toLowerCase().includes(q) || (x.nota || '').toLowerCase().includes(q) || (x.fecha_eta || '').includes(q);
                return matchSt && matchQ;
            });

            document.getElementById('oc-tbody').innerHTML = filtered.map(o => `
                <tr class="hover:bg-amber-50/40 cursor-pointer oc-row" data-id="${o.id}">
                    <td class="py-2.5 px-5 font-mono font-bold text-[#44160D]">${o.codigo_doc}</td>
                    <td class="py-2.5 px-4 text-gray-600">${o.fecha}</td>
                    <td class="py-2.5 px-4 font-semibold ${o.estado === 'POR_LLEGAR' ? 'text-sky-700' : 'text-gray-700'}">${o.fecha_eta || '—'}</td>
                    <td class="py-2.5 px-4 text-gray-500">${o.nota || '—'}</td>
                    <td class="py-2.5 px-4 text-right font-bold">${formatMoney(o.total)}</td>
                    <td class="py-2.5 px-5 text-center">${statusBadge(o.estado)}</td>
                </tr>
            `).join('') || `<tr><td colspan="6" class="py-10 text-center text-gray-400">Sin órdenes en esta vista.</td></tr>`;

            document.querySelectorAll('.oc-row').forEach(tr => {
                tr.onclick = () => this.renderForm(container, tr.dataset.id);
            });
        };

        applyFilters();

        document.querySelectorAll('.oc-tab').forEach(tab => {
            tab.onclick = () => {
                activeStatus = tab.dataset.st;
                document.querySelectorAll('.oc-tab').forEach(t => {
                    t.className = 'oc-tab bg-gray-100 text-gray-700 px-2.5 py-1 rounded font-semibold';
                });
                tab.className = 'oc-tab bg-[#44160D] text-white px-2.5 py-1 rounded font-semibold';
                applyFilters();
            };
        });

        document.getElementById('oc-filter').oninput = applyFilters;
        document.getElementById('btn-nueva-oc').onclick = () => this.renderForm(container, null);

        const modalBulk = document.getElementById('modal-bulk-oc');
        let parsedBulkRows = [];

        document.getElementById('btn-bulk-oc').onclick = () => modalBulk.classList.remove('hidden');
        document.getElementById('close-bulk-oc').onclick = () => modalBulk.classList.add('hidden');
        document.getElementById('cancel-bulk-oc').onclick = () => modalBulk.classList.add('hidden');

        document.getElementById('btn-dl-tpl-oc').onclick = () => {
            const today = new Date().toISOString().slice(0, 10);
            downloadExcelTemplate('Plantilla_Carga_Compras.xlsx', 'Compras', [
                { codigo: 'CO300-CF', descripcion: 'Corredera Montaje Oculto con freno de 30 cm', cantidad: 100, costo_unitario: 10.50, fecha_eta: today, estado: 'POR_LLEGAR' },
                { codigo: 'TOH200-01', descripcion: 'Tubo Acero Cromado Ovalado 1" x 3mts', cantidad: 50, costo_unitario: 4.50, fecha_eta: today, estado: 'CONFIRMADO' }
            ]);
        };

        document.getElementById('inp-file-bulk-oc').onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const today = new Date().toISOString().slice(0, 10);
                const rows = await parseSpreadsheetFile(file);
                parsedBulkRows = rows
                    .filter(r => r.codigo && Number(r.cantidad) > 0)
                    .map(r => {
                        const rawSt = String(r.estado || 'POR_LLEGAR').toUpperCase().replace(/\s+/g, '_');
                        const estado = rawSt === 'CONFIRMADO' ? 'CONFIRMADO' : 'POR_LLEGAR';
                        return {
                            codigo: String(r.codigo).toUpperCase(),
                            descripcion: String(r.descripcion || r.codigo).trim(),
                            cantidad: Number(r.cantidad) || 1,
                            costo_unitario: Number(r.costo_unitario || r.costo || 0),
                            fecha_eta: normalizeDateStr(r.fecha_eta || r.fecha_llegada || r.eta, today),
                            estado
                        };
                    });

                if (!parsedBulkRows.length) return alert('No se encontraron filas válidas.');

                document.getElementById('bulk-oc-preview').classList.remove('hidden');
                document.getElementById('bulk-oc-preview-body').innerHTML = parsedBulkRows.map(r => `
                    <tr>
                        <td class="p-2 font-mono font-bold text-[#44160D]">${r.codigo}</td>
                        <td class="p-2">${r.descripcion}</td>
                        <td class="p-2 text-right font-bold">${formatQty(r.cantidad)}</td>
                        <td class="p-2 text-right">${formatMoney(r.costo_unitario)}</td>
                        <td class="p-2 font-semibold">${r.fecha_eta}</td>
                        <td class="p-2">${statusBadge(r.estado)}</td>
                    </tr>
                `).join('');

                document.getElementById('confirm-bulk-oc').disabled = false;
            } catch (err) {
                alert('Error leyendo archivo: ' + err.message);
            }
        };

        document.getElementById('confirm-bulk-oc').onclick = async () => {
            const btn = document.getElementById('confirm-bulk-oc');
            btn.disabled = true;
            btn.textContent = 'Importando...';

            try {
                const { data: existingProds } = await supabase.from('productos').select('id, codigo');
                const prodMap = new Map((existingProds || []).map(p => [p.codigo.toUpperCase(), p.id]));

                const missingMap = new Map();
                parsedBulkRows.forEach(r => {
                    if (!prodMap.has(r.codigo) && !missingMap.has(r.codigo)) {
                        missingMap.set(r.codigo, { codigo: r.codigo, descripcion: r.descripcion });
                    }
                });

                if (missingMap.size > 0) {
                    const { data: insertedProds, error: insProdErr } = await supabase
                        .from('productos')
                        .insert(Array.from(missingMap.values()))
                        .select('id, codigo');
                    if (insProdErr) throw insProdErr;
                    insertedProds.forEach(p => prodMap.set(p.codigo.toUpperCase(), p.id));
                }

                const groups = new Map();
                parsedBulkRows.forEach(r => {
                    const key = `${r.fecha_eta}__${r.estado}`;
                    if (!groups.has(key)) groups.set(key, []);
                    groups.get(key).push(r);
                });

                const today = new Date().toISOString().slice(0, 10);

                for (const [, items] of groups.entries()) {
                    const first = items[0];
                    const total = items.reduce((acc, it) => acc + (it.cantidad * it.costo_unitario), 0);

                    const { data: oc, error: ocErr } = await supabase
                        .from('compras')
                        .insert([{
                            fecha: today,
                            fecha_eta: first.fecha_eta,
                            estado: first.estado,
                            nota: `Carga masiva (ETA: ${first.fecha_eta})`,
                            total
                        }])
                        .select()
                        .single();
                    if (ocErr) throw ocErr;

                    const detRows = items.map(it => ({
                        compra_id: oc.id,
                        producto_id: prodMap.get(it.codigo),
                        cantidad: it.cantidad,
                        costo_unitario: it.costo_unitario
                    }));
                    const { error: detErr } = await supabase.from('compras_detalle').insert(detRows);
                    if (detErr) throw detErr;
                }

                modalBulk.classList.add('hidden');
                this.renderList(container);
            } catch (err) {
                alert('Error en carga masiva: ' + err.message);
                btn.disabled = false;
                btn.textContent = 'Procesar e Importar Compras';
            }
        };
    },

    async renderForm(container, compraId, savedNotice = false) {
        const { data: prods } = await supabase.from('productos').select('*').order('codigo');
        this.productosCache = sortByProductFamily(prods || []);

        const today = new Date().toISOString().slice(0, 10);
        let orden = {
            codigo_doc: 'Nuevo',
            fecha: today,
            fecha_eta: today,
            estado: 'BORRADOR',
            nota: '',
            total: 0
        };
        let lineas = [];
        let trasladosVinculados = [];

        if (compraId) {
            const { data: oc } = await supabase.from('compras').select('*').eq('id', compraId).single();
            const { data: det } = await supabase
                .from('compras_detalle')
                .select('*, productos(codigo, descripcion, imagen_url, stock_general)')
                .eq('compra_id', compraId);
            const { data: trs } = await supabase
                .from('traslados')
                .select('id, codigo_doc, estado')
                .eq('compra_origen_id', compraId);

            orden = oc;
            trasladosVinculados = trs || [];
            lineas = sortByProductFamily((det || []).map(d => ({
                producto_id: d.producto_id,
                codigo: d.productos.codigo,
                descripcion: d.productos.descripcion,
                imagen_url: d.productos.imagen_url,
                stock_general: d.productos.stock_general,
                cantidad: d.cantidad,
                costo_unitario: parseFloat(d.costo_unitario)
            })));
        }

        const isEditable = orden.estado !== 'CANCELADO';

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2 flex items-center justify-between flex-wrap gap-3">
                <div class="flex items-center gap-2.5">
                    <button id="btn-new-from-form" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1 rounded text-xs font-semibold">Nuevo</button>
                    <div class="text-xs leading-tight">
                        <button id="btn-back-list" class="text-[#44160D] hover:underline font-semibold block">Órdenes de Compra</button>
                        <span class="text-gray-500 font-bold">${orden.codigo_doc}</span>
                    </div>
                    ${savedNotice ? `<span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">✓ Cambios guardados</span>` : ''}
                </div>

                <div class="flex items-center gap-2">
                    ${trasladosVinculados.length > 0 ? `
                        <button id="btn-open-linked-tr" class="flex items-center gap-2.5 border border-gray-300 hover:bg-gray-50 px-3 py-1 rounded bg-white">
                            <span class="text-[#44160D]">${Icons.truck}</span>
                            <div class="text-left leading-tight">
                                <span class="block text-[11px] font-bold text-gray-700">Traslado</span>
                                <span class="block text-xs font-extrabold text-[#44160D]">${trasladosVinculados.length}</span>
                            </div>
                        </button>
                    ` : ''}
                </div>
            </div>

            <div class="bg-white border-b border-gray-300 px-5 py-2 flex items-center justify-between flex-wrap gap-2">
                <div class="flex items-center gap-2 flex-wrap">
                    ${orden.estado === 'BORRADOR' ? `
                        <button id="btn-por-llegar" class="bg-sky-700 hover:bg-sky-800 text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                            Marcar Por Llegar (ETA)
                        </button>
                        <button id="btn-confirmar" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                            Recibir / Confirmar Compra
                        </button>
                        <button id="btn-guardar" class="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Guardar Cambios
                        </button>
                    ` : ''}
                    ${orden.estado === 'POR_LLEGAR' ? `
                        <button id="btn-confirmar" class="bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 rounded text-xs font-bold">
                            Confirmar Recepción en Almacén
                        </button>
                        <button id="btn-guardar" class="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Guardar Cambios
                        </button>
                        <button id="btn-cancelar" class="bg-gray-100 hover:bg-red-50 text-[#B11917] border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Cancelar
                        </button>
                    ` : ''}
                    ${orden.estado === 'CONFIRMADO' ? `
                        <button id="btn-guardar" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                            Guardar Cambios
                        </button>
                        <button id="btn-auto-traslado" class="bg-[#D69C52] hover:bg-[#c48b43] text-[#44160D] px-3.5 py-1.5 rounded text-xs font-bold">
                            Enviar todo a Tienda (Auto-Traslado)
                        </button>
                        <button id="btn-cancelar" class="bg-gray-100 hover:bg-red-50 text-[#B11917] border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Cancelar
                        </button>
                    ` : ''}
                    ${compraId ? `
                        <button id="btn-report-oc" class="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.report} Descargar Reporte
                        </button>
                    ` : ''}
                </div>

                ${pipelineBar(orden.estado, true)}
            </div>

            <div class="p-3 md:p-5 flex-1">
                <div class="w-full bg-white border border-gray-300 shadow-xs rounded-xs p-6">
                    <div class="flex items-center justify-between mb-6">
                        <h1 class="text-3xl font-bold text-gray-900 tracking-tight font-mono">${orden.codigo_doc}</h1>
                        ${orden.estado === 'POR_LLEGAR' ? `
                            <span class="px-3 py-1 rounded bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold">
                                Mercancía en Tránsito • ETA: ${orden.fecha_eta || 'Por definir'}
                            </span>
                        ` : ''}
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-2.5 mb-8 text-xs">
                        <div class="space-y-2.5">
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Correlativo</label>
                                <div class="col-span-2 font-mono font-bold text-[#44160D]">${orden.codigo_doc}</div>
                            </div>
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Almacén Destino</label>
                                <div class="col-span-2 font-semibold text-gray-800">Almacén General</div>
                            </div>
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Observaciones</label>
                                <div class="col-span-2">
                                    <input id="oc-nota" type="text" value="${orden.nota || ''}" ${!isEditable ? 'disabled' : ''} placeholder="Nota interna opcional..."
                                        class="sheet-input w-full text-gray-800">
                                </div>
                            </div>
                        </div>

                        <div class="space-y-2.5">
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-gray-700">Fecha de orden</label>
                                <div class="col-span-2">
                                    <input id="oc-fecha" type="date" value="${orden.fecha}" ${!isEditable ? 'disabled' : ''}
                                        class="sheet-input text-gray-800">
                                </div>
                            </div>
                            <div class="grid grid-cols-3 items-center">
                                <label class="font-bold text-sky-800">Fecha ETA (Llegada)</label>
                                <div class="col-span-2">
                                    <input id="oc-eta" type="date" value="${orden.fecha_eta || ''}" ${!isEditable ? 'disabled' : ''}
                                        class="sheet-input font-semibold text-sky-900">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border-b border-gray-300 flex gap-6 text-xs font-semibold">
                        <span class="border-t-2 border-x border-gray-300 border-t-[#44160D] bg-white px-4 py-2 -mb-px text-gray-900">
                            Líneas de la orden
                        </span>
                    </div>

                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr class="border-b border-gray-300 text-gray-700 font-bold">
                                    <th class="py-2.5 px-2 w-12">Foto</th>
                                    <th class="py-2.5 px-2">Producto</th>
                                    <th class="py-2.5 px-2 text-right w-28">Cantidad</th>
                                    <th class="py-2.5 px-2 text-center w-16">Stock</th>
                                    <th class="py-2.5 px-2 text-right w-32">Costo unitario</th>
                                    <th class="py-2.5 px-2 text-right w-32">Importe</th>
                                    ${isEditable ? `<th class="py-2.5 px-2 w-8"></th>` : ''}
                                </tr>
                            </thead>
                            <tbody id="oc-lines" class="divide-y divide-gray-200"></tbody>
                        </table>
                    </div>

                    ${isEditable ? `
                        <div class="py-2.5 px-2 border-b border-gray-200 flex items-center gap-5 text-xs">
                            <button type="button" id="btn-inline-add" class="text-[#44160D] hover:underline font-semibold">
                                Agregar un producto
                            </button>
                            <button type="button" id="btn-go-catalog" class="text-[#44160D] hover:underline font-semibold">
                                Catálogo
                            </button>
                        </div>
                    ` : ''}

                    <div class="mt-6 flex justify-end">
                        <div class="w-64 space-y-1.5 text-xs">
                            <div class="flex justify-between text-gray-600">
                                <span>Subtotal:</span>
                                <span id="oc-subtotal" class="font-semibold">$ 0,00</span>
                            </div>
                            <div class="flex justify-between text-sm font-bold text-gray-900 border-t border-gray-300 pt-1.5">
                                <span>Total:</span>
                                <span id="oc-total">$ 0,00</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const renderLines = () => {
            const tbody = document.getElementById('oc-lines');
            tbody.innerHTML = lineas.map((l, idx) => {
                const sub = l.cantidad * l.costo_unitario;
                return `
                    <tr class="hover:bg-gray-50">
                        <td class="py-2 px-2">
                            <img src="${l.imagen_url || PLACEHOLDER_IMG}" class="w-8 h-8 rounded object-cover border border-gray-200 cursor-pointer zoom-img"
                                 data-url="${l.imagen_url || PLACEHOLDER_IMG}" data-title="[${l.codigo}] ${l.descripcion}">
                        </td>
                        <td class="py-2 px-2">
                            ${isEditable ? `
                                <select data-idx="${idx}" class="sel-prod-line w-full bg-transparent outline-none text-[#44160D] font-semibold">
                                    <option value="">Seleccionar producto...</option>
                                    ${this.productosCache.map(p => `
                                        <option value="${p.id}" ${p.id === l.producto_id ? 'selected' : ''}>[${p.codigo}] ${p.descripcion}</option>
                                    `).join('')}
                                </select>
                            ` : `<span class="text-[#44160D] font-semibold">[${l.codigo}] ${l.descripcion}</span>`}
                        </td>
                        <td class="py-2 px-2 text-right">
                            ${isEditable ? `<input type="number" min="1" step="1" value="${l.cantidad}" data-idx="${idx}" class="inp-cant-line w-24 text-right sheet-input font-medium">` : formatQty(l.cantidad)}
                        </td>
                        <td class="py-2 px-2 text-center" title="Stock actual en Almacén General: ${l.stock_general}">
                            ${l.stock_general > 0 ? Icons.stockOk : Icons.stockLow}
                        </td>
                        <td class="py-2 px-2 text-right">
                            ${isEditable ? `<input type="number" min="0" step="0.01" value="${l.costo_unitario}" data-idx="${idx}" class="inp-cost-line w-28 text-right sheet-input font-medium">` : formatMoney(l.costo_unitario)}
                        </td>
                        <td class="py-2 px-2 text-right font-bold text-gray-900">${formatMoney(sub)}</td>
                        ${isEditable ? `
                            <td class="py-2 px-2 text-center">
                                <button data-idx="${idx}" class="del-line text-gray-400 hover:text-[#B11917]">${Icons.trash}</button>
                            </td>
                        ` : ''}
                    </tr>
                `;
            }).join('');

            const total = lineas.reduce((a, l) => a + (l.cantidad * l.costo_unitario), 0);
            document.getElementById('oc-subtotal').textContent = formatMoney(total);
            document.getElementById('oc-total').textContent = formatMoney(total);

            document.querySelectorAll('.zoom-img').forEach(img => {
                img.onclick = () => openImageModal(img.dataset.url, img.dataset.title);
            });

            if (isEditable) {
                document.querySelectorAll('.sel-prod-line').forEach(sel => {
                    sel.onchange = () => {
                        const p = this.productosCache.find(x => x.id === sel.value);
                        const idx = parseInt(sel.dataset.idx);
                        if (p) {
                            lineas[idx] = {
                                producto_id: p.id,
                                codigo: p.codigo,
                                descripcion: p.descripcion,
                                imagen_url: p.imagen_url,
                                stock_general: p.stock_general,
                                cantidad: lineas[idx].cantidad || 1,
                                costo_unitario: parseFloat(p.costo_promedio) || 0
                            };
                            renderLines();
                        }
                    };
                });

                document.querySelectorAll('.inp-cant-line').forEach(inp => {
                    inp.onchange = () => {
                        lineas[inp.dataset.idx].cantidad = parseFloat(inp.value) || 1;
                        renderLines();
                    };
                });

                document.querySelectorAll('.inp-cost-line').forEach(inp => {
                    inp.onchange = () => {
                        lineas[inp.dataset.idx].costo_unitario = parseFloat(inp.value) || 0;
                        renderLines();
                    };
                });

                document.querySelectorAll('.del-line').forEach(btn => {
                    btn.onclick = () => {
                        lineas.splice(parseInt(btn.dataset.idx), 1);
                        renderLines();
                    };
                });
            }
        };

        if (!compraId && lineas.length === 0 && this.productosCache.length > 0) {
            const first = this.productosCache[0];
            lineas.push({
                producto_id: first.id,
                codigo: first.codigo,
                descripcion: first.descripcion,
                imagen_url: first.imagen_url,
                stock_general: first.stock_general,
                cantidad: 1,
                costo_unitario: parseFloat(first.costo_promedio) || 0
            });
        }

        renderLines();

        document.getElementById('btn-back-list').onclick = () => this.renderList(container);
        document.getElementById('btn-new-from-form').onclick = () => this.renderForm(container, null);

        if (document.getElementById('btn-open-linked-tr')) {
            document.getElementById('btn-open-linked-tr').onclick = () => navigateTo('traslados', trasladosVinculados[0].id);
        }

        const btnReport = document.getElementById('btn-report-oc');
        if (btnReport) {
            btnReport.onclick = () => {
                const ordered = sortByProductFamily(lineas);
                const total = ordered.reduce((a, l) => a + (l.cantidad * l.costo_unitario), 0);
                openPrintableReport({
                    title: 'Comprobante de Orden de Compra',
                    docCode: orden.codigo_doc,
                    subtitle: `Estado: ${orden.estado === 'POR_LLEGAR' ? 'POR LLEGAR (EN TRÁNSITO)' : orden.estado}`,
                    metaPairs: [
                        { label: 'Correlativo', value: orden.codigo_doc },
                        { label: 'Fecha de Orden', value: orden.fecha },
                        { label: 'Fecha ETA (Llegada)', value: orden.fecha_eta || 'No especificada' },
                        { label: 'Almacén Recepción', value: 'Almacén General' },
                        { label: 'Observaciones', value: orden.nota || 'Sin observaciones' }
                    ],
                    tableHeaders: [
                        '<th style="width:36px;">Foto</th>',
                        '<th>Código SKU</th>',
                        '<th>Descripción del Producto</th>',
                        '<th class="text-right">Cantidad</th>',
                        '<th class="text-right">Costo Unit.</th>',
                        '<th class="text-right">Importe</th>'
                    ],
                    tableRows: ordered.map(l => `
                        <tr>
                            <td><img src="${l.imagen_url || PLACEHOLDER_IMG}" class="prod-img"></td>
                            <td class="mono">${l.codigo}</td>
                            <td>${l.descripcion}</td>
                            <td class="text-right bold">${formatQty(l.cantidad)}</td>
                            <td class="text-right">${formatMoney(l.costo_unitario)}</td>
                            <td class="text-right bold">${formatMoney(l.cantidad * l.costo_unitario)}</td>
                        </tr>
                    `),
                    footerHtml: `
                        <div style="width:230px; border:1px solid #E2D7CD; background:#FDFBF7; padding:7px 12px; border-radius:4px;">
                            <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:800; color:#44160D;">
                                <span>TOTAL COMPRA:</span>
                                <span>${formatMoney(total)}</span>
                            </div>
                        </div>
                    `
                });
            };
        }

        if (isEditable) {
            document.getElementById('btn-inline-add').onclick = () => {
                lineas.push({ producto_id: '', codigo: '', descripcion: '', imagen_url: null, stock_general: 0, cantidad: 1, costo_unitario: 0 });
                renderLines();
            };

            document.getElementById('btn-go-catalog').onclick = () => navigateTo('productos');

            const persist = async () => {
                const validLines = lineas.filter(l => l.producto_id && l.cantidad > 0);
                if (!validLines.length) throw new Error('Selecciona al menos un producto válido.');

                const payload = {
                    fecha: document.getElementById('oc-fecha').value,
                    fecha_eta: document.getElementById('oc-eta').value || null,
                    nota: document.getElementById('oc-nota').value.trim(),
                    total: validLines.reduce((a, l) => a + (l.cantidad * l.costo_unitario), 0)
                };

                let id = compraId;
                if (!id) {
                    const { data, error } = await supabase.from('compras').insert([payload]).select().single();
                    if (error) throw error;
                    id = data.id;
                } else {
                    const { error } = await supabase.from('compras').update(payload).eq('id', id);
                    if (error) throw error;
                    await supabase.from('compras_detalle').delete().eq('compra_id', id);
                }

                const rows = validLines.map(l => ({
                    compra_id: id,
                    producto_id: l.producto_id,
                    cantidad: l.cantidad,
                    costo_unitario: l.costo_unitario
                }));
                const { error: detErr } = await supabase.from('compras_detalle').insert(rows);
                if (detErr) throw detErr;
                return id;
            };

            document.getElementById('btn-guardar').onclick = async () => {
                try {
                    const id = await persist();
                    this.renderForm(container, id, true);
                } catch (e) { alert(e.message); }
            };

            if (document.getElementById('btn-por-llegar')) {
                document.getElementById('btn-por-llegar').onclick = async () => {
                    try {
                        if (!document.getElementById('oc-eta').value) {
                            throw new Error('Indica la Fecha ETA (Llegada) antes de marcar la orden Por Llegar.');
                        }
                        const id = await persist();
                        const { error } = await supabase.from('compras').update({ estado: 'POR_LLEGAR' }).eq('id', id);
                        if (error) throw error;
                        this.renderForm(container, id, true);
                    } catch (e) { alert(e.message); }
                };
            }

            if (document.getElementById('btn-confirmar')) {
                document.getElementById('btn-confirmar').onclick = async () => {
                    try {
                        const id = await persist();
                        const { error } = await supabase.from('compras').update({ estado: 'CONFIRMADO' }).eq('id', id);
                        if (error) throw error;
                        this.renderForm(container, id, true);
                    } catch (e) { alert(e.message); }
                };
            }

            if (document.getElementById('btn-cancelar')) {
                document.getElementById('btn-cancelar').onclick = async () => {
                    if (!confirm('¿Cancelar esta orden de compra y recalcular inventario?')) return;
                    const { error } = await supabase.from('compras').update({ estado: 'CANCELADO' }).eq('id', compraId);
                    if (error) return alert(error.message);
                    this.renderForm(container, compraId, true);
                };
            }
        }

        if (orden.estado === 'CONFIRMADO') {
            document.getElementById('btn-auto-traslado').onclick = async () => {
                try {
                    const { data: tr, error: trErr } = await supabase
                        .from('traslados')
                        .insert([{ compra_origen_id: compraId, nota: `Origen ${orden.codigo_doc}` }])
                        .select()
                        .single();
                    if (trErr) throw trErr;

                    const trLines = lineas.map(l => ({
                        traslado_id: tr.id,
                        producto_id: l.producto_id,
                        cantidad: l.cantidad
                    }));
                    const { error: detErr } = await supabase.from('traslados_detalle').insert(trLines);
                    if (detErr) throw detErr;

                    navigateTo('traslados', tr.id);
                } catch (e) { alert(e.message); }
            };
        }
    }
};