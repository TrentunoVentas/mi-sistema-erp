export const PLACEHOLDER_IMG = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
        <rect width="80" height="80" fill="#F8F9FA" stroke="#DEE2E6"/>
        <rect x="24" y="26" width="32" height="28" rx="2" fill="none" stroke="#ADB5BD" stroke-width="2"/>
        <circle cx="33" cy="34" r="3" fill="#ADB5BD"/>
        <path d="M26 50 L37 39 L45 47 L50 42 L54 50 Z" fill="#CED4DA"/>
    </svg>`
)}`;

// Logo oficial Estilo Carpintero (Tronco con anillos + Tipografía)
export function getBrandLogoSVG({ darkBg = false, width = 165 } = {}) {
    const primary = darkBg ? '#FFFFFF' : '#44160D';
    const sub = darkBg ? '#D69C52' : '#44160D';
    const rings = darkBg ? '#D69C52' : '#44160D';

    return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 155" width="${width}" style="display:block; height:auto;">
        <!-- Mitad superior del tronco -->
        <g fill="none" stroke="${rings}" stroke-linecap="round">
            <path d="M 76 58 Q 108 42 126 16 Q 180 4 234 16 Q 252 42 284 58" stroke-width="5.5"/>
            <path d="M 112 58 Q 134 26 180 22 Q 226 26 248 58" stroke-width="2.5"/>
            <path d="M 130 58 Q 148 34 180 31 Q 212 34 230 58" stroke-width="2.2"/>
            <path d="M 148 58 Q 162 41 180 40 Q 198 41 212 58" stroke-width="2"/>
            <path d="M 164 58 Q 173 48 180 48 Q 187 48 196 58" stroke-width="1.8"/>
        </g>

        <!-- Texto Principal -->
        <text x="180" y="83" text-anchor="middle" fill="${primary}"
              font-family="Inter, Arial, Helvetica, sans-serif" font-weight="900" font-size="27.5" letter-spacing="1.2">
            ESTILO CARPINTERO
        </text>
        <text x="180" y="100" text-anchor="middle" fill="${sub}"
              font-family="Inter, Arial, Helvetica, sans-serif" font-weight="700" font-size="10.2" letter-spacing="3.8">
            TU PUNTO MADERERO
        </text>

        <!-- Mitad inferior del tronco -->
        <g fill="none" stroke="${rings}" stroke-linecap="round">
            <path d="M 82 108 Q 112 122 132 144 Q 180 153 228 144 Q 248 122 278 108" stroke-width="5.5"/>
            <path d="M 116 108 Q 138 135 180 138 Q 222 135 244 108" stroke-width="2.5"/>
            <path d="M 134 108 Q 152 127 180 129 Q 208 127 226 108" stroke-width="2.2"/>
            <path d="M 152 108 Q 165 120 180 121 Q 195 120 208 108" stroke-width="2"/>
            <path d="M 167 108 Q 174 114 180 114 Q 186 114 193 108" stroke-width="1.8"/>
        </g>
    </svg>`;
}

// Ordena agrupando primero por familia/línea de SKU (ej: C045, C050 juntos y C0300-CF, C0350-CF juntos)
export function sortByProductFamily(items, getCode = x => x.codigo, getDesc = x => x.descripcion) {
    const parseKey = (codeRaw = '', descRaw = '') => {
        const code = String(codeRaw || '').trim().toUpperCase();
        const desc = String(descRaw || '').trim().toUpperCase();

        const m = code.match(/^([A-Z]+)-?(\d+)(.*)$/);
        const prefix = m ? m[1] : code;
        const digitLen = m ? m[2].length : 0;
        const num = m ? parseInt(m[2], 10) : 0;
        const suffix = m ? m[3] : '';

        const familyGroup = `${prefix}_${digitLen}_${suffix}`;
        return { familyGroup, num, code, desc };
    };

    return [...items].sort((a, b) => {
        const ka = parseKey(getCode(a), getDesc(a));
        const kb = parseKey(getCode(b), getDesc(b));

        if (ka.familyGroup !== kb.familyGroup) {
            return ka.familyGroup.localeCompare(kb.familyGroup, 'es');
        }
        if (ka.num !== kb.num) {
            return ka.num - kb.num;
        }
        return ka.code.localeCompare(kb.code, 'es');
    });
}

export const Icons = {
    search: `<svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    trash: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2m-9 0v14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6"/></svg>`,
    truck: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
    stockOk: `<svg class="w-4 h-4 text-emerald-600 inline" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 4 5-6"/></svg>`,
    stockLow: `<svg class="w-4 h-4 text-[#B11917] inline" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m7 9 4 4 4-4 5 6"/></svg>`,
    report: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    upload: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    download: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`
};

export function formatMoney(val) {
    return '$ ' + (Number(val) || 0).toLocaleString('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function formatQty(val) {
    return (Number(val) || 0).toLocaleString('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function normalizeDateStr(val, fallback) {
    if (!val) return fallback;
    if (typeof val === 'number') {
        const utcDays = Math.floor(val - 25569);
        const date = new Date(utcDays * 86400 * 1000);
        return date.toISOString().slice(0, 10);
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return fallback;
}

export function statusBadge(estado) {
    const map = {
        BORRADOR: 'bg-gray-100 text-gray-700 border-gray-300',
        POR_LLEGAR: 'bg-sky-50 text-sky-800 border-sky-300',
        CONFIRMADO: 'bg-emerald-50 text-emerald-700 border-emerald-300',
        CANCELADO: 'bg-red-50 text-[#B11917] border-red-300'
    };
    const labels = {
        BORRADOR: 'Borrador',
        POR_LLEGAR: 'Por Llegar',
        CONFIRMADO: 'Confirmado',
        CANCELADO: 'Cancelado'
    };
    return `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${map[estado] || map.BORRADOR}">${labels[estado] || estado}</span>`;
}

export function pipelineBar(estado, includeTransit = false) {
    if (estado === 'CANCELADO') {
        return `<span class="px-3 py-1 text-xs font-bold bg-red-50 text-[#B11917] border border-red-300 rounded">CANCELADO</span>`;
    }
    const steps = includeTransit
        ? [
            { id: 'BORRADOR', label: 'Borrador' },
            { id: 'POR_LLEGAR', label: 'Por Llegar' },
            { id: 'CONFIRMADO', label: 'Confirmado' }
        ]
        : [
            { id: 'BORRADOR', label: 'Borrador' },
            { id: 'CONFIRMADO', label: 'Confirmado' }
        ];

    return `
        <div class="inline-flex border border-gray-300 rounded overflow-hidden text-xs font-semibold">
            ${steps.map((s, idx) => {
                const active = estado === s.id;
                return `
                    <span class="px-3 py-1 ${idx > 0 ? 'border-l border-gray-300' : ''} ${
                        active ? 'bg-[#44160D] text-white' : 'bg-white text-gray-500'
                    }">${s.label}</span>
                `;
            }).join('')}
        </div>
    `;
}

export function openImageModal(url, title = 'Vista previa') {
    let modal = document.getElementById('image-modal');

    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'image-modal';
        modal.className = 'hidden fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4';
        modal.innerHTML = `
            <div class="bg-white rounded-md max-w-lg w-full overflow-hidden shadow-xl border border-gray-300">
                <div class="bg-[#44160D] text-white px-3.5 py-2 flex justify-between items-center">
                    <span id="modal-img-title" class="text-xs font-bold truncate"></span>
                    <button type="button" id="close-img-modal" class="text-[#D69C52] hover:text-white font-bold ml-3">✕</button>
                </div>
                <div class="p-4 bg-white flex items-center justify-center">
                    <img id="modal-img-src" src="" class="max-h-[70vh] object-contain rounded">
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.onclick = (e) => {
            if (e.target === modal) modal.classList.add('hidden');
        };
        modal.querySelector('#close-img-modal').onclick = () => modal.classList.add('hidden');
    }

    const imgEl = modal.querySelector('#modal-img-src') || modal.querySelector('img');
    const titleEl = modal.querySelector('#modal-img-title');

    if (imgEl) imgEl.src = url || PLACEHOLDER_IMG;
    if (titleEl) titleEl.textContent = title;

    modal.classList.remove('hidden');
}

export function downloadExcelTemplate(filename, sheetName, sampleRows) {
    if (typeof XLSX === 'undefined') {
        alert('La librería Excel aún está cargando. Intenta de nuevo en un segundo.');
        return;
    }
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename);
}

export function parseSpreadsheetFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array' });
                const firstSheet = wb.Sheets[wb.SheetNames[0]];
                const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

                const normalized = rawRows.map(row => {
                    const clean = {};
                    Object.keys(row).forEach(k => {
                        const nk = k.toString().trim().toLowerCase()
                            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                            .replace(/\s+/g, '_');
                        clean[nk] = typeof row[k] === 'string' ? row[k].trim() : row[k];
                    });
                    return clean;
                });
                resolve(normalized);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.readAsArrayBuffer(file);
    });
}

// Reporte PDF Compacto de 1 sola hoja cuando los ítems caben
export function openPrintableReport({ title, docCode, subtitle = '', metaPairs = [], tableHeaders = [], tableRows = [], footerHtml = '', showSignatures = false }) {
    const win = window.open('', '_blank', 'width=980,height=780');
    const now = new Date().toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' });
    const brandSvg = getBrandLogoSVG({ darkBg: false, width: 150 });

    win.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>${docCode} - Estilo Carpintero</title>
            <style>
                @page { size: letter portrait; margin: 8mm 10mm; }
                * { box-sizing: border-box; font-family: 'Inter', Arial, Helvetica, sans-serif; }
                body { margin: 0; padding: 10px 14px; color: #1F2937; font-size: 11px; background: #fff; }
                .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #44160D; padding-bottom: 6px; margin-bottom: 9px; }
                .doc-info { text-align: right; }
                .doc-type { font-size: 10px; font-weight: 800; text-transform: uppercase; color: #44160D; letter-spacing: 0.5px; }
                .doc-code { font-size: 18px; font-weight: 800; color: #111827; font-family: monospace; margin-top: 1px; }
                .doc-sub { font-size: 10px; color: #6B7280; margin-top: 1px; }
                .meta-box { display: grid; grid-template-columns: repeat(2, 1fr); gap: 3px 20px; background: #FDFBF7; border: 1px solid #E2D7CD; border-left: 3.5px solid #D69C52; padding: 6px 11px; border-radius: 3px; margin-bottom: 9px; }
                .meta-item { display: flex; justify-content: space-between; font-size: 10.5px; border-bottom: 1px dashed #EDE5DD; padding-bottom: 2px; }
                .meta-label { font-weight: 700; color: #44160D; }
                .meta-val { color: #111827; font-weight: 600; }
                table { width: 100%; border-collapse: collapse; margin-top: 2px; }
                th { text-align: left; font-size: 9px; text-transform: uppercase; color: #44160D; border-bottom: 1.5px solid #44160D; padding: 4px 5px; background: #FAF6F1; }
                td { padding: 3.5px 5px; border-bottom: 1px solid #E5E7EB; font-size: 10px; vertical-align: middle; line-height: 1.2; }
                tr { page-break-inside: avoid; }
                .text-right { text-align: right; white-space: nowrap; }
                .text-center { text-align: center; }
                .bold { font-weight: 700; }
                .mono { font-family: monospace; font-weight: 700; color: #44160D; white-space: nowrap; }
                .prod-img { width: 23px; height: 23px; object-fit: contain; border: 1px solid #E5E7EB; border-radius: 2px; background: #fff; display: block; }
                .footer-area { margin-top: 9px; display: flex; justify-content: flex-end; page-break-inside: avoid; }
                .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; margin-top: 28px; text-align: center; page-break-inside: avoid; }
                .sig-line { border-top: 1px solid #374151; padding-top: 4px; font-size: 10px; font-weight: 700; color: #374151; }
                .print-footer { margin-top: 9px; padding-top: 4px; border-top: 1px solid #E5E7EB; display: flex; justify-content: space-between; font-size: 9px; color: #9CA3AF; }
                .no-print { background: #44160D; color: #fff; border: none; padding: 7px 14px; border-radius: 4px; font-weight: 700; cursor: pointer; margin-bottom: 10px; font-size: 11px; }
                @media print { .no-print { display: none; } body { padding: 0; } }
            </style>
        </head>
        <body>
            <button class="no-print" onclick="window.print()">Imprimir / Guardar PDF</button>
            <div class="header">
                <div>${brandSvg}</div>
                <div class="doc-info">
                    <div class="doc-type">${title}</div>
                    <div class="doc-code">${docCode}</div>
                    ${subtitle ? `<div class="doc-sub">${subtitle}</div>` : ''}
                </div>
            </div>

            ${metaPairs.length ? `
                <div class="meta-box">
                    ${metaPairs.map(m => `
                        <div class="meta-item">
                            <span class="meta-label">${m.label}:</span>
                            <span class="meta-val">${m.value}</span>
                        </div>
                    `).join('')}
                </div>
            ` : ''}

            <table>
                <thead><tr>${tableHeaders.join('')}</tr></thead>
                <tbody>${tableRows.join('')}</tbody>
            </table>

            ${footerHtml ? `<div class="footer-area">${footerHtml}</div>` : ''}

            ${showSignatures ? `
                <div class="signatures">
                    <div class="sig-line">Entregado por (Almacén General)</div>
                    <div class="sig-line">Transportado / Despachado por</div>
                    <div class="sig-line">Recibido Conforme (Almacén Tienda)</div>
                </div>
            ` : ''}

            <div class="print-footer">
                <span>Estilo Carpintero — Tu Punto Maderero</span>
                <span>Generado: ${now}</span>
            </div>
            <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
        </body>
        </html>
    `);
    win.document.close();
}
// Autocompletado interactivo tipo Odoo para líneas de productos
export function attachProductAutocomplete(inputEl, products, onSelect) {
    if (!inputEl) return;

    let dropdown = null;
    let activeIdx = 0;
    let currentMatches = [];

    const closeDropdown = () => {
        if (dropdown) {
            dropdown.remove();
            dropdown = null;
        }
    };

    const selectItem = (prod) => {
        inputEl.value = `[${prod.codigo}] ${prod.descripcion}`;
        closeDropdown();
        onSelect(prod);
    };

    const renderDropdown = () => {
        const q = inputEl.value.trim().toLowerCase();
        // Si el texto coincide exactamente con el producto ya elegido, muestra toda la lista al hacer clic
        const isExactSelected = products.some(p => `[${p.codigo}] ${p.descripcion}`.toLowerCase() === q);

        currentMatches = (!q || isExactSelected)
            ? products.slice(0, 12)
            : products.filter(p =>
                p.codigo.toLowerCase().includes(q) ||
                p.descripcion.toLowerCase().includes(q)
            ).slice(0, 12);

        activeIdx = 0;

        if (!dropdown) {
            dropdown = document.createElement('div');
            dropdown.className = 'fixed z-50 bg-white border border-gray-300 rounded-xs shadow-xl max-h-64 overflow-y-auto text-xs';
            document.body.appendChild(dropdown);
        }

        const rect = inputEl.getBoundingClientRect();
        dropdown.style.left = `${rect.left}px`;
        dropdown.style.top = `${rect.bottom + 2}px`;
        dropdown.style.width = `${Math.max(rect.width, 420)}px`;

        if (!currentMatches.length) {
            dropdown.innerHTML = `<div class="px-3 py-2 text-gray-400 italic">Sin coincidencias para "${inputEl.value}"</div>`;
            return;
        }

        dropdown.innerHTML = currentMatches.map((p, idx) => `
            <div data-idx="${idx}" class="ac-opt px-3 py-1.5 cursor-pointer flex items-center justify-between gap-2 border-b border-gray-100 last:border-0 ${
                idx === activeIdx ? 'bg-gray-200/80 text-gray-900 font-semibold' : 'text-gray-700 hover:bg-gray-100'
            }">
                <span class="truncate"><strong class="font-mono text-[#44160D]">[${p.codigo}]</strong> ${p.descripcion}</span>
                <span class="text-[10px] text-gray-400 shrink-0">Disp: ${formatQty(p.stock_general)}</span>
            </div>
        `).join('');

        dropdown.querySelectorAll('.ac-opt').forEach(opt => {
            opt.onmousedown = (e) => {
                e.preventDefault();
                selectItem(currentMatches[parseInt(opt.dataset.idx)]);
            };
        });
    };

    const highlightOption = () => {
        if (!dropdown) return;
        dropdown.querySelectorAll('.ac-opt').forEach((opt, idx) => {
            if (idx === activeIdx) {
                opt.className = 'ac-opt px-3 py-1.5 cursor-pointer flex items-center justify-between gap-2 border-b border-gray-100 last:border-0 bg-gray-200/80 text-gray-900 font-semibold';
                opt.scrollIntoView({ block: 'nearest' });
            } else {
                opt.className = 'ac-opt px-3 py-1.5 cursor-pointer flex items-center justify-between gap-2 border-b border-gray-100 last:border-0 text-gray-700 hover:bg-gray-100';
            }
        });
    };

    inputEl.addEventListener('focus', () => {
        inputEl.select();
        renderDropdown();
    });
    inputEl.addEventListener('input', renderDropdown);
    inputEl.addEventListener('blur', () => setTimeout(closeDropdown, 140));

    inputEl.addEventListener('keydown', (e) => {
        if (!dropdown || !currentMatches.length) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeIdx = (activeIdx + 1) % currentMatches.length;
            highlightOption();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeIdx = (activeIdx - 1 + currentMatches.length) % currentMatches.length;
            highlightOption();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            selectItem(currentMatches[activeIdx]);
        } else if (e.key === 'Escape') {
            closeDropdown();
        }
    });
}