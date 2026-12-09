import { supabase } from '../config/supabase.js';
import {
    formatMoney, formatQty, PLACEHOLDER_IMG, Icons, openImageModal,
    openPrintableReport, downloadExcelTemplate, parseSpreadsheetFile, normalizeDateStr, sortByProductFamily
} from '../core/utils.js';
import { navigateTo } from '../core/router.js';

export const ProductosModule = {
    id: 'productos',
    label: 'Catálogo',

    async render(container) {
        await this.renderKanban(container);
    },

    async renderKanban(container) {
        const { data, error } = await supabase.from('productos').select('*').order('codigo');
        if (error) return alert(error.message);
        const list = sortByProductFamily(data || []);

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-2.5 flex-wrap">
                    <button id="btn-nuevo-prod" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-3.5 py-1.5 rounded text-xs font-semibold">
                        Nuevo
                    </button>
                    <button id="btn-bulk-prod" class="inline-flex items-center gap-1.5 bg-[#D69C52] hover:bg-[#c58b42] text-[#44160D] px-3 py-1.5 rounded text-xs font-bold">
                        ${Icons.upload} Carga Masiva Productos
                    </button>
                    <span class="text-sm font-semibold text-gray-700 ml-1">Productos</span>
                    <span id="cat-count" class="text-xs text-gray-400 font-medium">${list.length} artículos</span>
                </div>

                <div class="relative w-72">
                    <span class="absolute left-2.5 top-2">${Icons.search}</span>
                    <input id="cat-filter" type="text" placeholder="Buscar por código o descripción..."
                        class="w-full pl-8 pr-3 py-1 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                </div>
            </div>

            <div class="p-4 flex-1">
                <div id="cat-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5"></div>
            </div>

            <!-- Modal Nuevo Producto Individual -->
            <div id="modal-new-prod" class="hidden fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                <div class="bg-white border border-gray-300 rounded shadow-xl max-w-md w-full overflow-hidden">
                    <div class="bg-[#44160D] text-white px-4 py-2.5 flex justify-between items-center">
                        <span class="text-xs font-bold uppercase tracking-wider">Nuevo Producto</span>
                        <button id="close-new-prod" class="text-[#D69C52] hover:text-white font-bold">✕</button>
                    </div>
                    <form id="form-new-prod" class="p-5 space-y-3 text-xs">
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">Código SKU *</label>
                            <input type="text" id="new-prod-codigo" required placeholder="Ej: TOH200-01"
                                class="w-full px-2.5 py-1.5 border border-gray-300 rounded uppercase font-mono focus:border-[#44160D] outline-none">
                        </div>
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">Descripción *</label>
                            <input type="text" id="new-prod-desc" required placeholder="Nombre del artículo"
                                class="w-full px-2.5 py-1.5 border border-gray-300 rounded focus:border-[#44160D] outline-none">
                        </div>
                        <div>
                            <label class="block font-bold text-gray-700 mb-1">Fotografía</label>
                            <div class="flex items-center gap-3">
                                <img id="new-prod-preview" src="${PLACEHOLDER_IMG}" class="w-12 h-12 rounded object-cover border border-gray-300">
                                <input type="file" id="new-prod-img" accept="image/*" class="text-[11px] text-gray-600">
                            </div>
                        </div>
                        <div class="flex justify-end gap-2 pt-3 border-t border-gray-200">
                            <button type="button" id="cancel-new-prod" class="border border-gray-300 px-3 py-1.5 rounded text-gray-600">Cancelar</button>
                            <button type="submit" class="bg-[#44160D] hover:bg-[#2B0D07] text-white font-semibold px-4 py-1.5 rounded">Guardar</button>
                        </div>
                    </form>
                </div>
            </div>

            <!-- Modal Carga Masiva de Productos -->
            <div id="modal-bulk-prod" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                <div class="bg-white border border-gray-300 rounded shadow-xl max-w-2xl w-full overflow-hidden">
                    <div class="bg-[#44160D] text-white px-4 py-2.5 flex justify-between items-center">
                        <span class="text-xs font-bold uppercase tracking-wider">Carga Masiva de Productos (Excel / CSV)</span>
                        <button id="close-bulk-prod" class="text-[#D69C52] hover:text-white font-bold">✕</button>
                    </div>
                    <div class="p-5 space-y-4 text-xs">
                        <div class="bg-[#FDFBF7] border border-[#E2D7CD] border-l-4 border-l-[#D69C52] p-3 rounded text-gray-700 space-y-1">
                            <p class="font-bold text-[#44160D]">Columnas del archivo Excel o CSV:</p>
                            <p class="font-mono text-[11px]">codigo | descripcion | costo_unitario | stock_inicial | fecha_llegada</p>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-3">
                            <button type="button" id="btn-dl-tpl-prod" class="inline-flex items-center gap-1.5 border border-[#44160D] text-[#44160D] hover:bg-amber-50 px-3 py-1.5 rounded font-bold">
                                ${Icons.download} Descargar Plantilla Excel (.xlsx)
                            </button>
                            <input type="file" id="inp-file-bulk-prod" accept=".xlsx,.xls,.csv" class="text-xs text-gray-700">
                        </div>

                        <div id="bulk-prod-preview" class="hidden border border-gray-200 rounded max-h-56 overflow-y-auto">
                            <table class="w-full text-left text-[11px]">
                                <thead class="bg-gray-100 font-bold text-gray-700 sticky top-0">
                                    <tr>
                                        <th class="p-2">Código</th>
                                        <th class="p-2">Descripción</th>
                                        <th class="p-2 text-right">Costo Unit.</th>
                                        <th class="p-2 text-right">Stock Inicial</th>
                                        <th class="p-2">Fecha Llegada</th>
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

        const drawCards = (rows) => {
            document.getElementById('cat-count').textContent = `${rows.length} artículos`;
            document.getElementById('cat-grid').innerHTML = rows.map(p => {
                const stock = Number(p.stock_general) || 0;
                return `
                    <div data-id="${p.id}" class="prod-card bg-white border border-gray-300 hover:border-[#44160D] rounded-xs p-3 flex justify-between gap-2.5 cursor-pointer transition shadow-2xs">
                        <div class="min-w-0 flex-1 flex flex-col justify-between">
                            <div>
                                <div class="font-bold text-[12px] text-gray-900 uppercase leading-snug line-clamp-2" title="${p.descripcion}">
                                    ${p.descripcion}
                                </div>
                                <div class="text-[11px] font-mono text-gray-500 mt-0.5">[${p.codigo}]</div>
                            </div>
                            <div class="mt-2 space-y-0.5 text-[11px]">
                                <div class="text-gray-600">A la mano: <strong class="${stock > 0 ? 'text-gray-900' : 'text-[#B11917]'}">${formatQty(stock)} Unidades</strong></div>
                                <div class="text-[#B11917] font-semibold">Costo: ${formatMoney(p.costo_promedio)}</div>
                            </div>
                        </div>
                        <div class="w-16 h-16 shrink-0 flex items-center justify-center bg-gray-50 border border-gray-200 rounded-xs overflow-hidden">
                            <img src="${p.imagen_url || PLACEHOLDER_IMG}" class="w-full h-full object-contain">
                        </div>
                    </div>
                `;
            }).join('') || `<div class="col-span-full py-12 text-center text-gray-400 text-xs">No se encontraron productos.</div>`;

            document.querySelectorAll('.prod-card').forEach(card => {
                card.onclick = () => this.renderDetail(container, card.dataset.id);
            });
        };

        drawCards(list);

        document.getElementById('cat-filter').oninput = (e) => {
            const q = e.target.value.toLowerCase();
            drawCards(list.filter(p => p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q)));
        };

        const modal = document.getElementById('modal-new-prod');
        document.getElementById('btn-nuevo-prod').onclick = () => modal.classList.remove('hidden');
        document.getElementById('close-new-prod').onclick = () => modal.classList.add('hidden');
        document.getElementById('cancel-new-prod').onclick = () => modal.classList.add('hidden');

        document.getElementById('new-prod-img').onchange = (e) => {
            if (e.target.files[0]) document.getElementById('new-prod-preview').src = URL.createObjectURL(e.target.files[0]);
        };

        document.getElementById('form-new-prod').onsubmit = async (e) => {
            e.preventDefault();
            const codigo = document.getElementById('new-prod-codigo').value.trim().toUpperCase();
            const descripcion = document.getElementById('new-prod-desc').value.trim();
            const file = document.getElementById('new-prod-img').files[0];

            try {
                let imagen_url = null;
                if (file) {
                    const ext = file.name.split('.').pop().toLowerCase();
                    const path = `${codigo.replace(/[^A-Z0-9_-]/g, '')}_${Date.now()}.${ext}`;
                    const { error: upErr } = await supabase.storage.from('productos').upload(path, file, { upsert: true });
                    if (upErr) throw upErr;
                    imagen_url = supabase.storage.from('productos').getPublicUrl(path).data.publicUrl;
                }

                const { data: created, error } = await supabase
                    .from('productos')
                    .insert([{ codigo, descripcion, imagen_url }])
                    .select()
                    .single();
                if (error) throw error;

                this.renderDetail(container, created.id);
            } catch (err) { alert(err.message); }
        };

        const modalBulkProd = document.getElementById('modal-bulk-prod');
        let bulkProdRows = [];

        document.getElementById('btn-bulk-prod').onclick = () => modalBulkProd.classList.remove('hidden');
        document.getElementById('close-bulk-prod').onclick = () => modalBulkProd.classList.add('hidden');
        document.getElementById('cancel-bulk-prod').onclick = () => modalBulkProd.classList.add('hidden');

        document.getElementById('btn-dl-tpl-prod').onclick = () => {
            const today = new Date().toISOString().slice(0, 10);
            downloadExcelTemplate('Plantilla_Catalogo_Productos.xlsx', 'Productos', [
                { codigo: 'BIS-35MM', descripcion: 'Bisagra Cierre Suave Recta 35mm', costo_unitario: 1.45, stock_inicial: 200, fecha_llegada: today },
                { codigo: 'COR-450', descripcion: 'Corredera Telescópica 45cm Pesada', costo_unitario: 4.20, stock_inicial: 0, fecha_llegada: today }
            ]);
        };

        document.getElementById('inp-file-bulk-prod').onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const today = new Date().toISOString().slice(0, 10);
                const rows = await parseSpreadsheetFile(file);
                bulkProdRows = rows
                    .filter(r => r.codigo && r.descripcion)
                    .map(r => ({
                        codigo: String(r.codigo).toUpperCase(),
                        descripcion: String(r.descripcion).trim(),
                        costo_unitario: Number(r.costo_unitario || r.costo || 0),
                        stock_inicial: Number(r.stock_inicial || r.cantidad || 0),
                        fecha_llegada: normalizeDateStr(r.fecha_llegada || r.fecha_eta || r.fecha, today)
                    }));

                if (!bulkProdRows.length) return alert('No se encontraron filas válidas con código y descripción.');

                document.getElementById('bulk-prod-preview').classList.remove('hidden');
                document.getElementById('bulk-prod-preview-body').innerHTML = bulkProdRows.map(r => `
                    <tr>
                        <td class="p-2 font-mono font-bold text-[#44160D]">${r.codigo}</td>
                        <td class="p-2">${r.descripcion}</td>
                        <td class="p-2 text-right">${formatMoney(r.costo_unitario)}</td>
                        <td class="p-2 text-right font-bold">${formatQty(r.stock_inicial)}</td>
                        <td class="p-2">${r.fecha_llegada}</td>
                    </tr>
                `).join('');

                document.getElementById('confirm-bulk-prod').disabled = false;
            } catch (err) {
                alert('Error leyendo archivo: ' + err.message);
            }
        };

        document.getElementById('confirm-bulk-prod').onclick = async () => {
            const btn = document.getElementById('confirm-bulk-prod');
            btn.disabled = true;
            btn.textContent = 'Importando...';

            try {
                const upsertPayload = bulkProdRows.map(r => ({
                    codigo: r.codigo,
                    descripcion: r.descripcion,
                    costo_promedio: r.costo_unitario
                }));

                const { data: savedProds, error: upErr } = await supabase
                    .from('productos')
                    .upsert(upsertPayload, { onConflict: 'codigo' })
                    .select('id, codigo');
                if (upErr) throw upErr;

                const codeToId = new Map(savedProds.map(p => [p.codigo.toUpperCase(), p.id]));

                const withStock = bulkProdRows.filter(r => r.stock_inicial > 0);
                if (withStock.length > 0) {
                    const groupsByDate = new Map();
                    withStock.forEach(item => {
                        if (!groupsByDate.has(item.fecha_llegada)) groupsByDate.set(item.fecha_llegada, []);
                        groupsByDate.get(item.fecha_llegada).push(item);
                    });

                    for (const [fechaLlegada, items] of groupsByDate.entries()) {
                        const total = items.reduce((a, x) => a + (x.stock_inicial * x.costo_unitario), 0);
                        const { data: oc, error: ocErr } = await supabase
                            .from('compras')
                            .insert([{
                                fecha: fechaLlegada,
                                fecha_eta: fechaLlegada,
                                estado: 'CONFIRMADO',
                                nota: 'Carga masiva inicial de productos',
                                total
                            }])
                            .select()
                            .single();
                        if (ocErr) throw ocErr;

                        const det = items.map(x => ({
                            compra_id: oc.id,
                            producto_id: codeToId.get(x.codigo),
                            cantidad: x.stock_inicial,
                            costo_unitario: x.costo_unitario
                        }));
                        const { error: detErr } = await supabase.from('compras_detalle').insert(det);
                        if (detErr) throw detErr;
                    }
                }

                modalBulkProd.classList.add('hidden');
                this.renderKanban(container);
            } catch (err) {
                alert('Error importando productos: ' + err.message);
                btn.disabled = false;
                btn.textContent = 'Importar Productos';
            }
        };
    },

    async renderDetail(container, prodId, savedNotice = false) {
        const { data: prod, error } = await supabase.from('productos').select('*').eq('id', prodId).single();
        if (error) return alert(error.message);

        const [{ data: entradasRaw }, { data: porLlegarRaw }, { data: salidasRaw }] = await Promise.all([
            supabase
                .from('compras_detalle')
                .select('cantidad, costo_unitario, compras!inner(id, codigo_doc, fecha, fecha_eta, estado, nota, created_at)')
                .eq('producto_id', prodId)
                .eq('compras.estado', 'CONFIRMADO'),
            supabase
                .from('compras_detalle')
                .select('cantidad, costo_unitario, compras!inner(id, codigo_doc, fecha, fecha_eta, estado, nota)')
                .eq('producto_id', prodId)
                .eq('compras.estado', 'POR_LLEGAR'),
            supabase
                .from('traslados_detalle')
                .select('cantidad, traslados!inner(id, codigo_doc, fecha, estado, nota, created_at)')
                .eq('producto_id', prodId)
                .eq('traslados.estado', 'CONFIRMADO')
        ]);

        const rawMoves = [
            ...(entradasRaw || []).map(e => ({
                tipo: 'ENTRADA',
                docId: e.compras.id,
                modulo: 'compras',
                codigo_doc: e.compras.codigo_doc,
                fecha: e.compras.fecha_eta || e.compras.fecha,
                sortTime: new Date(e.compras.created_at || e.compras.fecha).getTime(),
                detalle: e.compras.nota || 'Ingreso por Compra',
                entrada: Number(e.cantidad) || 0,
                salida: 0,
                costo: Number(e.costo_unitario) || 0
            })),
            ...(salidasRaw || []).map(s => ({
                tipo: 'SALIDA',
                docId: s.traslados.id,
                modulo: 'traslados',
                codigo_doc: s.traslados.codigo_doc,
                fecha: s.traslados.fecha,
                sortTime: new Date(s.traslados.created_at || s.traslados.fecha).getTime(),
                detalle: s.traslados.nota || 'Despacho a Tienda',
                entrada: 0,
                salida: Number(s.cantidad) || 0,
                costo: null
            }))
        ].sort((a, b) => a.sortTime - b.sortTime);

        let runningBalance = 0;
        const movimientos = rawMoves.map(m => {
            runningBalance += (m.entrada - m.salida);
            return { ...m, saldo: runningBalance };
        }).reverse();

        const totalEntradas = rawMoves.reduce((a, m) => a + m.entrada, 0);
        const totalSalidas = rawMoves.reduce((a, m) => a + m.salida, 0);
        const totalPorLlegar = (porLlegarRaw || []).reduce((a, p) => a + (Number(p.cantidad) || 0), 0);
        const stockActual = Number(prod.stock_general) || 0;

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-5 py-2 flex items-center justify-between flex-wrap gap-3">
                <div class="flex items-center gap-2.5">
                    <button id="btn-prod-back" class="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1 rounded text-xs font-semibold">
                        ← Productos
                    </button>
                    <div class="text-xs leading-tight">
                        <span class="text-gray-500 block">Ficha de Producto</span>
                        <span class="font-bold text-[#44160D]">[${prod.codigo}] ${prod.descripcion}</span>
                    </div>
                    ${savedNotice ? `<span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">✓ Cambios guardados</span>` : ''}
                </div>

                <div class="flex items-center gap-2">
                    <button id="btn-kardex-report" class="inline-flex items-center gap-1.5 bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1.5 rounded text-xs font-semibold">
                        ${Icons.report} Descargar Kardex
                    </button>
                    ${totalPorLlegar > 0 ? `
                        <div class="border border-sky-300 rounded px-3 py-1 bg-sky-50 text-right leading-tight">
                            <span class="block text-[10px] text-sky-700 font-bold uppercase">Por Llegar (ETA)</span>
                            <span class="text-xs font-extrabold text-sky-900">+${formatQty(totalPorLlegar)} und</span>
                        </div>
                    ` : ''}
                    <div class="border border-gray-300 rounded px-3 py-1 bg-white text-right leading-tight">
                        <span class="block text-[10px] text-gray-500 font-bold uppercase">A la mano (General)</span>
                        <span class="text-xs font-extrabold text-[#44160D]">${formatQty(stockActual)} und</span>
                    </div>
                </div>
            </div>

            <div class="p-3 md:p-5 flex-1">
                <div class="w-full bg-white border border-gray-300 shadow-xs rounded-xs p-6">
                    <form id="form-edit-prod" class="flex flex-col md:flex-row justify-between gap-6 mb-6 pb-6 border-b border-gray-200">
                        <div class="flex-1 space-y-3">
                            <div>
                                <label class="block text-[11px] font-bold text-gray-500 uppercase">Nombre del Producto</label>
                                <input id="edit-prod-desc" type="text" required value="${prod.descripcion}"
                                    class="sheet-input text-xl font-bold text-gray-900 w-full">
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 text-xs">
                                <div>
                                    <label class="block font-bold text-gray-600 mb-0.5">Código SKU</label>
                                    <input id="edit-prod-cod" type="text" required value="${prod.codigo}"
                                        class="sheet-input font-mono font-bold text-[#44160D] uppercase w-full border-b border-gray-200">
                                </div>
                                <div>
                                    <label class="block font-bold text-gray-600 mb-0.5">Costo Promedio ($)</label>
                                    <input id="edit-prod-costo" type="number" min="0" step="0.01" value="${Number(prod.costo_promedio) || 0}"
                                        class="sheet-input font-bold text-gray-900 w-full border-b border-gray-200">
                                </div>
                                <div>
                                    <label class="block font-bold text-gray-600 mb-0.5">Existencia General (Und)</label>
                                    <input id="edit-prod-stock" type="number" min="0" step="1" value="${stockActual}"
                                        class="sheet-input font-extrabold text-[#44160D] w-full border-b border-gray-200">
                                </div>
                                <div>
                                    <label class="block font-bold text-gray-600 mb-0.5">Resumen Movimientos</label>
                                    <div class="py-1 text-gray-700">
                                        <span class="text-emerald-700 font-bold">+${formatQty(totalEntradas)}</span> Ent. /
                                        <span class="text-[#B11917] font-bold">-${formatQty(totalSalidas)}</span> Sal.
                                    </div>
                                </div>
                            </div>

                            <div class="pt-2 flex items-center justify-between flex-wrap gap-3">
                                <div class="flex items-center gap-3">
                                    <button type="submit" id="btn-save-prod-detail" class="bg-[#44160D] hover:bg-[#2B0D07] text-white px-4 py-1.5 rounded text-xs font-semibold">
                                        Guardar Cambios
                                    </button>
                                    <label class="text-xs text-[#44160D] hover:underline font-semibold cursor-pointer">
                                        Cambiar fotografía
                                        <input type="file" id="edit-prod-file" accept="image/*" class="hidden">
                                    </label>
                                </div>

                                <button type="button" id="btn-delete-prod" class="text-xs text-[#B11917] hover:underline font-semibold">
                                    Eliminar Producto
                                </button>
                            </div>
                        </div>

                        <div class="w-28 h-28 shrink-0 border border-gray-300 rounded bg-gray-50 p-1 flex items-center justify-center">
                            <img id="edit-prod-img" src="${prod.imagen_url || PLACEHOLDER_IMG}"
                                class="max-w-full max-h-full object-contain cursor-pointer">
                        </div>
                    </form>

                    ${(porLlegarRaw && porLlegarRaw.length > 0) ? `
                        <div class="mb-6 bg-sky-50/70 border border-sky-200 rounded p-3 text-xs">
                            <div class="font-bold text-sky-900 mb-1.5">Órdenes en Tránsito (Por Llegar):</div>
                            <div class="space-y-1">
                                ${porLlegarRaw.map(pl => `
                                    <div class="flex items-center justify-between text-sky-800">
                                        <span>
                                            <button type="button" data-mod="compras" data-doc="${pl.compras.id}" class="open-doc-link font-mono font-bold underline">
                                                ${pl.compras.codigo_doc}
                                            </button>
                                            — Fecha ETA estimada: <strong>${pl.compras.fecha_eta || 'Por definir'}</strong>
                                        </span>
                                        <span class="font-bold">+${formatQty(pl.cantidad)} und (${formatMoney(pl.costo_unitario)} c/u)</span>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <div class="border-b border-gray-300 flex items-center justify-between mb-0">
                        <span class="border-t-2 border-x border-gray-300 border-t-[#44160D] bg-white px-4 py-2 -mb-px text-xs font-bold text-gray-900">
                            Historial de Entradas y Salidas (${movimientos.length})
                        </span>

                        <div class="flex gap-1.5 pb-1.5 text-[11px]">
                            <button type="button" data-filter="ALL" class="kardex-tab bg-[#44160D] text-white px-2.5 py-0.5 rounded font-semibold">Todos</button>
                            <button type="button" data-filter="ENTRADA" class="kardex-tab bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded font-semibold">Entradas</button>
                            <button type="button" data-filter="SALIDA" class="kardex-tab bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded font-semibold">Salidas</button>
                        </div>
                    </div>

                    <div class="overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                                    <th class="py-2.5 px-3">Fecha</th>
                                    <th class="py-2.5 px-3">Documento</th>
                                    <th class="py-2.5 px-3">Tipo Movimiento</th>
                                    <th class="py-2.5 px-3">Referencia / Nota</th>
                                    <th class="py-2.5 px-3 text-right">Costo Unit.</th>
                                    <th class="py-2.5 px-3 text-right">Entrada</th>
                                    <th class="py-2.5 px-3 text-right">Salida</th>
                                    <th class="py-2.5 px-3 text-right">Saldo General</th>
                                </tr>
                            </thead>
                            <tbody id="kardex-tbody" class="divide-y divide-gray-200"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        const drawKardex = (rows) => {
            document.getElementById('kardex-tbody').innerHTML = rows.map(m => `
                <tr class="hover:bg-amber-50/40">
                    <td class="py-2 px-3 text-gray-700 font-medium">${m.fecha}</td>
                    <td class="py-2 px-3">
                        <button type="button" data-mod="${m.modulo}" data-doc="${m.docId}"
                            class="open-doc-link font-mono font-bold text-[#44160D] hover:underline">
                            ${m.codigo_doc}
                        </button>
                    </td>
                    <td class="py-2 px-3">
                        ${m.tipo === 'ENTRADA'
                            ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300">Entrada (Compra)</span>`
                            : `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300">Salida (Traslado)</span>`
                        }
                    </td>
                    <td class="py-2 px-3 text-gray-600">${m.detalle}</td>
                    <td class="py-2 px-3 text-right text-gray-600">${m.costo !== null ? formatMoney(m.costo) : '—'}</td>
                    <td class="py-2 px-3 text-right font-bold text-emerald-700">${m.entrada > 0 ? `+${formatQty(m.entrada)}` : '—'}</td>
                    <td class="py-2 px-3 text-right font-bold text-[#B11917]">${m.salida > 0 ? `-${formatQty(m.salida)}` : '—'}</td>
                    <td class="py-2 px-3 text-right font-extrabold text-gray-900">${formatQty(m.saldo)}</td>
                </tr>
            `).join('') || `<tr><td colspan="8" class="py-8 text-center text-gray-400">Este producto aún no tiene movimientos confirmados.</td></tr>`;

            document.querySelectorAll('.open-doc-link').forEach(btn => {
                btn.onclick = () => navigateTo(btn.dataset.mod, btn.dataset.doc);
            });
        };

        drawKardex(movimientos);

        document.querySelectorAll('.kardex-tab').forEach(tab => {
            tab.onclick = () => {
                document.querySelectorAll('.kardex-tab').forEach(t => {
                    t.classList.remove('bg-[#44160D]', 'text-white');
                    t.classList.add('bg-gray-100', 'text-gray-700');
                });
                tab.classList.remove('bg-gray-100', 'text-gray-700');
                tab.classList.add('bg-[#44160D]', 'text-white');

                const f = tab.dataset.filter;
                drawKardex(f === 'ALL' ? movimientos : movimientos.filter(m => m.tipo === f));
            };
        });

        document.getElementById('btn-prod-back').onclick = () => this.renderKanban(container);
        document.getElementById('edit-prod-img').onclick = () => openImageModal(prod.imagen_url, `[${prod.codigo}] ${prod.descripcion}`);

        document.getElementById('btn-kardex-report').onclick = () => {
            openPrintableReport({
                title: 'Kardex de Movimientos de Producto',
                docCode: prod.codigo,
                subtitle: prod.descripcion,
                metaPairs: [
                    { label: 'Código SKU', value: prod.codigo },
                    { label: 'Stock Actual (General)', value: `${formatQty(stockActual)} und` },
                    { label: 'Por Llegar (ETA)', value: `+${formatQty(totalPorLlegar)} und` },
                    { label: 'Total Entradas / Salidas', value: `+${formatQty(totalEntradas)} / -${formatQty(totalSalidas)} und` }
                ],
                tableHeaders: [
                    '<th>Fecha</th>',
                    '<th>Documento</th>',
                    '<th>Movimiento</th>',
                    '<th>Referencia</th>',
                    '<th class="text-right">Entrada</th>',
                    '<th class="text-right">Salida</th>',
                    '<th class="text-right">Saldo</th>'
                ],
                tableRows: movimientos.map(m => `
                    <tr>
                        <td>${m.fecha}</td>
                        <td class="mono">${m.codigo_doc}</td>
                        <td>${m.tipo === 'ENTRADA' ? 'Entrada (Compra)' : 'Salida (Traslado)'}</td>
                        <td>${m.detalle}</td>
                        <td class="text-right bold" style="color:#047857;">${m.entrada > 0 ? `+${formatQty(m.entrada)}` : '—'}</td>
                        <td class="text-right bold" style="color:#B11917;">${m.salida > 0 ? `-${formatQty(m.salida)}` : '—'}</td>
                        <td class="text-right bold">${formatQty(m.saldo)}</td>
                    </tr>
                `)
            });
        };

        document.getElementById('edit-prod-file').onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            try {
                const ext = file.name.split('.').pop().toLowerCase();
                const path = `${prod.codigo.replace(/[^A-Z0-9_-]/g, '')}_${Date.now()}.${ext}`;
                const { error: upErr } = await supabase.storage.from('productos').upload(path, file, { upsert: true });
                if (upErr) throw upErr;
                const imagen_url = supabase.storage.from('productos').getPublicUrl(path).data.publicUrl;
                await supabase.from('productos').update({ imagen_url }).eq('id', prodId);
                this.renderDetail(container, prodId, true);
            } catch (err) { alert(err.message); }
        };

        document.getElementById('form-edit-prod').onsubmit = async (e) => {
            e.preventDefault();
            const btnSave = document.getElementById('btn-save-prod-detail');
            btnSave.disabled = true;
            btnSave.textContent = 'Guardando...';

            try {
                const newCod = document.getElementById('edit-prod-cod').value.trim().toUpperCase();
                const newDesc = document.getElementById('edit-prod-desc').value.trim();
                const newCosto = parseFloat(document.getElementById('edit-prod-costo').value) || 0;
                const newStock = parseFloat(document.getElementById('edit-prod-stock').value) || 0;
                const today = new Date().toISOString().slice(0, 10);

                const diff = newStock - stockActual;
                if (diff > 0) {
                    const { data: ocAdj, error: ocErr } = await supabase
                        .from('compras')
                        .insert([{
                            fecha: today,
                            fecha_eta: today,
                            estado: 'CONFIRMADO',
                            nota: 'Ajuste manual en ficha de producto',
                            total: diff * newCosto
                        }])
                        .select().single();
                    if (ocErr) throw ocErr;

                    const { error: dErr } = await supabase.from('compras_detalle').insert([{
                        compra_id: ocAdj.id,
                        producto_id: prodId,
                        cantidad: diff,
                        costo_unitario: newCosto
                    }]);
                    if (dErr) throw dErr;
                } else if (diff < 0) {
                    const { data: trAdj, error: trErr } = await supabase
                        .from('traslados')
                        .insert([{
                            fecha: today,
                            estado: 'CONFIRMADO',
                            nota: 'Ajuste manual en ficha de producto'
                        }])
                        .select().single();
                    if (trErr) throw trErr;

                    const { error: tdErr } = await supabase.from('traslados_detalle').insert([{
                        traslado_id: trAdj.id,
                        producto_id: prodId,
                        cantidad: Math.abs(diff)
                    }]);
                    if (tdErr) throw tdErr;
                }

                const { error: updErr } = await supabase.from('productos').update({
                    codigo: newCod,
                    descripcion: newDesc,
                    costo_promedio: newCosto
                }).eq('id', prodId);
                if (updErr) throw updErr;

                this.renderDetail(container, prodId, true);
            } catch (err) {
                alert(err.message);
                btnSave.disabled = false;
                btnSave.textContent = 'Guardar Cambios';
            }
        };

        document.getElementById('btn-delete-prod').onclick = async () => {
            if (!confirm(`¿Eliminar definitivamente [${prod.codigo}] ${prod.descripcion}?`)) return;
            const { error: delErr } = await supabase.from('productos').delete().eq('id', prodId);
            if (delErr) return alert('No se puede eliminar porque tiene documentos asociados: ' + delErr.message);
            this.renderKanban(container);
        };
    }
};