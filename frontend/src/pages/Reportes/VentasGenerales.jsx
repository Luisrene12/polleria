import { useState, useEffect, useMemo } from 'react';
import { getDashboardData, getVentasPorProducto, getVentasPorCajero } from '../../services/reporteService';
import { eliminarVenta, editarVenta } from '../../services/ventaService';
import { useAuth } from '../../context/AuthContext';
import { 
    getWhatsAppConfig, 
    formatWhatsAppNumber, 
    uploadPDFReport, 
    shareOrOpenWhatsApp,
    sendPDFReportBot,
    sendBackupWhatsAppBot
} from '../../services/whatsappService';
import { toast } from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function VentasGenerales() {
    const { user, tienePermiso } = useAuth();
    const esAdmin = user?.rol === 'admin' || user?.rol === 'super_admin';

    // Tabs activas: 'generales' | 'productos' | 'cajeros'
    const [activeTab, setActiveTab] = useState('generales');

    // Estado para filtro de período
    const [filtroActivo, setFiltroActivo] = useState('hoy');
    const [fechaInicio, setFechaInicio] = useState('');
    const [fechaFin, setFechaFin] = useState('');
    const [loading, setLoading] = useState(true);

    // Filtros locales para la tabla de ventas generales
    const [searchTerm, setSearchTerm] = useState('');
    const [metodoFilter, setMetodoFilter] = useState('todos');

    // Filtros locales para la pestaña de Movimientos de Caja
    const [movSearch, setMovSearch] = useState('');
    const [movTipoFilter, setMovTipoFilter] = useState('todos');

    // Datos generales
    const [stats, setStats] = useState({ 
        hoy: 0, 
        totalEfectivo: 0, 
        totalQR: 0, 
        totalIngresosCaja: 0,
        totalEgresosCaja: 0,
        efectivoNetoCaja: 0,
        movimientosCaja: [],
        ventasTotales: 0, 
        historial: [] 
    });

    // Datos de productos y cajeros
    const [productosData, setProductosData] = useState([]);
    const [cajerosData, setCajerosData] = useState([]);

    // Modal de detalle de ticket
    const [ticketDetalle, setTicketDetalle] = useState(null);
    const [waConfig, setWaConfig] = useState({ telefono: '63583775', codigo_pais: '591' });

    const getToday = () => {
        const d = new Date();
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().split('T')[0];
    };

    const getYesterday = () => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().split('T')[0];
    };

    // Cargar datos según la pestaña y fechas
    const fetchTodosLosDatos = async (inicio, fin) => {
        setLoading(true);
        try {
            const [dashboardRes, prodsRes, cajerosRes] = await Promise.all([
                getDashboardData(inicio, fin),
                getVentasPorProducto(inicio, fin).catch(() => []),
                getVentasPorCajero(inicio, fin).catch(() => [])
            ]);

            if (dashboardRes) {
                const ef = Number(dashboardRes.totalEfectivo) || 0;
                const ing = Number(dashboardRes.totalIngresosCaja) || 0;
                const egr = Number(dashboardRes.totalEgresosCaja) || 0;
                setStats({
                    hoy: Number(dashboardRes.hoy) || 0,
                    totalEfectivo: ef,
                    totalQR: Number(dashboardRes.totalQR) || 0,
                    totalIngresosCaja: ing,
                    totalEgresosCaja: egr,
                    efectivoNetoCaja: dashboardRes.efectivoNetoCaja !== undefined ? Number(dashboardRes.efectivoNetoCaja) : (ef + ing - egr),
                    movimientosCaja: Array.isArray(dashboardRes.movimientosCaja) ? dashboardRes.movimientosCaja : [],
                    ventasTotales: Number(dashboardRes.ventasTotales) || 0,
                    historial: Array.isArray(dashboardRes.historial) ? dashboardRes.historial : []
                });
            }

            if (Array.isArray(prodsRes)) setProductosData(prodsRes);
            if (Array.isArray(cajerosRes)) setCajerosData(cajerosRes);

        } catch (error) {
            console.error("Error fetching report data:", error);
            toast.error("Error al cargar los reportes");
        } finally {
            setLoading(false);
        }
    };

    const handleFiltroRapido = (tipo) => {
        setFiltroActivo(tipo);
        let inicio = getToday();
        let fin = getToday();

        if (tipo === 'hoy') {
            inicio = getToday();
            fin = getToday();
        } else if (tipo === 'ayer') {
            inicio = getYesterday();
            fin = getYesterday();
        }

        setFechaInicio(inicio);
        setFechaFin(fin);
        fetchTodosLosDatos(inicio, fin);
    };

    const handleFiltroPersonalizado = (e) => {
        if (e) e.preventDefault();
        if (!fechaInicio || !fechaFin) {
            toast.error('Selecciona fecha de inicio y fin');
            return;
        }
        if (fechaInicio > fechaFin) {
            toast.error('La fecha de inicio no puede ser posterior a la fecha fin');
            return;
        }
        setFiltroActivo('custom');
        fetchTodosLosDatos(fechaInicio, fechaFin);
    };

    useEffect(() => {
        handleFiltroRapido('hoy');
    }, []);

    // Operaciones administrativas
    const handleEliminar = async (id) => {
        if (!window.confirm('¿Estás seguro de ELIMINAR esta venta? El stock se devolverá automáticamente.')) return;
        try {
            await eliminarVenta(id);
            toast.success('Venta eliminada correctamente');
            fetchTodosLosDatos(fechaInicio, fechaFin);
        } catch (error) {
            toast.error('Error al eliminar venta');
        }
    };

    const [ventaEditando, setVentaEditando] = useState(null);
    const [editForm, setEditForm] = useState({ cliente: '', metodo_pago: 'efectivo', items: [] });
    const [guardandoEdicion, setGuardandoEdicion] = useState(false);

    const handleEditar = (venta) => {
        setVentaEditando(venta);
        setEditForm({
            cliente: venta.cliente || 'Cliente Mostrador',
            metodo_pago: venta.metodo_pago || 'efectivo',
            items: Array.isArray(venta.detalles) ? venta.detalles.map(d => ({ ...d })) : [],
        });
    };

    const handleCambiarCantidadItem = (index, delta) => {
        setEditForm(prev => ({
            ...prev,
            items: prev.items.map((it, idx) => {
                if (idx !== index) return it;
                const nueva = Math.max(1, Number(it.cantidad) + delta);
                return { ...it, cantidad: nueva };
            })
        }));
    };

    const handleQuitarItem = (index) => {
        setEditForm(prev => {
            if (prev.items.length <= 1) {
                toast.error('La venta debe tener al menos un producto (o elimínala)');
                return prev;
            }
            return { ...prev, items: prev.items.filter((_, idx) => idx !== index) };
        });
    };

    const handleGuardarEdicion = async (e) => {
        e.preventDefault();
        if (!ventaEditando) return;
        setGuardandoEdicion(true);
        try {
            const payload = {
                cliente: editForm.cliente,
                metodo_pago: editForm.metodo_pago,
            };
            if (editForm.items.length > 0) {
                payload.items = editForm.items.map(it => ({
                    producto_id: it.producto_id,
                    cantidad: Number(it.cantidad),
                }));
            }
            const res = await editarVenta(ventaEditando.nota, payload);
            toast.success(res.message || 'Venta actualizada y stock ajustado');
            setVentaEditando(null);
            fetchTodosLosDatos(fechaInicio, fechaFin);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error al actualizar venta');
        } finally {
            setGuardandoEdicion(false);
        }
    };

    const [enviandoBackup, setEnviandoBackup] = useState(false);

    const handleEnviarBackupWhatsApp = async () => {
        if (enviandoBackup) return;
        setEnviandoBackup(true);
        const toastId = toast.loading('Generando y enviando backup a WhatsApp...');
        try {
            const res = await sendBackupWhatsAppBot();
            if (res.data?.success) {
                toast.success(res.data.message || 'Backup enviado a WhatsApp', { id: toastId });
            } else {
                toast.error(res.data?.message || 'No se pudo enviar el backup', { id: toastId });
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Error al enviar backup por WhatsApp. Verifica el QR.', { id: toastId });
        } finally {
            setEnviandoBackup(false);
        }
    };

    // Imprimir Reporte en formato A4 / PDF
    const handlePrintReport = () => {
        const style = document.createElement('style');
        style.id = 'reporte-print-style';
        style.innerHTML = `
            @media print {
                @page {
                    size: A4 portrait !important;
                    margin: 12mm 10mm !important;
                }
                html, body {
                    width: 100% !important;
                    max-width: 100% !important;
                    background: #ffffff !important;
                    color: #0f172a !important;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
                }
                nav, header, footer, button, .no-print {
                    display: none !important;
                }
                #ticket-impresion {
                    display: none !important;
                }
                #reporte-impresion {
                    display: block !important;
                    width: 100% !important;
                }
            }
        `;
        document.head.appendChild(style);
        window.print();
        setTimeout(() => {
            const s = document.getElementById('reporte-print-style');
            if (s) s.remove();
        }, 1200);
    };

    // ─── Helpers de formateo para el reporte ─────────────────────────────────
    const extraerHora = (f) => {
        if (!f) return '—';
        if (f.includes(' ')) {
            const parts = f.split(' ');
            if (parts[1]) return parts[1].substring(0, 5);
        }
        if (f.includes('T')) {
            const parts = f.split('T');
            if (parts[1]) return parts[1].substring(0, 5);
        }
        return f;
    };

    const formatearMetodo = (v) => {
        if (v.metodo_pago === 'mixto') {
            const ef = Math.round(Number(v.monto_efectivo || 0));
            const qr = Math.round(Number(v.monto_tarjeta || 0));
            return `MIXTO (E:${ef}/Q:${qr})`;
        }
        if (v.metodo_pago === 'efectivo') {
            return 'EFECTIVO';
        }
        if (v.metodo_pago === 'qr' || v.metodo_pago === 'tarjeta') {
            return 'QR';
        }
        return (v.metodo_pago || 'EFECTIVO').toUpperCase();
    };

    // ─── Generador de PDF con jsPDF (Diseño Oficial de la Imagen) ──────────────
    const generarPDF = () => {
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();

        const now = new Date();
        const fechaBol = now.toLocaleDateString('es-BO', { timeZone: 'America/La_Paz' });
        const horaBol = now.toLocaleTimeString('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit' });

        // 1. Título Centrado
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(0, 0, 0);
        const nombreNegocio = (user?.negocio?.nombre_comercial || user?.negocio?.nombre || 'POLLER\u00CDA "EL POLL\u00D3N"').toUpperCase();
        doc.text(nombreNegocio, pageW / 2, 22, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(13);
        doc.text('REPORTE DETALLADO DE VENTAS DIARIAS', pageW / 2, 29, { align: 'center' });

        // 2. Fecha, Hora y Usuario / Cajero
        doc.setFontSize(9.5);
        doc.text(`Fecha: ${fechaBol} | Hora: ${horaBol} (Bolivia)`, 14, 39);
        doc.setFont('helvetica', 'bold');
        doc.text(`Usuario / Cajero: ${user?.nombre || user?.username || 'Administrador'}`, 14, 45);

        // 3. Resumen de Caja
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('RESUMEN DE CAJA:', 14, 53);
        const textWidth = doc.getTextWidth('RESUMEN DE CAJA:');
        doc.setLineWidth(0.3);
        doc.line(14, 54, 14 + textWidth, 54);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(`Total Ventas: Bs. ${Number(stats.hoy || 0).toFixed(2)}`, 14, 60);
        doc.text(`Total Efectivo (Ventas): Bs. ${Number(stats.totalEfectivo || 0).toFixed(2)}`, 14, 66);
        doc.text(`Total QR: Bs. ${Number(stats.totalQR || 0).toFixed(2)}`, 14, 72);
        doc.text(`(+) Ingresos Extra Caja: Bs. ${Number(stats.totalIngresosCaja || 0).toFixed(2)}`, 110, 60);
        doc.text(`(-) Retiros / Gastos Caja: Bs. ${Number(stats.totalEgresosCaja || 0).toFixed(2)}`, 110, 66);
        doc.setFont('helvetica', 'bold');
        doc.text(`Efectivo Neto en Caja: Bs. ${Number(stats.efectivoNetoCaja || 0).toFixed(2)}`, 110, 72);

        // 4. Detalle de Ventas
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.text('DETALLE DE VENTAS', 14, 82);

        // 5. Tabla de Ventas idéntica a la imagen
        const filas = historialFiltrado.map(v => [
            (v.numero_ticket || v.nota) ? (v.numero_ticket || v.nota).toString() : '—',
            extraerHora(v.fecha),
            v.cliente || 'Cliente Mostrador',
            formatearMetodo(v),
            v.vendedor || 'Administrador',
            `Bs. ${Number(v.total).toFixed(2)}`
        ]);

        autoTable(doc, {
            startY: 86,
            head: [['Ticket', 'Hora', 'Cliente', 'M\u00E9todo', 'Vendedor', 'Total']],
            body: filas,
            theme: 'plain',
            headStyles: {
                fillColor: [243, 244, 246],
                textColor: [0, 0, 0],
                fontStyle: 'bold',
                fontSize: 9,
                lineColor: [229, 231, 235],
                lineWidth: { top: 0.4, bottom: 0.4 },
                cellPadding: 2.5
            },
            bodyStyles: {
                textColor: [0, 0, 0],
                fontSize: 9,
                lineColor: [229, 231, 235],
                lineWidth: { bottom: 0.3 },
                cellPadding: 2.5
            },
            columnStyles: {
                0: { cellWidth: 20 },
                1: { cellWidth: 22 },
                2: { cellWidth: 55 },
                3: { cellWidth: 42 },
                4: { cellWidth: 35 },
                5: { cellWidth: 20, halign: 'right' }
            }
        });

        // 6. Movimientos de Caja (Ingresos / Retiros) en el PDF
        if (Array.isArray(stats.movimientosCaja) && stats.movimientosCaja.length > 0) {
            const afterVentasY = (doc.lastAutoTable?.finalY || 120) + 10;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.text('MOVIMIENTOS DE CAJA (INGRESOS / RETIROS)', 14, afterVentasY);

            const filasMov = stats.movimientosCaja.map(m => [
                extraerHora(m.fecha),
                m.tipo === 'ingreso' ? 'INGRESO (+)' : 'RETIRO (-)',
                m.motivo || '—',
                m.usuario || 'Usuario',
                `${m.tipo === 'ingreso' ? '+' : '-'} Bs. ${Number(m.monto || 0).toFixed(2)}`
            ]);

            autoTable(doc, {
                startY: afterVentasY + 4,
                head: [['Hora', 'Tipo', 'Motivo / Descripci\u00F3n', 'Usuario', 'Monto']],
                body: filasMov,
                theme: 'plain',
                headStyles: {
                    fillColor: [243, 244, 246],
                    textColor: [0, 0, 0],
                    fontStyle: 'bold',
                    fontSize: 9,
                    lineColor: [229, 231, 235],
                    lineWidth: { top: 0.4, bottom: 0.4 },
                    cellPadding: 2.5
                },
                bodyStyles: {
                    textColor: [0, 0, 0],
                    fontSize: 9,
                    lineColor: [229, 231, 235],
                    lineWidth: { bottom: 0.3 },
                    cellPadding: 2.5
                },
                columnStyles: {
                    0: { cellWidth: 22 },
                    1: { cellWidth: 28 },
                    2: { cellWidth: 74 },
                    3: { cellWidth: 35 },
                    4: { cellWidth: 28, halign: 'right' }
                }
            });
        }

        return doc;
    };

    // ─── Descargar PDF ─────────────────────────────────────────────────────────
    const handleDescargarPDF = () => {
        try {
            const doc = generarPDF();
            const filename = `Reporte_ElPollon_${fechaInicio}${fechaFin !== fechaInicio ? '_al_' + fechaFin : ''}.pdf`;
            doc.save(filename);
            toast.success('PDF descargado correctamente');
        } catch (err) {
            console.error('Error al generar PDF:', err);
            toast.error('Error al generar el PDF');
        }
    };

    // ─── Enviar Reporte PDF por WhatsApp DIRECTO (Sin abrir navegador) ─────────
    const handleWhatsAppPDF = async () => {
        const toastId = toast.loading('Generando y enviando reporte PDF directo por WhatsApp...');
        try {
            const doc = generarPDF();
            const label = filtroActivo === 'hoy' ? `Hoy (${fechaInicio})` : filtroActivo === 'ayer' ? `Ayer (${fechaInicio})` : `${fechaInicio} al ${fechaFin}`;
            const filename = `Reporte_ElPollon_${fechaInicio}${fechaFin !== fechaInicio ? '_al_' + fechaFin : ''}.pdf`;

            const pdfBase64 = doc.output('datauristring');

            // Preparar mensaje de resumen oficial
            const total   = Number(stats.hoy || 0).toFixed(2);
            const ef      = Number(stats.totalEfectivo || 0).toFixed(2);
            const qr      = Number(stats.totalQR || 0).toFixed(2);
            const tickets = stats.ventasTotales || stats.historial?.length || 0;

            let caption = `🍗 *POLLERÍA "EL POLLÓN" — REPORTE OFICIAL*\n`;
            caption += `📅 *Período:* ${label}\n`;
            caption += `━━━━━━━━━━━━━━━━━━━━━\n`;
            caption += `💰 *Total Recaudado:* Bs. ${total}\n`;
            caption += `💵 *Efectivo:*        Bs. ${ef}\n`;
            caption += `📱 *QR / Digital:*   Bs. ${qr}\n`;
            caption += `🧾 *Tickets:*         ${tickets} pedidos\n`;
            caption += `━━━━━━━━━━━━━━━━━━━━━\n`;
            caption += `👤 *Por:* ${user?.nombre || 'Administración'}\n`;
            caption += `_Sistema POS El Pollón_`;

            // Intentar envío DIRECTO a través del bot conectado en el sistema (Solo el archivo PDF con su nombre, sin detalle en texto)
            try {
                const res = await sendPDFReportBot({
                    pdf_base64: pdfBase64,
                    filename: filename,
                    caption: '' // Sin detalle en texto: la información va exclusivamente dentro del archivo PDF
                });

                toast.dismiss(toastId);
                if (res.data?.success) {
                    toast.success('✅ ¡Reporte PDF enviado directamente al WhatsApp del dueño!', { duration: 6000 });
                    return;
                }
            } catch (botErr) {
                console.warn('Bot de WhatsApp no respondió, usando fallback:', botErr);
            }

            // Fallback si el bot aún no está vinculado con QR
            let targetPhone = waConfig.telefono || '63583775';
            let targetCode = waConfig.codigo_pais || '591';
            const cleanPhone = formatWhatsAppNumber(targetPhone, targetCode);

            toast.dismiss(toastId);
            toast('⚠️ WhatsApp no está vinculado por QR en el sistema. Abre el menú WHATSAPP para vincularlo. Abriendo chat web...', { icon: '📲', duration: 6000 });

            const fallbackUrl = cleanPhone
                ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(caption)}`
                : `https://api.whatsapp.com/send?text=${encodeURIComponent(caption)}`;
            window.open(fallbackUrl, '_blank');

        } catch (err) {
            toast.dismiss(toastId);
            console.error('Error al generar PDF para WhatsApp:', err);
            toast.error('Error al generar el PDF del reporte');
        }
    };

    // Imprimir ticket térmico individual (80mm)
    const handleImprimirTicketIndividual = (ticket) => {
        if (!ticket) return;
        const style = document.createElement('style');
        style.id = 'ticket-print-style';
        style.innerHTML = `
            @media print {
                @page {
                    size: 80mm auto !important;
                    margin: 0 !important;
                }
                html, body {
                    width: 80mm !important;
                    max-width: 80mm !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    background: #ffffff !important;
                    color: #000000 !important;
                    font-family: 'Courier New', Courier, monospace !important;
                }
                nav, header, footer, button, .no-print, #reporte-impresion {
                    display: none !important;
                }
                #ticket-individual-impresion {
                    display: block !important;
                    width: 80mm !important;
                    padding: 4mm !important;
                }
            }
        `;
        document.head.appendChild(style);
        window.print();
        setTimeout(() => {
            const s = document.getElementById('ticket-print-style');
            if (s) s.remove();
        }, 1200);
    };

    // Filtrar historial de ventas generales
    const historialFiltrado = useMemo(() => {
        return (stats.historial || []).filter(item => {
            const matchesSearch = 
                (item.cliente || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (item.nota || '').toString().includes(searchTerm) ||
                (item.productos || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (item.vendedor || '').toLowerCase().includes(searchTerm.toLowerCase());
            
            const matchesMetodo = metodoFilter === 'todos' || item.metodo_pago === metodoFilter;
            return matchesSearch && matchesMetodo;
        });
    }, [stats.historial, searchTerm, metodoFilter]);

    // Función universal para exportar a CSV con detalle exacto de pagos mixtos
    const exportarCSV = (tipo) => {
        let csvContent = "data:text/csv;charset=utf-8,\uFEFF"; // BOM para acentos en Excel
        let filename = `Reporte_${tipo}_${fechaInicio}_${fechaFin}.csv`;

        if (tipo === 'ventas_generales') {
            csvContent += "N° Ticket;Fecha;Cliente;Platos;Vendedor;Metodo de Pago;Efectivo;QR;Monto Total\n";
            historialFiltrado.forEach(row => {
                const platosClean = (row.productos || '').replace(/;/g, ',');
                const ef = Number(row.monto_efectivo || (row.metodo_pago === 'efectivo' ? row.total : 0)).toFixed(2);
                const qr = Number(row.monto_tarjeta || (row.metodo_pago === 'qr' ? row.total : 0)).toFixed(2);
                let metodo = row.metodo_pago;
                if (metodo === 'mixto') {
                    metodo = `Mixto (Ef: Bs. ${ef} | QR: Bs. ${qr})`;
                }
                csvContent += `${row.nota};"${row.fecha}";"${row.cliente}";"${platosClean}";"${row.vendedor}";"${metodo}";${ef};${qr};${Number(row.total).toFixed(2)}\n`;
            });
        } else if (tipo === 'productos') {
            csvContent += "Producto;Cantidad Vendida;Ingreso Total\n";
            productosData.forEach(row => {
                csvContent += `"${row.producto || row.nombre}";${row.cantidad_total || row.cantidad};${Number(row.ingreso_total || row.subtotal || 0).toFixed(2)}\n`;
            });
        } else if (tipo === 'cajeros') {
            csvContent += "Cajero;Total Ventas;Total Efectivo;Total QR;Monto Recaudado\n";
            cajerosData.forEach(row => {
                csvContent += `"${row.cajero}";${row.total_ventas};${Number(row.total_efectivo).toFixed(2)};${Number(row.total_qr).toFixed(2)};${Number(row.monto_total).toFixed(2)}\n`;
            });
        }

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(`Reporte ${tipo} exportado a CSV`);
    };

    return (
        <div className="bg-transparent min-h-screen p-4 sm:p-6 lg:p-8 relative z-10 space-y-6 max-w-[1800px] mx-auto">
            
            {/* Header no-print */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-5 border-b border-[#212631] no-print">
                <div className="flex items-center gap-3.5">
                    <div className="bg-gradient-to-tr from-orange-500 via-orange-500 to-amber-500 p-3 rounded-2xl shadow-lg shadow-orange-500/30 border border-orange-400/20">
                        <span className="text-2xl text-white">📊</span>
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
                            Centro de Reportes & Auditoría
                            <span className="text-[10px] bg-orange-500/20 border border-orange-500/40 text-orange-400 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                                Pro
                            </span>
                        </h1>
                        <p className="text-amber-400 font-bold text-xs uppercase tracking-widest mt-0.5">
                            Historial Oficial, Desglose de Pagos Mixtos y Arqueo
                        </p>
                    </div>
                </div>

                {/* Botones de Acción */}
                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        onClick={handleWhatsAppPDF}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-950/40 border border-emerald-400/30 active:scale-95"
                        title="Envía el reporte oficial en PDF directamente al WhatsApp configurado sin descargarlo en la computadora"
                    >
                        <span className="text-base">📱</span>
                        <span>Enviar a WhatsApp (PDF)</span>
                    </button>

                    {esAdmin && (
                        <button
                            onClick={handleEnviarBackupWhatsApp}
                            disabled={enviandoBackup}
                            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-indigo-950/40 border border-indigo-400/30 active:scale-95 disabled:opacity-50"
                            title="Genera un respaldo completo (.json) de ventas, productos, categorías y movimientos de caja y lo envía a WhatsApp"
                        >
                            <span className="text-base">💾</span>
                            <span>{enviandoBackup ? 'Enviando Backup...' : 'Backup a WhatsApp'}</span>
                        </button>
                    )}

                    <button
                        onClick={handleDescargarPDF}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-xs flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-orange-950/40 border border-orange-400/30 active:scale-95"
                        title="Descargar reporte oficial en formato PDF"
                    >
                        <span className="text-base">📄</span>
                        <span>Descargar PDF</span>
                    </button>

                    <button
                        onClick={() => exportarCSV(activeTab === 'generales' ? 'ventas_generales' : activeTab === 'productos' ? 'productos' : 'cajeros')}
                        className="px-3.5 py-2.5 rounded-xl bg-[#161a22] border border-zinc-700 hover:border-emerald-500/50 text-zinc-300 hover:text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                        title="Descargar datos en formato compatible con Excel"
                    >
                        <span>📥</span>
                        <span>Excel (CSV)</span>
                    </button>
                </div>
            </div>

            {/* BARRA DE FILTROS DE FECHA PROFESIONAL (Hoy, Ayer, Rango Personalizado) */}
            <div className="bg-[#12151b] border border-[#212631] rounded-2xl p-3 sm:p-4 shadow-xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3.5 no-print">
                {/* Botones Rápidos: Hoy y Ayer */}
                <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-400 mr-1 flex items-center gap-1">
                        <span>⚡</span>
                        <span>Período:</span>
                    </span>
                    <button
                        onClick={() => handleFiltroRapido('hoy')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
                            filtroActivo === 'hoy'
                                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-400 shadow-md shadow-orange-500/20'
                                : 'bg-[#181c24] text-zinc-400 hover:text-white border-zinc-800 hover:border-zinc-700'
                        }`}
                    >
                        <span>📅</span>
                        <span>Hoy</span>
                    </button>

                    <button
                        onClick={() => handleFiltroRapido('ayer')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
                            filtroActivo === 'ayer'
                                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-400 shadow-md shadow-orange-500/20'
                                : 'bg-[#181c24] text-zinc-400 hover:text-white border-zinc-800 hover:border-zinc-700'
                        }`}
                    >
                        <span>⏪</span>
                        <span>Ayer</span>
                    </button>
                </div>

                {/* Selector de Rango Personalizado: Desde y Hasta */}
                <form onSubmit={handleFiltroPersonalizado} className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="flex items-center gap-1.5 bg-[#181c24] border border-zinc-800 focus-within:border-orange-500/50 rounded-xl px-2.5 py-1.5 transition-all">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Desde:</span>
                        <input
                            type="date"
                            value={fechaInicio}
                            onChange={(e) => setFechaInicio(e.target.value)}
                            className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                        />
                    </div>

                    <div className="flex items-center gap-1.5 bg-[#181c24] border border-zinc-800 focus-within:border-orange-500/50 rounded-xl px-2.5 py-1.5 transition-all">
                        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Hasta:</span>
                        <input
                            type="date"
                            value={fechaFin}
                            onChange={(e) => setFechaFin(e.target.value)}
                            className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                        />
                    </div>

                    <button
                        type="submit"
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer border flex items-center gap-1.5 ${
                            filtroActivo === 'custom'
                                ? 'bg-orange-500 text-white border-orange-400 shadow-md shadow-orange-500/20'
                                : 'bg-[#1f2530] text-zinc-300 hover:text-white border-zinc-700 hover:border-orange-500/40'
                        }`}
                    >
                        <span>🔍</span>
                        <span>Filtrar Rango</span>
                    </button>
                </form>

                {/* Badge Informativo del Rango Actual */}
                <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#181c24] border border-zinc-800/80 text-[11px] text-zinc-400 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>Mostrando:</span>
                    <strong className="text-amber-400 font-bold">
                        {filtroActivo === 'hoy' ? `Hoy (${fechaInicio})` : filtroActivo === 'ayer' ? `Ayer (${fechaInicio})` : `${fechaInicio} ➜ ${fechaFin}`}
                    </strong>
                </div>
            </div>

            {/* Resumen Totalizador Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
                <div className="bg-[#12151b] backdrop-blur-xl p-4.5 rounded-2xl border border-orange-500/30 shadow-lg">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Monto Total Recaudado</p>
                    <h3 className="text-2xl sm:text-3xl font-[950] text-amber-400 tracking-tight">
                        Bs. {stats.hoy.toFixed(2)}
                    </h3>
                </div>
                <div className="bg-[#12151b] backdrop-blur-xl p-4.5 rounded-2xl border border-[#212631] shadow-lg">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Tickets Emitidos</p>
                    <h3 className="text-2xl sm:text-3xl font-[950] text-white tracking-tight">
                        {stats.ventasTotales} pedidos
                    </h3>
                </div>
                <div className="bg-[#12151b] backdrop-blur-xl p-4.5 rounded-2xl border border-emerald-500/20 shadow-lg">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Efectivo Total</p>
                    <h3 className="text-2xl sm:text-3xl font-[950] text-emerald-400 tracking-tight">
                        Bs. {stats.totalEfectivo.toFixed(2)}
                    </h3>
                </div>
                <div className="bg-[#12151b] backdrop-blur-xl p-4.5 rounded-2xl border border-blue-500/20 shadow-lg">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">Total QR / Bancos</p>
                    <h3 className="text-2xl sm:text-3xl font-[950] text-blue-400 tracking-tight">
                        Bs. {stats.totalQR.toFixed(2)}
                    </h3>
                </div>
            </div>

            {/* Resumen de Movimientos de Caja (Ingresos / Retiros / Efectivo Neto) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
                <div className="bg-[#12151b] backdrop-blur-xl p-4 rounded-2xl border border-emerald-500/20 shadow-lg flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">➕ Ingresos Extra Caja</p>
                        <h3 className="text-xl font-[950] text-emerald-400">+ Bs. {stats.totalIngresosCaja.toFixed(2)}</h3>
                    </div>
                    <span className="text-2xl opacity-70">📥</span>
                </div>
                <div className="bg-[#12151b] backdrop-blur-xl p-4 rounded-2xl border border-rose-500/20 shadow-lg flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-1">➖ Retiros / Gastos Caja</p>
                        <h3 className="text-xl font-[950] text-rose-400">- Bs. {stats.totalEgresosCaja.toFixed(2)}</h3>
                    </div>
                    <span className="text-2xl opacity-70">📤</span>
                </div>
                <div className="bg-[#12151b] backdrop-blur-xl p-4 rounded-2xl border border-amber-500/30 shadow-lg flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-1">💵 Efectivo Neto en Caja</p>
                        <h3 className="text-xl font-[950] text-amber-400">Bs. {stats.efectivoNetoCaja.toFixed(2)}</h3>
                    </div>
                    <span className="text-2xl opacity-80">💰</span>
                </div>
            </div>

            {/* Pestañas de Navegación de Reportes */}
            <div className="flex border-b border-[#212631] gap-2 no-print overflow-x-auto no-scrollbar">
                <button
                    onClick={() => setActiveTab('generales')}
                    className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                        activeTab === 'generales' 
                            ? 'border-orange-500 text-white' 
                            : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                >
                    <span>📑</span>
                    <span>Ventas Generales ({stats.historial.length})</span>
                </button>

                <button
                    onClick={() => setActiveTab('movimientos')}
                    className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                        activeTab === 'movimientos' 
                            ? 'border-orange-500 text-white' 
                            : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                >
                    <span>💵</span>
                    <span>Movimientos de Caja ({stats.movimientosCaja.length})</span>
                </button>

                <button
                    onClick={() => setActiveTab('productos')}
                    className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
                        activeTab === 'productos' 
                            ? 'border-orange-500 text-white' 
                            : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                >
                    <span>🍗</span>
                    <span>Ventas por Plato & Producto ({productosData.length})</span>
                </button>

                <button
                    onClick={() => setActiveTab('cajeros')}
                    className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
                        activeTab === 'cajeros' 
                            ? 'border-orange-500 text-white' 
                            : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                >
                    <span>👤</span>
                    <span>Arqueo y Ventas por Cajero ({cajerosData.length})</span>
                </button>
            </div>

            {/* TAB 1: VENTAS GENERALES */}
            {activeTab === 'generales' && (
                <div className="space-y-4 no-print">
                    {/* Búsqueda y Filtro de Método */}
                    <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-[#12151b] p-3 rounded-2xl border border-[#212631]">
                        <div className="relative w-full sm:w-80">
                            <span className="absolute left-3.5 top-2.5 text-zinc-500 text-xs">🔍</span>
                            <input
                                type="text"
                                placeholder="Buscar por cliente, N° ticket, plato..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 bg-[#101318] border border-zinc-700/60 rounded-xl text-xs font-semibold text-white placeholder-zinc-500 outline-none focus:border-orange-500"
                            />
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <span className="text-[10px] font-black uppercase text-zinc-400">Método:</span>
                            {['todos', 'efectivo', 'qr', 'mixto'].map(m => (
                                <button
                                    key={m}
                                    onClick={() => setMetodoFilter(m)}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer border ${
                                        metodoFilter === m
                                            ? 'bg-orange-500 text-white border-orange-400'
                                            : 'bg-[#101318] border-[#212631] text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    {m === 'mixto' ? '⚡ Mixto' : m === 'efectivo' ? '💵 Efectivo' : m === 'qr' ? '📱 QR' : 'Todos'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tabla de Ventas Generales */}
                    <div className="bg-[#12151b] backdrop-blur-xl rounded-2xl border border-[#212631] overflow-hidden shadow-2xl">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="bg-[#101318] text-zinc-400 uppercase tracking-widest font-black text-[10px] border-b border-[#212631]">
                                        <th className="p-3.5">N° Ticket</th>
                                        <th className="p-3.5">Fecha & Hora</th>
                                        <th className="p-3.5">Cliente</th>
                                        <th className="p-3.5">Detalle de Comanda</th>
                                        <th className="p-3.5">Cajero</th>
                                        <th className="p-3.5">Método de Pago</th>
                                        <th className="p-3.5 text-right">Monto</th>
                                        <th className="p-3.5 text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/60">
                                    {historialFiltrado.map(v => (
                                        <tr key={v.nota} className="hover:bg-orange-950/10 transition-colors">
                                            <td className="p-3.5 font-mono font-black text-amber-400">
                                                #{v.numero_ticket || v.nota}
                                                {v.numero_ticket && (
                                                    <span className="block text-[9px] text-zinc-500 font-semibold">ID #{v.nota}</span>
                                                )}
                                            </td>
                                            <td className="p-3.5 text-zinc-400">{v.fecha}</td>
                                            <td className="p-3.5 font-bold text-white">{v.cliente || 'Cliente Mostrador'}</td>
                                            <td className="p-3.5 text-zinc-300 max-w-sm truncate" title={v.productos}>
                                                {v.productos || '—'}
                                            </td>
                                            <td className="p-3.5 text-zinc-400">{v.vendedor || '—'}</td>
                                            
                                            {/* Columna Método de Pago con Desglose de Mixto */}
                                            <td className="p-3.5">
                                                {v.metodo_pago === 'mixto' ? (
                                                    <div className="flex flex-col gap-1">
                                                        <span className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                                            ⚡ Mixto
                                                        </span>
                                                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                                                            <span className="text-emerald-400 font-bold bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                                                💵 Ef: Bs. {Number(v.monto_efectivo || 0).toFixed(2)}
                                                            </span>
                                                            <span className="text-blue-400 font-bold bg-blue-950/40 px-1.5 py-0.5 rounded border border-blue-500/20">
                                                                📱 QR: Bs. {Number(v.monto_tarjeta || 0).toFixed(2)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ) : v.metodo_pago === 'efectivo' ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                                        💵 Efectivo
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                                        📱 QR Digital
                                                    </span>
                                                )}
                                            </td>

                                            <td className="p-3.5 text-right font-black text-amber-400 text-sm">
                                                Bs. {Number(v.total).toFixed(2)}
                                            </td>

                                            <td className="p-3.5 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        onClick={() => setTicketDetalle(v)}
                                                        className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-white border border-amber-500/40 rounded-lg text-[10px] font-black transition-all cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
                                                        title="Ver Detalle de Pedidos y Ticket"
                                                    >
                                                        <span>🧾</span>
                                                        <span>Detalles</span>
                                                    </button>
                                                    {tienePermiso('ventas.edit') && (
                                                        <button
                                                            onClick={() => handleEditar(v)}
                                                            className="px-2 py-1 bg-zinc-800 hover:bg-orange-500 text-zinc-300 hover:text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                                                            title="Editar cliente"
                                                        >
                                                            ✏️
                                                        </button>
                                                    )}
                                                    {tienePermiso('ventas.delete') && (
                                                        <button
                                                            onClick={() => handleEliminar(v.nota)}
                                                            className="px-2 py-1 bg-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                                                            title="Eliminar venta y devolver stock"
                                                        >
                                                            🗑️
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {historialFiltrado.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="p-12 text-center text-zinc-500 italic">
                                                No se encontraron tickets con los filtros seleccionados
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB MOVIMIENTOS DE CAJA — TABLA LIMPIA Y EJECUTIVA */}
            {activeTab === 'movimientos' && (() => {
                const allMovs = Array.isArray(stats.movimientosCaja) ? stats.movimientosCaja : [];
                const term = movSearch.trim().toLowerCase();
                const movsFiltrados = allMovs.filter(m => {
                    const matchTipo = movTipoFilter === 'todos' ? true : m.tipo === movTipoFilter;
                    const matchText = !term
                        || (m.motivo || '').toLowerCase().includes(term)
                        || (m.usuario || '').toLowerCase().includes(term)
                        || (m.comprobante_nro || '').toLowerCase().includes(term);
                    return matchTipo && matchText;
                });

                const cantIng = allMovs.filter(m => m.tipo === 'ingreso').length;
                const cantEgr = allMovs.filter(m => m.tipo === 'egreso').length;
                const subIng = movsFiltrados.filter(m => m.tipo === 'ingreso').reduce((acc, m) => acc + Number(m.monto || 0), 0);
                const subEgr = movsFiltrados.filter(m => m.tipo === 'egreso').reduce((acc, m) => acc + Number(m.monto || 0), 0);
                const subNeto = subIng - subEgr;

                const exportarMovsCSV = () => {
                    let csv = 'ID;Fecha y Hora;Tipo;Motivo;Responsable;Comprobante;Monto (Bs.)\n';
                    movsFiltrados.forEach(m => {
                        const fechaStr = m.fecha ? new Date(m.fecha).toLocaleString('es-BO') : '';
                        const tipoStr = m.tipo === 'ingreso' ? 'INGRESO' : 'RETIRO';
                        const montoStr = `${m.tipo === 'ingreso' ? '+' : '-'}${Number(m.monto || 0).toFixed(2)}`;
                        csv += `${m.id};"${fechaStr}";"${tipoStr}";"${(m.motivo || '').replace(/"/g, '""')}";"${m.usuario || 'Usuario'}";"${m.comprobante_nro || ''}";"${montoStr}"\n`;
                    });
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `movimientos_caja_${fechaInicio || 'hoy'}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success('CSV de movimientos descargado');
                };

                return (
                    <div className="bg-[#12151b] rounded-2xl border border-[#212631] overflow-hidden shadow-xl no-print">
                        {/* Barra superior: Título + Filtros + Exportar */}
                        <div className="p-4 border-b border-[#212631] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                                    <span>Movimientos de Caja</span>
                                    <span className="text-[10px] font-bold text-zinc-400 bg-[#181c26] border border-[#272d3b] px-2 py-0.5 rounded-md">
                                        {movsFiltrados.length}
                                    </span>
                                </h3>
                                <p className="text-xs text-zinc-400 mt-0.5">
                                    Entradas de cambio y retiros/gastos registrados en el período
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-full sm:w-64">
                                    <span className="absolute left-3 top-2 text-zinc-500 text-xs">🔍</span>
                                    <input
                                        type="text"
                                        placeholder="Buscar motivo, usuario..."
                                        value={movSearch}
                                        onChange={(e) => setMovSearch(e.target.value)}
                                        className="w-full pl-8 pr-3 py-1.5 bg-[#0e1117] border border-[#272d3b] rounded-lg text-xs text-white placeholder-zinc-500 outline-none focus:border-orange-500"
                                    />
                                </div>

                                <div className="flex items-center bg-[#0e1117] border border-[#272d3b] rounded-lg p-0.5">
                                    {[
                                        { id: 'todos', label: `Todos (${allMovs.length})` },
                                        { id: 'ingreso', label: `Ingresos (${cantIng})` },
                                        { id: 'egreso', label: `Retiros (${cantEgr})` },
                                    ].map(f => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setMovTipoFilter(f.id)}
                                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                                                movTipoFilter === f.id
                                                    ? 'bg-[#212631] text-white'
                                                    : 'text-zinc-400 hover:text-zinc-200'
                                            }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={exportarMovsCSV}
                                    disabled={movsFiltrados.length === 0}
                                    className="px-3 py-1.5 rounded-lg bg-[#181c26] hover:bg-[#222836] border border-[#272d3b] text-zinc-300 hover:text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-40 transition-colors"
                                >
                                    Exportar CSV
                                </button>
                            </div>
                        </div>

                        {/* Tabla Ejecutiva Compacta */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-[#0e1117] border-b border-[#212631] text-[10px] font-black uppercase tracking-widest text-zinc-400">
                                        <th className="py-3 px-4 w-16">#</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Fecha / Hora</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Tipo</th>
                                        <th className="py-3 px-4">Motivo / Descripción</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Responsable</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Comprobante</th>
                                        <th className="py-3 px-4 text-right whitespace-nowrap">Monto</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#1b202b] text-xs">
                                    {movsFiltrados.map((m) => {
                                        const esIngreso = m.tipo === 'ingreso';
                                        const fechaObj = m.fecha ? new Date(m.fecha) : null;
                                        const fechaStr = fechaObj
                                            ? fechaObj.toLocaleString('es-BO', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
                                            : '—';
                                        const inicial = (m.usuario || 'U').charAt(0).toUpperCase();

                                        return (
                                            <tr key={m.id} className="hover:bg-white/[0.025] transition-colors">
                                                <td className="py-3 px-4 font-mono text-zinc-500">#{m.id}</td>
                                                <td className="py-3 px-4 font-mono text-zinc-300 whitespace-nowrap">{fechaStr}</td>
                                                <td className="py-3 px-4 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${esIngreso ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${esIngreso ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                                                        {esIngreso ? 'Ingreso' : 'Retiro'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 font-semibold text-white">{m.motivo || '—'}</td>
                                                <td className="py-3 px-4 whitespace-nowrap">
                                                    <span className="inline-flex items-center gap-2 text-zinc-300">
                                                        <span className="w-5 h-5 rounded-full bg-[#1e2430] border border-[#2d3546] text-[10px] font-bold text-zinc-300 flex items-center justify-center">
                                                            {inicial}
                                                        </span>
                                                        {m.usuario || 'Usuario'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 font-mono text-zinc-400 whitespace-nowrap">
                                                    {m.comprobante_nro || '—'}
                                                </td>
                                                <td className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${esIngreso ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                    {esIngreso ? '+' : '-'} Bs. {Number(m.monto || 0).toFixed(2)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {movsFiltrados.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="py-12 text-center text-zinc-500 text-xs">
                                                No se encontraron movimientos de caja para este período.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                                {movsFiltrados.length > 0 && (
                                    <tfoot>
                                        <tr className="bg-[#0e1117] border-t border-[#212631] text-xs font-mono">
                                            <td colSpan={4} className="py-3 px-4 font-sans text-zinc-400 font-semibold">
                                                Totales del período ({movsFiltrados.length} {movsFiltrados.length === 1 ? 'movimiento' : 'movimientos'})
                                            </td>
                                            <td className="py-3 px-4 text-right text-emerald-400 font-bold whitespace-nowrap">
                                                + Bs. {subIng.toFixed(2)}
                                            </td>
                                            <td className="py-3 px-4 text-right text-rose-400 font-bold whitespace-nowrap">
                                                - Bs. {subEgr.toFixed(2)}
                                            </td>
                                            <td className={`py-3 px-4 text-right font-black whitespace-nowrap ${subNeto >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                                                {subNeto >= 0 ? '+' : '-'} Bs. {Math.abs(subNeto).toFixed(2)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>
                );
            })()}

            {/* TAB 2: VENTAS POR PRODUCTO */}
            {activeTab === 'productos' && (
                <div className="bg-[#12151b] backdrop-blur-xl rounded-2xl border border-[#212631] overflow-hidden shadow-2xl no-print">
                    <div className="p-4 border-b border-[#212631] flex justify-between items-center">
                        <div>
                            <h3 className="text-sm font-black text-white uppercase tracking-wider">Desglose de Ventas por Plato / Producto</h3>
                            <p className="text-[11px] text-zinc-400">Total de porciones vendidas y recaudación acumulada</p>
                        </div>
                        <span className="text-xs font-black text-amber-400">
                            {productosData.length} productos con movimiento
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="bg-[#101318] text-zinc-400 uppercase tracking-widest font-black text-[10px] border-b border-[#212631]">
                                    <th className="p-4 w-12 text-center">#</th>
                                    <th className="p-4">Plato / Producto</th>
                                    <th className="p-4 text-center">Cantidad Vendida</th>
                                    <th className="p-4 text-right">Recaudación Total</th>
                                    <th className="p-4 text-right">% de Ventas</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/60">
                                {productosData.map((prod, idx) => {
                                    const nombre = prod.producto || prod.nombre || 'Producto';
                                    const cantidad = Number(prod.cantidad_total || prod.cantidad || 0);
                                    const ingreso = Number(prod.ingreso_total || prod.subtotal || 0);
                                    const pct = stats.hoy > 0 ? ((ingreso / stats.hoy) * 100).toFixed(1) : 0;

                                    return (
                                        <tr key={idx} className="hover:bg-orange-950/10 transition-colors">
                                            <td className="p-4 text-center font-bold text-zinc-500">{idx + 1}</td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="text-lg">🍗</span>
                                                    <span className="font-bold text-white text-sm">{nombre}</span>
                                                </div>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className="px-2.5 py-1 rounded-lg bg-[#101318] border border-[#212631] text-zinc-200 font-black">
                                                    {cantidad} porciones
                                                </span>
                                            </td>
                                            <td className="p-4 text-right font-black text-amber-400 text-sm">
                                                Bs. {ingreso.toFixed(2)}
                                            </td>
                                            <td className="p-4 text-right font-bold text-amber-400">
                                                {pct}%
                                            </td>
                                        </tr>
                                    );
                                })}
                                {productosData.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="p-12 text-center text-zinc-500 italic">
                                            No hay registros de platos vendidos en este período
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 3: VENTAS POR CAJERO & ARQUEO */}
            {activeTab === 'cajeros' && (
                <div className="space-y-4 no-print">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {cajerosData.map(cajero => (
                            <div key={cajero.cajero_id} className="bg-[#12151b] backdrop-blur-xl p-5 rounded-3xl border border-[#212631] space-y-4 shadow-xl">
                                <div className="flex items-center justify-between pb-3 border-b border-[#212631]">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-lg text-white font-black">
                                            👤
                                        </div>
                                        <div>
                                            <h4 className="font-black text-white text-base leading-tight">{cajero.cajero}</h4>
                                            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">{cajero.total_ventas} ventas cerradas</p>
                                        </div>
                                    </div>
                                    <span className="text-lg font-[950] text-amber-400">
                                        Bs. {Number(cajero.monto_total).toFixed(2)}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="p-2.5 bg-[#101318]/80 rounded-xl border border-[#212631]">
                                        <p className="text-zinc-500 text-[10px] uppercase font-bold">Efectivo Cobrado</p>
                                        <p className="font-black text-emerald-400 text-sm mt-0.5">Bs. {Number(cajero.total_efectivo).toFixed(2)}</p>
                                        <p className="text-[10px] text-zinc-500">({cajero.cant_efectivo} pedidos)</p>
                                    </div>
                                    <div className="p-2.5 bg-[#101318]/80 rounded-xl border border-[#212631]">
                                        <p className="text-zinc-500 text-[10px] uppercase font-bold">QR / Bancos</p>
                                        <p className="font-black text-blue-400 text-sm mt-0.5">Bs. {Number(cajero.total_qr).toFixed(2)}</p>
                                        <p className="text-[10px] text-zinc-500">({cajero.cant_qr} pedidos)</p>
                                    </div>
                                </div>

                                {cajero.cant_mixto > 0 && (
                                    <div className="px-2.5 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between text-xs">
                                        <span className="text-amber-400 font-bold text-[10px] uppercase">Pagos Mixtos:</span>
                                        <span className="font-black text-amber-300">{cajero.cant_mixto} ventas combinadas</span>
                                    </div>
                                )}

                                {cajero.detalles && cajero.detalles.length > 0 && (
                                    <div className="pt-2 border-t border-[#212631]/80">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">Platos despachados:</p>
                                        <div className="max-h-32 overflow-y-auto space-y-1 pr-1 text-xs">
                                            {cajero.detalles.map((d, dIdx) => (
                                                <div key={dIdx} className="flex justify-between text-zinc-300">
                                                    <span className="truncate max-w-[180px]">{d.producto}</span>
                                                    <span className="font-bold text-zinc-400">{d.cantidad_vendida} un. (Bs. {Number(d.total_producto).toFixed(1)})</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                        {cajerosData.length === 0 && (
                            <div className="col-span-full bg-[#12151b] p-12 rounded-3xl text-center text-zinc-500 italic border border-[#212631]">
                                No hay datos de cajeros en el rango de fechas seleccionado
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* =========================================================
                VISTA DEDICADA EXCLUSIVA PARA IMPRESIÓN Y GUARDADO EN PDF
                Se activa únicamente al mandar a imprimir con window.print()
               ========================================================= */}
            {/* VISTA DEDICADA EXCLUSIVA PARA IMPRESIÓN Y GUARDADO EN PDF (DISEÑO EXACTO A LA IMAGEN) */}
            <div id="reporte-impresion" className="hidden text-black bg-white p-6 font-sans">
                {/* 1. Título Centrado */}
                <div className="text-center mb-5">
                    <h1 className="text-xl font-bold uppercase tracking-tight text-black mb-1">
                        POLLERÍA "EL POLLÓN"
                    </h1>
                    <p className="text-sm font-normal uppercase text-black">
                        REPORTE DETALLADO DE VENTAS DIARIAS
                    </p>
                </div>

                {/* 2. Fecha y Hora */}
                <div className="text-xs text-black mb-4">
                    Fecha: {new Date().toLocaleDateString('es-BO', { timeZone: 'America/La_Paz' })} | Hora: {new Date().toLocaleTimeString('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit' })} (Bolivia)
                </div>

                {/* 3. Resumen de Caja */}
                <div className="text-xs text-black mb-5 space-y-1">
                    <p className="font-bold underline">RESUMEN DE CAJA:</p>
                    <p>Total Ventas: Bs. {Number(stats.hoy || 0).toFixed(2)}</p>
                    <p>Total Efectivo: Bs. {Number(stats.totalEfectivo || 0).toFixed(2)}</p>
                    <p>Total QR: Bs. {Number(stats.totalQR || 0).toFixed(2)}</p>
                </div>

                {/* 4. Detalle de Ventas */}
                <div>
                    <h3 className="text-xs font-bold uppercase text-black mb-1.5">
                        DETALLE DE VENTAS
                    </h3>
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-gray-100 border-y border-gray-300 font-bold text-black">
                                <th className="p-2 w-16">Ticket</th>
                                <th className="p-2 w-20">Hora</th>
                                <th className="p-2">Cliente</th>
                                <th className="p-2 w-44">Método</th>
                                <th className="p-2 w-36">Vendedor</th>
                                <th className="p-2 text-right w-24">Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {historialFiltrado.map(v => (
                                <tr key={v.nota}>
                                    <td className="p-2">{v.numero_ticket || v.nota}</td>
                                    <td className="p-2">{extraerHora(v.fecha)}</td>
                                    <td className="p-2">{v.cliente || 'Cliente Mostrador'}</td>
                                    <td className="p-2">{formatearMetodo(v)}</td>
                                    <td className="p-2">{v.vendedor || 'Administrador'}</td>
                                    <td className="p-2 text-right">Bs. {Number(v.total).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* =========================================================
                MODAL PROFESIONAL: DETALLE DE PEDIDOS Y TICKET DE VENTA
               ========================================================= */}
            {ticketDetalle && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 no-print">
                    <div className="bg-[#12151b] border-2 border-orange-500/40 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Cabecera del modal */}
                        <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-3.5 flex justify-between items-center text-white">
                            <div className="flex items-center gap-2.5">
                                <span className="text-2xl">🧾</span>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-tight leading-none">
                                        Ticket #{ticketDetalle.numero_ticket || ticketDetalle.nota}
                                    </h3>
                                    <p className="text-[10px] text-orange-100 font-bold mt-0.5">
                                        Detalle Completo del Pedido
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setTicketDetalle(null)}
                                className="w-7 h-7 rounded-full bg-black/30 hover:bg-black/60 text-white flex items-center justify-center text-xs font-black transition-colors cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Contenido Visual Estilo Ticket Térmico */}
                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="bg-[#171b24] border border-[#272e3d] rounded-2xl p-4 font-mono text-xs text-zinc-200 shadow-inner space-y-3">
                                <div className="text-center pb-3 border-b border-zinc-700/60 border-dashed">
                                    <span className="text-2xl block mb-1">🍗</span>
                                    <h4 className="font-black text-sm uppercase text-white tracking-wider">
                                        POLLERÍA EL POLLÓN
                                    </h4>
                                    <p className="text-[10px] text-zinc-400">"El auténtico sabor tradicional"</p>
                                    <div className="inline-block px-3 py-1 bg-orange-500/10 border border-orange-500/30 rounded-full text-amber-400 font-bold text-xs mt-2">
                                        Comprobante #{ticketDetalle.numero_ticket || ticketDetalle.nota}
                                    </div>
                                </div>

                                {/* Metadatos */}
                                <div className="space-y-1 text-[11px] pb-3 border-b border-zinc-700/60 border-dashed">
                                    <div className="flex justify-between">
                                        <span className="text-zinc-400">Fecha & Hora:</span>
                                        <span className="font-bold text-white">{ticketDetalle.fecha}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-zinc-400">Cliente:</span>
                                        <span className="font-bold text-amber-300 uppercase">
                                            {ticketDetalle.cliente || 'Cliente Mostrador'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-zinc-400">Atendido por:</span>
                                        <span className="font-bold text-zinc-300">
                                            {ticketDetalle.vendedor || 'Personal de Turno'}
                                        </span>
                                    </div>
                                </div>

                                {/* Detalle de Platos / Ítems */}
                                <div className="space-y-2 pb-3 border-b border-zinc-700/60 border-dashed">
                                    <p className="text-[10px] font-black uppercase text-amber-400 tracking-wider">
                                        Platos & Productos:
                                    </p>
                                    <div className="space-y-1.5">
                                        {ticketDetalle.productos 
                                            ? ticketDetalle.productos.split(',').map((item, idx) => (
                                                <div 
                                                    key={idx} 
                                                    className="flex items-center justify-between p-2 bg-[#12151c] rounded-xl border border-zinc-800 text-xs text-white"
                                                >
                                                    <span className="font-semibold">{item.trim()}</span>
                                                </div>
                                            ))
                                            : <p className="text-zinc-500 italic text-center py-2">Sin detalle registrado</p>
                                        }
                                    </div>
                                </div>

                                {/* Método de Pago y Totales */}
                                <div className="space-y-2 pt-1">
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-zinc-400">Método de Pago:</span>
                                        <span className="font-black uppercase text-amber-400">
                                            {ticketDetalle.metodo_pago === 'mixto' ? '⚡ MIXTO' : ticketDetalle.metodo_pago === 'efectivo' ? '💵 EFECTIVO' : '📱 QR / BANCO'}
                                        </span>
                                    </div>

                                    {ticketDetalle.metodo_pago === 'mixto' && (
                                        <div className="p-2.5 bg-[#12151c] rounded-xl border border-amber-500/20 text-[11px] space-y-1">
                                            <div className="flex justify-between text-emerald-400">
                                                <span>💵 En Efectivo:</span>
                                                <span className="font-black">Bs. {Number(ticketDetalle.monto_efectivo || 0).toFixed(2)}</span>
                                            </div>
                                            <div className="flex justify-between text-blue-400">
                                                <span>📱 En QR / Banco:</span>
                                                <span className="font-black">Bs. {Number(ticketDetalle.monto_tarjeta || 0).toFixed(2)}</span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex justify-between items-center text-sm font-black pt-2 border-t border-zinc-700/60">
                                        <span className="text-white">TOTAL COBRADO:</span>
                                        <span className="text-amber-400 text-base">Bs. {Number(ticketDetalle.total).toFixed(2)}</span>
                                    </div>
                                </div>

                                <div className="text-center pt-2 text-[10px] text-zinc-500 italic">
                                    ¡Gracias por su compra!
                                </div>
                            </div>

                            {/* Botones de acción del modal */}
                            <div className="flex gap-2.5 pt-1">
                                <button
                                    onClick={() => handleImprimirTicketIndividual(ticketDetalle)}
                                    className="flex-1 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/30 transition-all cursor-pointer active:scale-95"
                                >
                                    <span>🖨️</span>
                                    <span>Imprimir Ticket</span>
                                </button>
                                <button
                                    onClick={() => setTicketDetalle(null)}
                                    className="px-5 py-2.5 bg-[#181c24] hover:bg-[#202530] text-zinc-300 hover:text-white border border-zinc-700/60 rounded-xl font-bold text-xs uppercase transition-all cursor-pointer"
                                >
                                    Cerrar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* =========================================================
                TICKET TÉRMICO INDIVIDUAL (PRINT ONLY 80mm)
               ========================================================= */}
            {ticketDetalle && (
                <div id="ticket-individual-impresion" className="hidden print:block w-[80mm] bg-white text-black p-2 font-mono mx-auto text-xs leading-tight">
                    <div className="text-center mb-2">
                        <h2 className="font-bold text-base uppercase">POLLERÍA EL POLLÓN</h2>
                        <p className="text-[10px] italic">"El mejor sabor en cada presa"</p>
                        <p className="text-[10px] font-bold mt-1">TICKET DE VENTA #{ticketDetalle.numero_ticket || ticketDetalle.nota}</p>
                        <div className="border-b border-black border-dashed my-2"></div>
                    </div>
                    <div className="mb-2 text-[10px] space-y-0.5">
                        <p className="flex justify-between"><span>FECHA:</span> <span>{ticketDetalle.fecha}</span></p>
                        <p className="flex justify-between"><span>CLIENTE:</span> <span className="font-bold uppercase">{ticketDetalle.cliente || 'MOSTRADOR'}</span></p>
                        <p className="flex justify-between"><span>CAJERO:</span> <span>{ticketDetalle.vendedor || 'CAJERO'}</span></p>
                        <p className="flex justify-between"><span>PAGO:</span> <span className="font-bold">{ticketDetalle.metodo_pago === 'mixto' ? `MIXTO (Ef: Bs.${Number(ticketDetalle.monto_efectivo || 0).toFixed(2)} | QR: Bs.${Number(ticketDetalle.monto_tarjeta || 0).toFixed(2)})` : ticketDetalle.metodo_pago === 'efectivo' ? 'EFECTIVO' : 'QR DIGITAL'}</span></p>
                    </div>
                    <div className="border-b border-black border-dashed my-2"></div>
                    <div className="mb-2 text-[10px] space-y-1">
                        <p className="font-bold">DETALLE DE PEDIDO:</p>
                        {ticketDetalle.productos 
                            ? ticketDetalle.productos.split(',').map((p, i) => (
                                <div key={i} className="pl-1">- {p.trim()}</div>
                            ))
                            : <div>- Sin detalle</div>
                        }
                    </div>
                    <div className="border-b border-black border-dashed my-2"></div>
                    <div className="flex justify-between font-bold text-sm my-2">
                        <span>TOTAL:</span>
                        <span>Bs. {Number(ticketDetalle.total).toFixed(2)}</span>
                    </div>
                    <div className="text-center text-[9px] mt-4 pt-2 border-t border-black border-dashed">
                        ¡GRACIAS POR SU COMPRA!
                    </div>
                </div>
            )}

            {/* MODAL: EDITAR VENTA Y CANTIDADES */}
            {ventaEditando && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                    <div className="bg-[#11141c] border border-orange-500/40 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-white/10">
                            <div>
                                <h3 className="text-lg font-[950] text-white">✏️ Editar Venta #{ventaEditando.nota}</h3>
                                <p className="text-xs text-zinc-400">Ajusta cantidades (el stock se devuelve automáticamente)</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setVentaEditando(null)}
                                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-rose-500 text-zinc-300 hover:text-white flex items-center justify-center text-xs font-black cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleGuardarEdicion} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Cliente</label>
                                    <input
                                        type="text"
                                        value={editForm.cliente}
                                        onChange={(e) => setEditForm(p => ({ ...p, cliente: e.target.value }))}
                                        className="w-full px-3.5 py-2 bg-[#171b23] border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-orange-500"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Método de Pago</label>
                                    <select
                                        value={editForm.metodo_pago}
                                        onChange={(e) => setEditForm(p => ({ ...p, metodo_pago: e.target.value }))}
                                        className="w-full px-3.5 py-2 bg-[#171b23] border border-white/10 rounded-xl text-sm font-bold text-white outline-none focus:border-orange-500"
                                    >
                                        <option value="efectivo">Efectivo</option>
                                        <option value="qr">QR</option>
                                        <option value="tarjeta">Tarjeta</option>
                                        <option value="mixto">Mixto</option>
                                    </select>
                                </div>
                            </div>

                            {editForm.items.length > 0 && (
                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                    <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block">Productos del Ticket</label>
                                    {editForm.items.map((it, idx) => (
                                        <div key={it.detalle_id || `${it.producto_id}-${idx}`} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#171b23] border border-white/5">
                                            <div className="min-w-0">
                                                <p className="text-xs font-extrabold text-white truncate">{it.nombre}</p>
                                                <p className="text-[11px] text-zinc-400">Bs. {Number(it.precio_unitario).toFixed(2)} c/u</p>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCambiarCantidadItem(idx, -1)}
                                                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-black cursor-pointer"
                                                >
                                                    -
                                                </button>
                                                <span className="w-7 text-center text-sm font-black text-amber-400">{it.cantidad}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCambiarCantidadItem(idx, 1)}
                                                    className="w-7 h-7 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-black cursor-pointer"
                                                >
                                                    +
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuitarItem(idx)}
                                                    className="w-7 h-7 rounded-lg bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-black cursor-pointer ml-1"
                                                    title="Quitar producto"
                                                >
                                                    🗑️
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#171b23] border border-white/10">
                                <span className="text-xs font-black uppercase tracking-wider text-zinc-400">Nuevo Total</span>
                                <span className="text-xl font-[950] text-amber-400">
                                    Bs. {(editForm.items.length > 0
                                        ? editForm.items.reduce((acc, it) => acc + (Number(it.precio_unitario) * Number(it.cantidad)), 0)
                                        : Number(ventaEditando.total || 0)
                                    ).toFixed(2)}
                                </span>
                            </div>

                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setVentaEditando(null)}
                                    className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={guardandoEdicion}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                                >
                                    {guardandoEdicion ? 'Guardando...' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}
