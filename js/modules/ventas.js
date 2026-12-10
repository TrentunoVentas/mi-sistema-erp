import { formatMoney, formatQty, Icons } from '../core/utils.js';

export const VentasModule = {
    id: 'ventas',
    label: 'Ventas',

    render(container) {
        let parsedData = [];
        let filteredData = [];

        container.innerHTML = `
            <div class="bg-white border-b border-gray-300 px-3 md:px-5 py-2.5 flex flex-col gap-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2 flex-wrap">
                        <button id="btn-v-upload" class="inline-flex items-center gap-1.5 bg-[#44160D] hover:bg-[#2B0D07] text-white px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.upload} Cargar TXT
                        </button>
                        <input type="file" id="v-file-input" accept=".txt" class="hidden">
                        <button id="btn-v-copy" class="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 px-3 py-1.5 rounded text-xs font-semibold">
                            Copiar Datos
                        </button>
                        <button id="btn-v-csv" class="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded text-xs font-semibold">
                            ${Icons.download} Exportar CSV
                        </button>
                        <span id="v-toast" class="hidden px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold"></span>
                    </div>

                    <div class="text-xs text-gray-500">
                        Mostrando: <strong id="v-row-count" class="text-gray-900">0</strong> ítems
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div class="relative sm:col-span-6">
                        <span class="absolute left-2.5 top-2.5">${Icons.search}</span>
                        <input id="v-search-input" type="text" placeholder="Buscar por cliente, documento, código o descripción..."
                            class="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs focus:border-[#44160D] outline-none">
                    </div>

                    <div id="v-drop-zone" class="sm:col-span-6 border border-dashed border-[#D69C52] bg-[#FDFBF7] hover:bg-amber-50/70 rounded px-3 py-1.5 text-xs text-gray-600 cursor-pointer flex items-center justify-between transition">
                        <span><strong>Haz clic</strong> o arrastra aquí tu archivo <strong>.TXT</strong> de ventas</span>
                        <span class="text-[11px] text-gray-400 hidden md:inline">Facturas (F) y Devoluciones (D)</span>
                    </div>
                </div>
            </div>

            <!-- Resumen KPI compacto estilo ERP -->
            <div class="bg-gray-50 border-b border-gray-300 px-3 md:px-5 py-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div class="bg-white border border-gray-300 rounded-xs px-3 py-1.5 flex items-center justify-between">
                    <span class="text-gray-500 font-semibold">Documentos</span>
                    <strong id="v-kpi-docs" class="text-sm font-extrabold text-gray-900">0</strong>
                </div>
                <div class="bg-white border border-gray-300 rounded-xs px-3 py-1.5 flex items-center justify-between">
                    <span class="text-gray-500 font-semibold">Total Ítems</span>
                    <strong id="v-kpi-items" class="text-sm font-extrabold text-gray-900">0</strong>
                </div>
                <div class="bg-white border border-gray-300 rounded-xs px-3 py-1.5 flex items-center justify-between">
                    <span class="text-gray-500 font-semibold">Unidades Netas</span>
                    <strong id="v-kpi-units" class="text-sm font-extrabold text-[#44160D]">0,00</strong>
                </div>
                <div class="bg-white border border-gray-300 rounded-xs px-3 py-1.5 flex items-center justify-between">
                    <span class="text-gray-500 font-semibold">Monto Neto</span>
                    <strong id="v-kpi-total" class="text-sm font-extrabold text-emerald-800">$ 0,00</strong>
                </div>
            </div>

            <!-- Tabla de resultados -->
            <div class="bg-white flex-1 overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="border-b border-gray-300 text-gray-600 font-bold bg-gray-50/70">
                            <th class="py-2.5 px-3">Fecha</th>
                            <th class="py-2.5 px-3">Documento</th>
                            <th class="py-2.5 px-3">Cliente</th>
                            <th class="py-2.5 px-3">Código</th>
                            <th class="py-2.5 px-3">Descripción</th>
                            <th class="py-2.5 px-3 text-right">Cantidad</th>
                            <th class="py-2.5 px-3 text-right">Precio ($)</th>
                            <th class="py-2.5 px-3 text-right">Costo ($)</th>
                            <th class="py-2.5 px-3 text-right">Total ($)</th>
                        </tr>
                    </thead>
                    <tbody id="v-table-body" class="divide-y divide-gray-200">
                        <tr>
                            <td colspan="9" class="py-12 text-center text-gray-400">
                                Carga un archivo .TXT para visualizar y procesar el reporte de ventas.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;

        const showNotice = (msg) => {
            const toast = document.getElementById('v-toast');
            toast.textContent = `✓ ${msg}`;
            toast.classList.remove('hidden');
            clearTimeout(toast._timer);
            toast._timer = setTimeout(() => toast.classList.add('hidden'), 3000);
        };

        const parseSpanishNumber = (str) => {
            if (!str) return 0;
            const cleanStr = str.trim().replace(/\./g, '').replace(',', '.');
            return parseFloat(cleanStr) || 0;
        };

        const renderTable = () => {
            const tbody = document.getElementById('v-table-body');
            document.getElementById('v-row-count').textContent = filteredData.length;

            if (!filteredData.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="9" class="py-12 text-center text-gray-400">
                            ${parsedData.length ? 'No se encontraron datos coincidentes con la búsqueda.' : 'Carga un archivo .TXT para visualizar y procesar el reporte de ventas.'}
                        </td>
                    </tr>`;
                return;
            }

            tbody.innerHTML = filteredData.map(item => `
                <tr class="hover:bg-amber-50/40">
                    <td class="py-2 px-3 text-gray-600 whitespace-nowrap">${item.fecha}</td>
                    <td class="py-2 px-3 font-mono font-bold whitespace-nowrap ${item.isReturn ? 'text-[#B11917]' : 'text-[#44160D]'}">
                        ${item.documento}
                    </td>
                    <td class="py-2 px-3 font-medium text-gray-800">${item.cliente}</td>
                    <td class="py-2 px-3 font-mono font-bold text-[#44160D] whitespace-nowrap">${item.codigo}</td>
                    <td class="py-2 px-3 text-gray-800">${item.descripcion}</td>
                    <td class="py-2 px-3 text-right font-semibold ${item.cantidad < 0 ? 'text-[#B11917]' : 'text-gray-900'}">
                        ${formatQty(item.cantidad)}
                    </td>
                    <td class="py-2 px-3 text-right text-gray-700 whitespace-nowrap">${formatMoney(item.precio)}</td>
                    <td class="py-2 px-3 text-right whitespace-nowrap ${item.costo < 0 ? 'text-[#B11917]' : 'text-gray-600'}">
                        ${item.costo < 0 ? '-' : ''}${formatMoney(Math.abs(item.costo))}
                    </td>
                    <td class="py-2 px-3 text-right font-bold whitespace-nowrap ${item.total < 0 ? 'text-[#B11917]' : 'text-gray-900'}">
                        ${item.total < 0 ? '-' : ''}${formatMoney(Math.abs(item.total))}
                    </td>
                </tr>
            `).join('');
        };

        const updateKPIs = () => {
            const uniqueDocs = new Set(filteredData.map(d => d.documento)).size;
            const totalItems = filteredData.length;
            const totalUnits = filteredData.reduce((acc, curr) => acc + curr.cantidad, 0);
            const grandTotal = filteredData.reduce((acc, curr) => acc + curr.total, 0);

            document.getElementById('v-kpi-docs').textContent = uniqueDocs;
            document.getElementById('v-kpi-items').textContent = totalItems;
            document.getElementById('v-kpi-units').textContent = formatQty(totalUnits);
            document.getElementById('v-kpi-total').textContent = `${grandTotal < 0 ? '-' : ''}${formatMoney(Math.abs(grandTotal))}`;
        };

        const parseTXT = (text) => {
            const lines = text.split(/\r?\n/);
            parsedData = [];
            let currentHeader = null;

            lines.forEach(line => {
                const fields = line.split('\t').map(f => f.trim());
                if (fields.length < 2) return;

                if (/^\d{2}\/\d{2}\/\d{4}$/.test(fields[0])) {
                    const docNum = fields[1] || '';
                    const isReturn = docNum.toUpperCase().startsWith('D');
                    currentHeader = {
                        fecha: fields[0],
                        documento: docNum,
                        cliente: fields[2] || '',
                        isReturn
                    };
                } else if (currentHeader && fields.length >= 4) {
                    const rawQty = parseSpanishNumber(fields[2]);
                    const rawPrice = parseSpanishNumber(fields[3]);
                    const rawTotal = parseSpanishNumber(fields[4]);
                    const rawCost = parseSpanishNumber(fields[5]);
                    const multiplier = currentHeader.isReturn ? -1 : 1;

                    parsedData.push({
                        fecha: currentHeader.fecha,
                        documento: currentHeader.documento,
                        cliente: currentHeader.cliente,
                        codigo: fields[0],
                        descripcion: fields[1],
                        cantidad: Math.abs(rawQty) * multiplier,
                        precio: rawPrice,
                        costo: Math.abs(rawCost) * multiplier,
                        total: Math.abs(rawTotal) * multiplier,
                        isReturn: currentHeader.isReturn
                    });
                }
            });

            filteredData = [...parsedData];
            renderTable();
            updateKPIs();
            showNotice(`Cargados ${parsedData.length} ítems`);
        };

        const processFile = (file) => {
            const reader = new FileReader();
            reader.onload = (e) => parseTXT(e.target.result);
            reader.readAsText(file, 'UTF-8');
        };

        const fileInput = document.getElementById('v-file-input');
        const dropZone = document.getElementById('v-drop-zone');

        document.getElementById('btn-v-upload').onclick = () => fileInput.click();
        dropZone.onclick = () => fileInput.click();

        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) processFile(file);
            e.target.value = '';
        };

        ['dragenter', 'dragover'].forEach(ev => {
            dropZone.addEventListener(ev, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropZone.classList.add('bg-amber-50', 'border-[#44160D]');
            });
        });

        ['dragleave', 'drop'].forEach(ev => {
            dropZone.addEventListener(ev, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropZone.classList.remove('bg-amber-50', 'border-[#44160D]');
            });
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length) processFile(files[0]);
        });

        document.getElementById('v-search-input').oninput = (e) => {
            const query = e.target.value.toLowerCase();
            filteredData = parsedData.filter(item =>
                item.cliente.toLowerCase().includes(query) ||
                item.documento.toLowerCase().includes(query) ||
                item.codigo.toLowerCase().includes(query) ||
                item.descripcion.toLowerCase().includes(query)
            );
            renderTable();
            updateKPIs();
        };

        document.getElementById('btn-v-copy').onclick = () => {
            if (!filteredData.length) return alert('No hay datos para copiar.');
            const headers = ['Fecha', 'Documento', 'Cliente', 'Codigo', 'Descripcion', 'Cantidad', 'Precio', 'Costo', 'Total'];
            const rows = filteredData.map(i => [
                i.fecha, i.documento, i.cliente, i.codigo, i.descripcion,
                i.cantidad, i.precio, i.costo, i.total
            ].join('\t'));

            navigator.clipboard.writeText([headers.join('\t'), ...rows].join('\n')).then(() => {
                showNotice('Datos copiados al portapapeles');
            });
        };

        document.getElementById('btn-v-csv').onclick = () => {
            if (!filteredData.length) return alert('No hay datos para exportar.');
            const headers = ['Fecha', 'Documento', 'Cliente', 'Codigo', 'Descripcion', 'Cantidad', 'Precio', 'Costo', 'Total'];
            const csvRows = [headers.join(',')];

            filteredData.forEach(i => {
                csvRows.push([
                    `"${i.fecha}"`,
                    `"${i.documento}"`,
                    `"${i.cliente}"`,
                    `"${i.codigo}"`,
                    `"${i.descripcion.replace(/"/g, '""')}"`,
                    i.cantidad,
                    i.precio,
                    i.costo,
                    i.total
                ].join(','));
            });

            const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.setAttribute('download', `Ventas_EstiloCarpintero_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showNotice('CSV exportado');
        };
    }
};