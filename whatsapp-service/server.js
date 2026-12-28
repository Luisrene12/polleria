const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const pino = require('pino');
const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const AUTH_BASE_DIR = path.join(__dirname, 'auth_info_baileys');
const logger = pino({ level: 'silent' });

// Mapa de sesiones aisladas por restaurante: Map<tenantId, sessionObj>
const sessions = new Map();

function resolveTenantId(req) {
  const raw =
    req?.query?.tenant ||
    req?.body?.tenant ||
    req?.headers?.['x-tenant-id'] ||
    'negocio_1';
  const clean = String(raw).replace(/[^a-zA-Z0-9_-]/g, '');
  return clean || 'negocio_1';
}

function createEmptySession(tenantId) {
  return {
    tenantId,
    authDir: path.join(AUTH_BASE_DIR, tenantId),
    sock: null,
    currentQR: null,
    isConnected: false,
    userInfo: null,
    connectionState: 'INICIANDO',
    isStarting: false,
  };
}

function getSession(tenantId) {
  if (!sessions.has(tenantId)) {
    sessions.set(tenantId, createEmptySession(tenantId));
  }
  return sessions.get(tenantId);
}

async function initWhatsApp(tenantId = 'negocio_1') {
  const session = getSession(tenantId);
  if (session.isStarting) return;
  session.isStarting = true;

  try {
    if (!fs.existsSync(session.authDir)) {
      fs.mkdirSync(session.authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(session.authDir);
    const { version } = await fetchLatestBaileysVersion();

    if (session.sock) {
      try {
        session.sock.ev.removeAllListeners();
        session.sock.end();
      } catch (e) {}
      session.sock = null;
    }

    const sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger,
      browser: [`POS-${tenantId}`, 'Chrome', '120.0.0'],
      syncFullHistory: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 15000,
      generateHighQualityLinkPreview: false
    });

    session.sock = sock;
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        session.currentQR = qr;
        session.isConnected = false;
        session.connectionState = 'ESPERANDO_QR';
        console.log(`📲 [WA:${tenantId}] Código QR generado.`);
      }

      if (connection === 'close') {
        session.isConnected = false;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        console.log(`🔌 [WA:${tenantId}] Conexión cerrada. Código: ${statusCode}`);

        if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
          console.log(`🧹 [WA:${tenantId}] Sesión desvinculada (401). Regenerando QR...`);
          try {
            fs.rmSync(session.authDir, { recursive: true, force: true });
          } catch (e) {}
          session.currentQR = null;
          session.userInfo = null;
          session.connectionState = 'ESPERANDO_QR';
          session.isStarting = false;
          setTimeout(() => initWhatsApp(tenantId), 1000);
          return;
        }

        session.currentQR = null;
        session.connectionState = 'RECONECTANDO';
        session.isStarting = false;
        setTimeout(() => initWhatsApp(tenantId), 2000);
      } else if (connection === 'open') {
        session.isConnected = true;
        session.currentQR = null;
        session.connectionState = 'CONECTADO';
        session.userInfo = sock.user;
        session.isStarting = false;
        console.log(`✅ [WA:${tenantId}] Conectado como ${session.userInfo?.name || session.userInfo?.id}`);
      }
    });
  } catch (error) {
    console.error(`❌ [WA:${tenantId}] Error al iniciar:`, error);
    session.connectionState = 'ERROR';
    session.isStarting = false;
    setTimeout(() => initWhatsApp(tenantId), 3000);
  } finally {
    session.isStarting = false;
  }
}

function ensureSessionStarted(tenantId) {
  const session = getSession(tenantId);
  if (!session.sock && !session.isStarting) {
    initWhatsApp(tenantId);
  }
  return session;
}

// ─── ENDPOINTS ─────────────────────────────────────────────────────────────

// 1. Estado de conexión y QR actual por restaurante
app.get('/status', (req, res) => {
  const tenantId = resolveTenantId(req);
  const session = ensureSessionStarted(tenantId);

  res.json({
    tenant: tenantId,
    ready: session.isConnected,
    state: session.connectionState,
    qr: session.currentQR,
    user: session.userInfo,
    pushname: session.userInfo?.name || session.userInfo?.notify || 'Dueño Restaurante'
  });
});

// 2. Enviar Reporte PDF directamente
app.post('/send-pdf', async (req, res) => {
  const tenantId = resolveTenantId(req);
  const session = getSession(tenantId);

  if (!session.isConnected || !session.sock) {
    return res.status(400).json({
      success: false,
      message: 'WhatsApp no está conectado para este restaurante. Escanea el código QR en el menú WhatsApp.'
    });
  }

  const { phone, pdfBase64, filename, caption } = req.body;
  if (!phone || !pdfBase64) {
    return res.status(400).json({
      success: false,
      message: 'Faltan parámetros: phone o pdfBase64 requeridos'
    });
  }

  try {
    let cleanPhone = phone.toString().replace(/\D/g, '');
    if (!cleanPhone.startsWith('591') && cleanPhone.length <= 8) {
      cleanPhone = `591${cleanPhone}`;
    }

    const jid = `${cleanPhone}@s.whatsapp.net`;
    const base64Data = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;
    const buffer = Buffer.from(base64Data, 'base64');
    const docName = filename || 'Reporte_Ventas.pdf';

    const messagePayload = {
      document: buffer,
      mimetype: 'application/pdf',
      fileName: docName
    };
    if (caption && typeof caption === 'string' && caption.trim().length > 0) {
      messagePayload.caption = caption.trim();
    }

    const result = await session.sock.sendMessage(jid, messagePayload);
    res.json({
      success: true,
      message: 'Reporte PDF enviado directamente por WhatsApp con éxito',
      id: result?.key?.id
    });
  } catch (err) {
    console.error(`❌ [WA:${tenantId}] Error al enviar PDF:`, err);
    res.status(500).json({
      success: false,
      message: 'Error al enviar el reporte por WhatsApp: ' + err.message
    });
  }
});

// 2b. Enviar cualquier documento (Backup .json / .sql / .csv)
app.post('/send-document', async (req, res) => {
  const tenantId = resolveTenantId(req);
  const session = getSession(tenantId);

  if (!session.isConnected || !session.sock) {
    return res.status(400).json({
      success: false,
      message: 'WhatsApp no está conectado para este restaurante. Escanea el código QR en el menú WhatsApp.'
    });
  }

  const { phone, base64, filename, mimetype, caption } = req.body;
  if (!phone || !base64) {
    return res.status(400).json({
      success: false,
      message: 'Faltan parámetros: phone o base64 requeridos'
    });
  }

  try {
    let cleanPhone = phone.toString().replace(/\D/g, '');
    if (!cleanPhone.startsWith('591') && cleanPhone.length <= 8) {
      cleanPhone = `591${cleanPhone}`;
    }

    const jid = `${cleanPhone}@s.whatsapp.net`;
    const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
    const buffer = Buffer.from(base64Data, 'base64');
    const docName = filename || 'backup_restaurante.json';
    const docMime = mimetype || 'application/json';

    const messagePayload = {
      document: buffer,
      mimetype: docMime,
      fileName: docName
    };
    if (caption && typeof caption === 'string' && caption.trim().length > 0) {
      messagePayload.caption = caption.trim();
    }

    const result = await session.sock.sendMessage(jid, messagePayload);
    res.json({
      success: true,
      message: `Documento ${docName} enviado por WhatsApp con éxito`,
      id: result?.key?.id
    });
  } catch (err) {
    console.error(`❌ [WA:${tenantId}] Error al enviar documento:`, err);
    res.status(500).json({
      success: false,
      message: 'Error al enviar el archivo por WhatsApp: ' + err.message
    });
  }
});

// 3. Enviar texto plano
app.post('/send-text', async (req, res) => {
  const tenantId = resolveTenantId(req);
  const session = getSession(tenantId);

  if (!session.isConnected || !session.sock) {
    return res.status(400).json({
      success: false,
      message: 'WhatsApp no está conectado para este restaurante.'
    });
  }

  const { phone, message } = req.body;
  try {
    let cleanPhone = phone.toString().replace(/\D/g, '');
    if (!cleanPhone.startsWith('591') && cleanPhone.length <= 8) {
      cleanPhone = `591${cleanPhone}`;
    }

    const jid = `${cleanPhone}@s.whatsapp.net`;
    await session.sock.sendMessage(jid, { text: message });
    res.json({ success: true, message: 'Mensaje enviado' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

function clearAndRestartSession(tenantId) {
  const session = getSession(tenantId);
  if (session.sock) {
    try {
      session.sock.ev.removeAllListeners();
      session.sock.end();
    } catch (e) {}
    session.sock = null;
  }

  try {
    if (fs.existsSync(session.authDir)) {
      fs.rmSync(session.authDir, { recursive: true, force: true });
    }
  } catch (e) {}

  session.isConnected = false;
  session.currentQR = null;
  session.connectionState = 'ESPERANDO_QR';
  session.userInfo = null;
  session.isStarting = false;

  setTimeout(() => initWhatsApp(tenantId), 200);
}

// 4. Desconectar y borrar sesión de ese restaurante
app.post('/logout', (req, res) => {
  const tenantId = resolveTenantId(req);
  console.log(`🔌 [WA:${tenantId}] Desvinculación solicitada.`);
  clearAndRestartSession(tenantId);
  res.json({ success: true, message: 'Desvinculado con éxito. Generando nuevo código QR...' });
});

// 5. Reiniciar conexión o regenerar QR inmediato
app.post('/restart', (req, res) => {
  const tenantId = resolveTenantId(req);
  console.log(`🔄 [WA:${tenantId}] Reinicio forzado de QR...`);
  clearAndRestartSession(tenantId);
  res.json({ success: true, message: 'Servicio reiniciado, nuevo QR listo' });
});

// Iniciar servidor y reconectar sesiones guardadas en disco
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 [WHATSAPP-BOT] Microservicio multi-restaurante escuchando en http://0.0.0.0:${PORT}`);
  try {
    if (!fs.existsSync(AUTH_BASE_DIR)) {
      fs.mkdirSync(AUTH_BASE_DIR, { recursive: true });
    }
    const entries = fs.readdirSync(AUTH_BASE_DIR, { withFileTypes: true });
    const tenantDirs = entries.filter((e) => e.isDirectory() && e.name.startsWith('negocio_')).map((e) => e.name);
    if (tenantDirs.length > 0) {
      tenantDirs.forEach((t) => initWhatsApp(t));
    } else {
      initWhatsApp('negocio_1');
    }
  } catch (e) {
    initWhatsApp('negocio_1');
  }
});
