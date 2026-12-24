import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createSeedData } from './server/seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 9100;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'family-tree.json');
const STATIC_DIR = path.join(__dirname, 'dist');

// Ensure persistent volume directories exist
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Initialize seed data on first boot if PV is empty
function loadTreeData() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    saveTreeData(seed);
    return seed;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(raw);
}

// Atomic write to prevent corruption on container restart or crash
function saveTreeData(data) {
  data.updatedAt = new Date().toISOString();
  const tmpFile = `${DATA_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o640 });
  fs.renameSync(tmpFile, DATA_FILE);
}

let treeData = loadTreeData();

const ALLOWED_GENDERS = new Set(['male', 'female', 'other']);
const ALLOWED_STATUSES = new Set(['confirmed', 'proposed']);
const ALLOWED_CARD_COLORS = new Set(['green', 'burgundy', 'blue', 'amber', 'plum', 'slate']);
const ALLOWED_DOC_CATEGORIES = new Set([
  'birth_certificate',
  'death_certificate',
  'marriage_certificate',
  'photo',
  'historical_doc',
  'other',
]);

// Allow-list of uploaded document formats (validated by extension + magic bytes)
const ALLOWED_UPLOAD_TYPES = new Map([
  ['application/pdf', '.pdf'],
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['text/plain', '.txt'],
]);
const SAFE_PREVIEW_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function sanitizeText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeOptionalId(value) {
  if (value === null || value === '' || value === undefined) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[a-zA-Z0-9_-]{1,64}$/.test(trimmed) ? trimmed : null;
}

function sanitizeDisplayFilename(name) {
  const base = path.basename(String(name || 'documento'));
  const cleaned = base.replace(/[^\p{L}\p{N}._\- ()]/gu, '_').slice(0, 140);
  return cleaned || 'documento';
}

function isPlainTextBuffer(buf) {
  if (!buf || buf.length === 0) return true;
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  for (let i = 0; i < sample.length; i++) {
    const byte = sample[i];
    // Reject NUL bytes and non-whitespace control chars
    if (byte === 0 || (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13)) {
      return false;
    }
  }
  return true;
}

function removeStoredFile(storedName) {
  if (!storedName || typeof storedName !== 'string') return;
  const safeName = path.basename(storedName);
  const fullPath = path.resolve(UPLOADS_DIR, safeName);
  if (!fullPath.startsWith(UPLOADS_DIR + path.sep)) return;
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup error
    }
  }
}

const app = express();
app.disable('x-powered-by');

// Security headers (strict CSP, clickjacking protection, nosniff)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        baseUri: ["'self'"],
        upgradeInsecureRequests: null,
      },
    },
    frameguard: { action: 'sameorigin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

// Permissions-Policy header disabling unused browser features
app.use((_req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Rate limiting for API endpoints
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas peticiones, inténtalo de nuevo en unos segundos.' },
});

app.use('/api', apiLimiter);
app.use(express.json({ limit: '5mb' }));

// TODO(security): Authentication, RBAC, and CSRF tokens are intentionally omitted for this
// single-family self-hosted MiniPC deployment. Expose behind a private LAN, VPN, or
// authenticating reverse proxy (e.g., Authelia / Cloudflare Access) if exposed externally.

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

// Health endpoint (verifies PV accessibility)
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    status: 'ok',
    peopleCount: Object.keys(treeData.people).length,
    storageReady: fs.existsSync(DATA_FILE),
  });
});

// Get full family tree
app.get('/api/tree', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(treeData);
});

// Export full JSON backup
app.get('/api/export', (_req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="marzoa-lopez-de-pablo-backup.json"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.send(JSON.stringify(treeData, null, 2));
});

// Import full JSON backup (validates and sanitizes all fields, keeps a pre-import safety backup)
app.post('/api/import', (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object' || !payload.people || typeof payload.people !== 'object') {
    return res.status(400).json({
      error: 'Archivo JSON no válido: falta el objeto "people" con las fichas del árbol.',
    });
  }

  const rawEntries = Object.entries(payload.people);
  if (rawEntries.length === 0) {
    return res.status(400).json({ error: 'El archivo importado no contiene ninguna persona.' });
  }
  if (rawEntries.length > 5000) {
    return res.status(400).json({ error: 'El archivo supera el límite máximo de 5000 perfiles.' });
  }

  const now = new Date().toISOString();
  const sanitizedPeople = {};

  for (const [key, raw] of rawEntries) {
    if (!raw || typeof raw !== 'object') continue;
    const id = sanitizeOptionalId(raw.id || key);
    if (!id) continue;

    const notes = Array.isArray(raw.notes)
      ? raw.notes
          .filter((n) => n && typeof n === 'object' && typeof n.content === 'string' && n.content.trim())
          .slice(0, 500)
          .map((n) => ({
            id: sanitizeOptionalId(n.id) || `n-${crypto.randomUUID().slice(0, 8)}`,
            date: sanitizeText(n.date, 160),
            title: sanitizeText(n.title, 160),
            content: sanitizeText(n.content, 4000),
            source: sanitizeText(n.source, 200),
            createdAt: typeof n.createdAt === 'string' ? n.createdAt : now,
          }))
      : [];

    const documents = Array.isArray(raw.documents)
      ? raw.documents
          .filter((d) => d && typeof d === 'object' && typeof d.storedName === 'string')
          .slice(0, 200)
          .map((d) => {
            const safeStored = path.basename(String(d.storedName));
            return {
              id: sanitizeOptionalId(d.id) || `d-${crypto.randomUUID().slice(0, 8)}`,
              storedName: safeStored,
              originalName: sanitizeDisplayFilename(d.originalName || safeStored),
              mimeType: ALLOWED_UPLOAD_TYPES.has(d.mimeType)
                ? d.mimeType
                : 'application/octet-stream',
              size: Number.isFinite(Number(d.size)) && Number(d.size) >= 0 ? Number(d.size) : 0,
              title: sanitizeText(d.title, 160) || sanitizeDisplayFilename(d.originalName || safeStored),
              category: ALLOWED_DOC_CATEGORIES.has(d.category) ? d.category : 'other',
              date: sanitizeText(d.date, 160),
              description: sanitizeText(d.description, 1000),
              uploadedAt: typeof d.uploadedAt === 'string' ? d.uploadedAt : now,
            };
          })
      : [];

    const photoDocId = sanitizeOptionalId(raw.photoDocumentId);
    sanitizedPeople[id] = {
      id,
      firstName: sanitizeText(raw.firstName, 120),
      lastName: sanitizeText(raw.lastName, 120),
      secondLastName: sanitizeText(raw.secondLastName, 120),
      firstSurnameItalic: Boolean(raw.firstSurnameItalic),
      secondSurnameItalic: Boolean(raw.secondSurnameItalic),
      gender: ALLOWED_GENDERS.has(raw.gender) ? raw.gender : 'other',
      birthDate: sanitizeText(raw.birthDate, 160),
      birthPlace: sanitizeText(raw.birthPlace, 160),
      deathDate: sanitizeText(raw.deathDate, 160),
      deathPlace: sanitizeText(raw.deathPlace, 160),
      occupation: sanitizeText(raw.occupation, 120),
      bio: sanitizeText(raw.bio, 4000),
      status: ALLOWED_STATUSES.has(raw.status) ? raw.status : 'confirmed',
      fatherId: sanitizeOptionalId(raw.fatherId),
      motherId: sanitizeOptionalId(raw.motherId),
      fatherLinkProposed: Boolean(raw.fatherLinkProposed),
      motherLinkProposed: Boolean(raw.motherLinkProposed),
      spouseIds: Array.isArray(raw.spouseIds)
        ? raw.spouseIds.map((sid) => sanitizeOptionalId(sid)).filter(Boolean)
        : [],
      proposedSpouseIds: Array.isArray(raw.proposedSpouseIds)
        ? raw.proposedSpouseIds.map((sid) => sanitizeOptionalId(sid)).filter(Boolean)
        : [],
      siblingIds: Array.isArray(raw.siblingIds)
        ? raw.siblingIds.map((sid) => sanitizeOptionalId(sid)).filter(Boolean)
        : [],
      isPrimaryChild: Boolean(raw.isPrimaryChild),
      isPrimaryCouple: Boolean(raw.isPrimaryCouple),
      cardColor: ALLOWED_CARD_COLORS.has(raw.cardColor) ? raw.cardColor : null,
      photoDocumentId:
        photoDocId && documents.some((d) => d.id === photoDocId) ? photoDocId : null,
      notes,
      documents,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    };
  }

  const validIds = Object.keys(sanitizedPeople);
  if (validIds.length === 0) {
    return res.status(400).json({ error: 'No se encontró ninguna ficha válida en el archivo JSON.' });
  }

  // Clean up dangling references to non-existent IDs or self-links
  for (const person of Object.values(sanitizedPeople)) {
    if (person.fatherId && (person.fatherId === person.id || !sanitizedPeople[person.fatherId])) {
      person.fatherId = null;
    }
    if (person.motherId && (person.motherId === person.id || !sanitizedPeople[person.motherId])) {
      person.motherId = null;
    }
    person.spouseIds = Array.from(
      new Set(person.spouseIds.filter((sid) => sid !== person.id && Boolean(sanitizedPeople[sid])))
    );
    person.proposedSpouseIds = Array.from(
      new Set(
        (person.proposedSpouseIds || []).filter(
          (sid) => sid !== person.id && Boolean(sanitizedPeople[sid])
        )
      )
    );
    person.siblingIds = Array.from(
      new Set(person.siblingIds.filter((sid) => sid !== person.id && Boolean(sanitizedPeople[sid])))
    );
  }

  const requestedRoot = sanitizeOptionalId(payload.rootPersonId);
  const rootPersonId =
    requestedRoot && sanitizedPeople[requestedRoot] ? requestedRoot : validIds[0];

  const familyName =
    sanitizeText(payload.familyName, 120) || treeData.familyName || 'Marzoa López de Pablo';

  // Save a safety backup of the previous state before overwriting
  try {
    const preImportBackup = path.join(DATA_DIR, 'family-tree.pre-import.bak.json');
    fs.writeFileSync(preImportBackup, JSON.stringify(treeData, null, 2), {
      encoding: 'utf-8',
      mode: 0o640,
    });
  } catch {
    // Non-fatal if backup cannot be written
  }

  treeData = {
    version: Number(payload.version) || 1,
    familyName,
    rootPersonId,
    people: sanitizedPeople,
    updatedAt: now,
  };

  saveTreeData(treeData);
  return res.json({ tree: treeData, importedCount: validIds.length });
});

// Update tree settings (rootPersonId, familyName)
app.patch('/api/tree/settings', (req, res) => {
  const { rootPersonId, familyName } = req.body || {};

  if (rootPersonId !== undefined) {
    const cleanRootId = sanitizeOptionalId(rootPersonId);
    if (!cleanRootId || !treeData.people[cleanRootId]) {
      return res.status(400).json({ error: 'Persona inicial no válida.' });
    }
    treeData.rootPersonId = cleanRootId;
  }

  if (familyName !== undefined) {
    const cleanName = sanitizeText(familyName, 120);
    if (cleanName) {
      treeData.familyName = cleanName;
    }
  }

  saveTreeData(treeData);
  return res.json(treeData);
});

// Create a new person (optionally linked to an existing person)
app.post('/api/people', (req, res) => {
  const body = req.body || {};
  const firstName = sanitizeText(body.firstName, 120);
  const lastName = sanitizeText(body.lastName, 120);
  const secondLastName = sanitizeText(body.secondLastName, 120);

  if (!firstName && !lastName && !secondLastName) {
    return res.status(400).json({ error: 'Debes indicar al menos un nombre o apellido.' });
  }

  const gender = ALLOWED_GENDERS.has(body.gender) ? body.gender : 'other';
  const status = ALLOWED_STATUSES.has(body.status) ? body.status : 'confirmed';
  const fatherId = sanitizeOptionalId(body.fatherId);
  const motherId = sanitizeOptionalId(body.motherId);

  const id = `p-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  const person = {
    id,
    firstName,
    lastName,
    secondLastName,
    firstSurnameItalic: Boolean(body.firstSurnameItalic),
    secondSurnameItalic: Boolean(body.secondSurnameItalic),
    gender,
    birthDate: sanitizeText(body.birthDate, 160),
    birthPlace: sanitizeText(body.birthPlace, 160),
    deathDate: sanitizeText(body.deathDate, 160),
    deathPlace: sanitizeText(body.deathPlace, 160),
    occupation: sanitizeText(body.occupation, 120),
    bio: sanitizeText(body.bio, 4000),
    status,
    fatherId: fatherId && treeData.people[fatherId] ? fatherId : null,
    motherId: motherId && treeData.people[motherId] ? motherId : null,
    fatherLinkProposed: Boolean(body.fatherLinkProposed),
    motherLinkProposed: Boolean(body.motherLinkProposed),
    spouseIds: [],
    proposedSpouseIds: [],
    siblingIds: [],
    isPrimaryChild: Boolean(body.isPrimaryChild),
    isPrimaryCouple: Boolean(body.isPrimaryCouple),
    cardColor: ALLOWED_CARD_COLORS.has(body.cardColor) ? body.cardColor : null,
    photoDocumentId: null,
    notes: [],
    documents: [],
    updatedAt: now,
  };

  treeData.people[id] = person;

  // Optional automatic linking when adding a relative from the drawer
  const linkToPersonId = sanitizeOptionalId(body.linkToPersonId);
  const linkRole = typeof body.linkRole === 'string' ? body.linkRole : '';
  const otherParentId = sanitizeOptionalId(body.otherParentId);

  if (linkToPersonId && treeData.people[linkToPersonId]) {
    const target = treeData.people[linkToPersonId];
    if (linkRole === 'father') {
      target.fatherId = id;
      target.updatedAt = now;
      if (target.motherId && treeData.people[target.motherId]) {
        const mother = treeData.people[target.motherId];
        if (!mother.spouseIds.includes(id)) mother.spouseIds.push(id);
        if (!person.spouseIds.includes(mother.id)) person.spouseIds.push(mother.id);
      }
    } else if (linkRole === 'mother') {
      target.motherId = id;
      target.updatedAt = now;
      if (target.fatherId && treeData.people[target.fatherId]) {
        const father = treeData.people[target.fatherId];
        if (!father.spouseIds.includes(id)) father.spouseIds.push(id);
        if (!person.spouseIds.includes(father.id)) person.spouseIds.push(father.id);
      }
    } else if (linkRole === 'child') {
      const otherParent =
        otherParentId && otherParentId !== target.id && treeData.people[otherParentId]
          ? treeData.people[otherParentId]
          : null;

      if (target.gender === 'female') {
        person.motherId = target.id;
        if (otherParent) person.fatherId = otherParent.id;
      } else {
        person.fatherId = target.id;
        if (otherParent) person.motherId = otherParent.id;
      }

      if (otherParent) {
        if (!target.spouseIds.includes(otherParent.id)) target.spouseIds.push(otherParent.id);
        if (!otherParent.spouseIds.includes(target.id)) otherParent.spouseIds.push(target.id);
        target.updatedAt = now;
        otherParent.updatedAt = now;
      }
    } else if (linkRole === 'sibling') {
      // Respect explicitly chosen fatherId/motherId (allows half-siblings); otherwise inherit from target
      person.fatherId =
        body.fatherId !== undefined
          ? fatherId && treeData.people[fatherId]
            ? fatherId
            : null
          : target.fatherId || null;
      person.motherId =
        body.motherId !== undefined
          ? motherId && treeData.people[motherId]
            ? motherId
            : null
          : target.motherId || null;

      // Also link via bidirectional siblingIds so siblings work even when parents are not set yet
      if (!Array.isArray(target.siblingIds)) target.siblingIds = [];
      const groupIds = new Set([target.id, ...target.siblingIds]);
      for (const existingId of groupIds) {
        const member = treeData.people[existingId];
        if (!member) continue;
        if (!Array.isArray(member.siblingIds)) member.siblingIds = [];
        if (!member.siblingIds.includes(id)) member.siblingIds.push(id);
        if (!person.siblingIds.includes(member.id)) person.siblingIds.push(member.id);
        member.updatedAt = now;
      }
    } else if (linkRole === 'spouse') {
      if (!target.spouseIds.includes(id)) target.spouseIds.push(id);
      if (!person.spouseIds.includes(target.id)) person.spouseIds.push(target.id);
      target.updatedAt = now;
    }
  }

  saveTreeData(treeData);
  return res.status(201).json({ person, tree: treeData });
});

// Helper: check if candidateAncestorId is already an ancestor of personId (prevents cycles)
function isAncestorOf(candidateAncestorId, personId) {
  const visited = new Set();
  const stack = [personId];
  while (stack.length > 0) {
    const currId = stack.pop();
    if (!currId || visited.has(currId)) continue;
    visited.add(currId);
    const curr = treeData.people[currId];
    if (!curr) continue;
    if (curr.fatherId === candidateAncestorId || curr.motherId === candidateAncestorId) {
      return true;
    }
    if (curr.fatherId) stack.push(curr.fatherId);
    if (curr.motherId) stack.push(curr.motherId);
  }
  return false;
}

// Link an existing person to another person with a specific role
app.post('/api/people/link', (req, res) => {
  const body = req.body || {};
  const existingPersonId = sanitizeOptionalId(body.existingPersonId);
  const linkToPersonId = sanitizeOptionalId(body.linkToPersonId);
  const linkRole = typeof body.linkRole === 'string' ? body.linkRole : '';
  const otherParentId = sanitizeOptionalId(body.otherParentId);

  if (!existingPersonId || !treeData.people[existingPersonId]) {
    return res.status(400).json({ error: 'Persona seleccionada no válida.' });
  }
  if (!linkToPersonId || !treeData.people[linkToPersonId]) {
    return res.status(400).json({ error: 'Persona destino no válida.' });
  }
  if (existingPersonId === linkToPersonId) {
    return res.status(400).json({ error: 'No se puede vincular una persona consigo misma.' });
  }

  const allowedRoles = new Set(['father', 'mother', 'child', 'sibling', 'spouse']);
  if (!allowedRoles.has(linkRole)) {
    return res.status(400).json({ error: 'Tipo de vínculo no válido.' });
  }

  const existing = treeData.people[existingPersonId];
  const target = treeData.people[linkToPersonId];
  const now = new Date().toISOString();

  if (!Array.isArray(existing.spouseIds)) existing.spouseIds = [];
  if (!Array.isArray(target.spouseIds)) target.spouseIds = [];

  if (linkRole === 'child') {
    // existing becomes child of target
    if (isAncestorOf(existing.id, target.id)) {
      return res.status(400).json({
        error: 'No se puede asignar como hijo/a a alguien que ya es antepasado de esta persona.',
      });
    }
    const otherParent =
      otherParentId &&
      otherParentId !== target.id &&
      otherParentId !== existing.id &&
      treeData.people[otherParentId]
        ? treeData.people[otherParentId]
        : null;

    if (otherParent && isAncestorOf(existing.id, otherParent.id)) {
      return res.status(400).json({
        error: 'No se puede asignar como hijo/a a un antepasado del otro progenitor.',
      });
    }

    if (target.gender === 'female') {
      existing.motherId = target.id;
      if (otherParent) existing.fatherId = otherParent.id;
    } else {
      existing.fatherId = target.id;
      if (otherParent) existing.motherId = otherParent.id;
    }

    if (otherParent) {
      if (!Array.isArray(otherParent.spouseIds)) otherParent.spouseIds = [];
      if (!target.spouseIds.includes(otherParent.id)) target.spouseIds.push(otherParent.id);
      if (!otherParent.spouseIds.includes(target.id)) otherParent.spouseIds.push(target.id);
      target.updatedAt = now;
      otherParent.updatedAt = now;
    }
    existing.updatedAt = now;
  } else if (linkRole === 'father') {
    if (isAncestorOf(target.id, existing.id)) {
      return res.status(400).json({
        error: 'No se puede asignar como padre a un descendiente de esta persona.',
      });
    }
    target.fatherId = existing.id;
    target.updatedAt = now;
    if (target.motherId && treeData.people[target.motherId] && target.motherId !== existing.id) {
      const mother = treeData.people[target.motherId];
      if (!Array.isArray(mother.spouseIds)) mother.spouseIds = [];
      if (!mother.spouseIds.includes(existing.id)) mother.spouseIds.push(existing.id);
      if (!existing.spouseIds.includes(mother.id)) existing.spouseIds.push(mother.id);
      mother.updatedAt = now;
      existing.updatedAt = now;
    }
  } else if (linkRole === 'mother') {
    if (isAncestorOf(target.id, existing.id)) {
      return res.status(400).json({
        error: 'No se puede asignar como madre a un descendiente de esta persona.',
      });
    }
    target.motherId = existing.id;
    target.updatedAt = now;
    if (target.fatherId && treeData.people[target.fatherId] && target.fatherId !== existing.id) {
      const father = treeData.people[target.fatherId];
      if (!Array.isArray(father.spouseIds)) father.spouseIds = [];
      if (!father.spouseIds.includes(existing.id)) father.spouseIds.push(existing.id);
      if (!existing.spouseIds.includes(father.id)) existing.spouseIds.push(father.id);
      father.updatedAt = now;
      existing.updatedAt = now;
    }
  } else if (linkRole === 'spouse') {
    if (!target.spouseIds.includes(existing.id)) target.spouseIds.push(existing.id);
    if (!existing.spouseIds.includes(target.id)) existing.spouseIds.push(target.id);
    target.updatedAt = now;
    existing.updatedAt = now;
  } else if (linkRole === 'sibling') {
    if (!Array.isArray(target.siblingIds)) target.siblingIds = [];
    if (!Array.isArray(existing.siblingIds)) existing.siblingIds = [];
    const groupIds = new Set([target.id, ...target.siblingIds]);
    for (const memberId of groupIds) {
      const member = treeData.people[memberId];
      if (!member || member.id === existing.id) continue;
      if (!Array.isArray(member.siblingIds)) member.siblingIds = [];
      if (!member.siblingIds.includes(existing.id)) member.siblingIds.push(existing.id);
      if (!existing.siblingIds.includes(member.id)) existing.siblingIds.push(member.id);
      member.updatedAt = now;
    }
    if (!existing.fatherId && target.fatherId) existing.fatherId = target.fatherId;
    if (!existing.motherId && target.motherId) existing.motherId = target.motherId;
    existing.updatedAt = now;
  }

  saveTreeData(treeData);
  return res.json({ person: existing, tree: treeData });
});

// Update an existing person
app.patch('/api/people/:id', (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  if (!personId || !treeData.people[personId]) {
    return res.status(404).json({ error: 'Persona no encontrada.' });
  }

  const person = treeData.people[personId];
  const body = req.body || {};

  if (body.firstName !== undefined) person.firstName = sanitizeText(body.firstName, 120);
  if (body.lastName !== undefined) person.lastName = sanitizeText(body.lastName, 120);
  if (body.secondLastName !== undefined) {
    person.secondLastName = sanitizeText(body.secondLastName, 120);
  }
  if (body.firstSurnameItalic !== undefined) {
    person.firstSurnameItalic = Boolean(body.firstSurnameItalic);
  }
  if (body.secondSurnameItalic !== undefined) {
    person.secondSurnameItalic = Boolean(body.secondSurnameItalic);
  }
  if (body.gender !== undefined && ALLOWED_GENDERS.has(body.gender)) person.gender = body.gender;
  if (body.status !== undefined && ALLOWED_STATUSES.has(body.status)) person.status = body.status;
  if (body.birthDate !== undefined) person.birthDate = sanitizeText(body.birthDate, 160);
  if (body.birthPlace !== undefined) person.birthPlace = sanitizeText(body.birthPlace, 160);
  if (body.deathDate !== undefined) person.deathDate = sanitizeText(body.deathDate, 160);
  if (body.deathPlace !== undefined) person.deathPlace = sanitizeText(body.deathPlace, 160);
  if (body.occupation !== undefined) person.occupation = sanitizeText(body.occupation, 120);
  if (body.bio !== undefined) person.bio = sanitizeText(body.bio, 4000);

  if (body.fatherId !== undefined) {
    const cleanFather = sanitizeOptionalId(body.fatherId);
    if (cleanFather === personId) {
      return res.status(400).json({ error: 'Una persona no puede ser su propio padre.' });
    }
    const nextFather = cleanFather && treeData.people[cleanFather] ? cleanFather : null;
    if (nextFather !== person.fatherId && body.fatherLinkProposed === undefined) {
      person.fatherLinkProposed = false;
    }
    person.fatherId = nextFather;
  }

  if (body.motherId !== undefined) {
    const cleanMother = sanitizeOptionalId(body.motherId);
    if (cleanMother === personId) {
      return res.status(400).json({ error: 'Una persona no puede ser su propia madre.' });
    }
    const nextMother = cleanMother && treeData.people[cleanMother] ? cleanMother : null;
    if (nextMother !== person.motherId && body.motherLinkProposed === undefined) {
      person.motherLinkProposed = false;
    }
    person.motherId = nextMother;
  }

  if (body.fatherLinkProposed !== undefined) {
    person.fatherLinkProposed = Boolean(body.fatherLinkProposed);
  }

  if (body.motherLinkProposed !== undefined) {
    person.motherLinkProposed = Boolean(body.motherLinkProposed);
  }

  if (Array.isArray(body.proposedSpouseIds)) {
    const nextProposed = Array.from(
      new Set(
        body.proposedSpouseIds
          .map((sid) => sanitizeOptionalId(sid))
          .filter((sid) => sid && sid !== personId && Boolean(treeData.people[sid]))
      )
    );
    const prevProposed = Array.isArray(person.proposedSpouseIds) ? person.proposedSpouseIds : [];
    const nowIso = new Date().toISOString();

    for (const removedId of prevProposed) {
      if (!nextProposed.includes(removedId) && treeData.people[removedId]) {
        const other = treeData.people[removedId];
        if (Array.isArray(other.proposedSpouseIds)) {
          other.proposedSpouseIds = other.proposedSpouseIds.filter((sid) => sid !== personId);
          other.updatedAt = nowIso;
        }
      }
    }
    for (const addedId of nextProposed) {
      const other = treeData.people[addedId];
      if (other) {
        if (!Array.isArray(other.proposedSpouseIds)) other.proposedSpouseIds = [];
        if (!other.proposedSpouseIds.includes(personId)) {
          other.proposedSpouseIds.push(personId);
          other.updatedAt = nowIso;
        }
      }
    }
    person.proposedSpouseIds = nextProposed;
  }

  if (Array.isArray(body.spouseIds)) {
    const nextSpouseIds = Array.from(
      new Set(
        body.spouseIds
          .map((sid) => sanitizeOptionalId(sid))
          .filter((sid) => sid && sid !== personId && Boolean(treeData.people[sid]))
      )
    );
    const prevSpouseIds = Array.isArray(person.spouseIds) ? person.spouseIds : [];

    // Keep spouseIds bidirectional across both people
    for (const removedId of prevSpouseIds) {
      if (!nextSpouseIds.includes(removedId) && treeData.people[removedId]) {
        const other = treeData.people[removedId];
        if (Array.isArray(other.spouseIds)) {
          other.spouseIds = other.spouseIds.filter((sid) => sid !== personId);
          other.updatedAt = new Date().toISOString();
        }
      }
    }
    for (const addedId of nextSpouseIds) {
      const other = treeData.people[addedId];
      if (other) {
        if (!Array.isArray(other.spouseIds)) other.spouseIds = [];
        if (!other.spouseIds.includes(personId)) {
          other.spouseIds.push(personId);
          other.updatedAt = new Date().toISOString();
        }
      }
    }
    person.spouseIds = nextSpouseIds;
  }

  if (body.photoDocumentId !== undefined) {
    const cleanPhotoId = sanitizeOptionalId(body.photoDocumentId);
    if (!cleanPhotoId) {
      person.photoDocumentId = null;
    } else if (person.documents.some((d) => d.id === cleanPhotoId)) {
      person.photoDocumentId = cleanPhotoId;
    }
  }

  if (body.cardColor !== undefined) {
    person.cardColor = ALLOWED_CARD_COLORS.has(body.cardColor) ? body.cardColor : null;
  }

  if (body.isPrimaryChild !== undefined) {
    const nextPrimary = Boolean(body.isPrimaryChild);
    person.isPrimaryChild = nextPrimary;
    if (nextPrimary) {
      // Ensure only one sibling in the same sibling group is marked as primary child
      const nowIso = new Date().toISOString();
      const directSibs = new Set(person.siblingIds || []);
      for (const other of Object.values(treeData.people)) {
        if (other.id === person.id || !other.isPrimaryChild) continue;
        const sameFather = Boolean(person.fatherId && other.fatherId === person.fatherId);
        const sameMother = Boolean(person.motherId && other.motherId === person.motherId);
        const explicitSib =
          directSibs.has(other.id) || Boolean(other.siblingIds?.includes(person.id));
        if (sameFather || sameMother || explicitSib) {
          other.isPrimaryChild = false;
          other.updatedAt = nowIso;
        }
      }
    }
  }

  if (body.isPrimaryCouple !== undefined) {
    person.isPrimaryCouple = Boolean(body.isPrimaryCouple);
  }

  person.updatedAt = new Date().toISOString();
  saveTreeData(treeData);
  return res.json({ person, tree: treeData });
});

// Delete a person and clean up references + uploaded files
app.delete('/api/people/:id', (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  if (!personId || !treeData.people[personId]) {
    return res.status(404).json({ error: 'Persona no encontrada.' });
  }

  const allIds = Object.keys(treeData.people);
  if (allIds.length <= 1) {
    return res.status(400).json({ error: 'No se puede eliminar la última persona del árbol.' });
  }

  const person = treeData.people[personId];
  for (const doc of person.documents || []) {
    removeStoredFile(doc.storedName);
  }

  delete treeData.people[personId];

  // Clean up references in all remaining people
  for (const other of Object.values(treeData.people)) {
    if (other.fatherId === personId) other.fatherId = null;
    if (other.motherId === personId) other.motherId = null;
    if (Array.isArray(other.spouseIds)) {
      other.spouseIds = other.spouseIds.filter((sid) => sid !== personId);
    }
    if (Array.isArray(other.siblingIds)) {
      other.siblingIds = other.siblingIds.filter((sid) => sid !== personId);
    }
  }

  if (treeData.rootPersonId === personId) {
    treeData.rootPersonId = Object.keys(treeData.people)[0];
  }

  saveTreeData(treeData);
  return res.json({ tree: treeData });
});

// Add a note to a person
app.post('/api/people/:id/notes', (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  if (!personId || !treeData.people[personId]) {
    return res.status(404).json({ error: 'Persona no encontrada.' });
  }

  const content = sanitizeText(req.body?.content, 4000);
  if (!content) {
    return res.status(400).json({ error: 'El contenido de la nota es obligatorio.' });
  }

  const note = {
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    date: sanitizeText(req.body?.date, 160),
    title: sanitizeText(req.body?.title, 160),
    content,
    source: sanitizeText(req.body?.source, 200),
    createdAt: new Date().toISOString(),
  };

  const person = treeData.people[personId];
  person.notes.unshift(note);
  person.updatedAt = new Date().toISOString();
  saveTreeData(treeData);
  return res.status(201).json({ note, tree: treeData });
});

// Delete a note from a person
app.delete('/api/people/:id/notes/:noteId', (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  const noteId = sanitizeOptionalId(req.params.noteId);
  if (!personId || !treeData.people[personId] || !noteId) {
    return res.status(404).json({ error: 'Nota no encontrada.' });
  }

  const person = treeData.people[personId];
  person.notes = person.notes.filter((n) => n.id !== noteId);
  person.updatedAt = new Date().toISOString();
  saveTreeData(treeData);
  return res.json({ tree: treeData });
});

// Upload a document or photo attached to a person
// TODO(security): Malware scanning and active-content stripping (CDR) are not configured
// in this standalone self-hosted container. Only upload trusted family files.
app.post('/api/people/:id/documents', upload.single('file'), async (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  if (!personId || !treeData.people[personId]) {
    return res.status(404).json({ error: 'Persona no encontrada.' });
  }

  if (!req.file || !req.file.buffer) {
    return res.status(400).json({ error: 'No se ha adjuntado ningún archivo.' });
  }

  try {
    // Inspect magic bytes to verify actual file type
    const detected = await fileTypeFromBuffer(req.file.buffer);
    let verifiedMime = detected?.mime || '';

    if (!verifiedMime) {
      const extLower = path.extname(req.file.originalname || '').toLowerCase();
      if (extLower === '.txt' && isPlainTextBuffer(req.file.buffer)) {
        verifiedMime = 'text/plain';
      }
    }

    if (!ALLOWED_UPLOAD_TYPES.has(verifiedMime)) {
      return res.status(400).json({
        error:
          'Tipo de archivo no permitido. Formatos aceptados: PDF, PNG, JPG, WEBP, GIF o TXT.',
      });
    }

    const safeExt = ALLOWED_UPLOAD_TYPES.get(verifiedMime);
    const storedName = `${crypto.randomUUID()}${safeExt}`;
    const destPath = path.resolve(UPLOADS_DIR, storedName);

    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Ruta de destino no válida.' });
    }

    // Write file non-executable inside PV uploads directory
    fs.writeFileSync(destPath, req.file.buffer, { mode: 0o640 });

    const category = ALLOWED_DOC_CATEGORIES.has(req.body?.category)
      ? req.body.category
      : 'other';

    const originalName = sanitizeDisplayFilename(req.file.originalname);
    const title = sanitizeText(req.body?.title, 160) || originalName;

    const doc = {
      id: `d-${crypto.randomUUID().slice(0, 8)}`,
      storedName,
      originalName,
      mimeType: verifiedMime,
      size: req.file.size,
      title,
      category,
      date: sanitizeText(req.body?.date, 160),
      description: sanitizeText(req.body?.description, 1000),
      uploadedAt: new Date().toISOString(),
    };

    const person = treeData.people[personId];
    person.documents.unshift(doc);

    if (req.body?.setAsAvatar === 'true' && SAFE_PREVIEW_MIMES.has(verifiedMime)) {
      person.photoDocumentId = doc.id;
    }

    person.updatedAt = new Date().toISOString();
    saveTreeData(treeData);
    return res.status(201).json({ document: doc, tree: treeData });
  } catch {
    return res.status(500).json({ error: 'Error al procesar el archivo subido.' });
  }
});

// Delete an attached document
app.delete('/api/people/:id/documents/:docId', (req, res) => {
  const personId = sanitizeOptionalId(req.params.id);
  const docId = sanitizeOptionalId(req.params.docId);
  if (!personId || !treeData.people[personId] || !docId) {
    return res.status(404).json({ error: 'Documento no encontrado.' });
  }

  const person = treeData.people[personId];
  const doc = person.documents.find((d) => d.id === docId);
  if (doc) {
    removeStoredFile(doc.storedName);
  }
  person.documents = person.documents.filter((d) => d.id !== docId);
  if (person.photoDocumentId === docId) {
    person.photoDocumentId = null;
  }
  person.updatedAt = new Date().toISOString();
  saveTreeData(treeData);
  return res.json({ tree: treeData });
});

// Serve stored documents safely from outside the web root
app.get('/api/files/:storedName', (req, res) => {
  const safeName = path.basename(String(req.params.storedName || ''));
  if (!/^[a-f0-9-]{36}\.(pdf|png|jpg|webp|gif|txt)$/i.test(safeName)) {
    return res.status(400).json({ error: 'Identificador de archivo no válido.' });
  }

  const fullPath = path.resolve(UPLOADS_DIR, safeName);
  if (!fullPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Archivo no encontrado.' });
  }

  // Find metadata to obtain verified MIME type and original display name
  let meta = null;
  for (const person of Object.values(treeData.people)) {
    const found = (person.documents || []).find((d) => d.storedName === safeName);
    if (found) {
      meta = found;
      break;
    }
  }

  const mimeType = meta?.mimeType || 'application/octet-stream';
  const downloadName = sanitizeDisplayFilename(meta?.originalName || safeName);
  const isImagePreview = req.query.preview === '1' && SAFE_PREVIEW_MIMES.has(mimeType);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'private, max-age=86400');

  if (isImagePreview) {
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
  } else {
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  }

  return res.sendFile(fullPath);
});

// Handle multer upload errors cleanly
app.use((err, _req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'El archivo supera el límite máximo de 15 MB.' });
  }
  if (err) {
    return res.status(400).json({ error: 'Solicitud no válida.' });
  }
  return next();
});

// Serve built frontend static assets
if (fs.existsSync(STATIC_DIR)) {
  app.use(
    express.static(STATIC_DIR, {
      maxAge: '7d',
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        }
      },
    })
  );

  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(STATIC_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`Marzoa López de Pablo server listening on http://${HOST}:${PORT} (DATA_DIR=${DATA_DIR})`);
});
