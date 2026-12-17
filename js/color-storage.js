/**
 * ColorAid — Armazenamento Local de Amostras (color-storage.js)
 * Persistência independente da interface usando IndexedDB (com fallback seguro em memória
 * quando IndexedDB não está disponível ou falha ao abrir).
 * Garante transações atômicas em importações em lote, tratamento de QuotaExceededError,
 * eventos blocked/versionchange e validação rigorosa de backup JSON.
 */

import { validateHex, validateRgb } from './color-converter.js';
import { analyzeColor } from './color-engine.js';

const DB_NAME = 'ColorAidDB';
const DB_VERSION = 1;
const STORE_NAME = 'samples';
const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_SAMPLES = 5000;
const VALID_SOURCES = Object.freeze(['live-camera', 'photo-picker', 'imported']);

function generateId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `sample-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function classifyStorageError(err, fallbackMessage) {
  const name = err?.name || '';
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    const quotaErr = new Error(
      'Armazenamento local cheio. Exclua amostras antigas ou exporte um backup antes de salvar novas cores.'
    );
    quotaErr.name = 'QuotaExceededError';
    return quotaErr;
  }
  if (err instanceof Error) {
    return err;
  }
  return new Error(fallbackMessage);
}

/**
 * Valida e normaliza uma amostra de cor antes de persistir.
 * Recalcula campos técnicos faltantes via analyzeColor para manter integridade.
 */
export function normalizeSample(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('Amostra de cor inválida.');
  }

  let baseColor;
  if (raw.rgb) {
    baseColor = validateRgb(raw.rgb);
  } else if (raw.hex) {
    baseColor = validateHex(raw.hex);
  } else {
    throw new RangeError('Amostra deve conter RGB ou HEX válido.');
  }

  const analysis = analyzeColor(baseColor);
  const source = VALID_SOURCES.includes(raw.source) ? raw.source : 'live-camera';
  const createdAt =
    typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : new Date().toISOString();

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : generateId(),
    hex: analysis.hex,
    rgb: analysis.rgb,
    hsl: analysis.hsl,
    hsv: analysis.hsv,
    cmyk: analysis.cmyk,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : analysis.name,
    category:
      typeof raw.category === 'string' && raw.category.trim()
        ? raw.category.trim()
        : analysis.category,
    description:
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : analysis.description,
    deltaE: typeof raw.deltaE === 'number' && Number.isFinite(raw.deltaE) ? raw.deltaE : analysis.deltaE,
    approximate: typeof raw.approximate === 'boolean' ? raw.approximate : analysis.approximate,
    ambiguous: typeof raw.ambiguous === 'boolean' ? raw.ambiguous : analysis.ambiguous,
    alternativeName: raw.alternativeName ?? analysis.alternativeName ?? null,
    source,
    favorite: Boolean(raw.favorite),
    createdAt,
  };
}

/**
 * Adaptador IndexedDB nativo com criação/migração de object store, índices,
 * tratamento de blocked/versionchange e operações em lote atômicas.
 */
function createIndexedDbAdapter() {
  let dbPromise = null;

  function openDb() {
    if (dbPromise) {
      return dbPromise;
    }

    dbPromise = new Promise((resolve, reject) => {
      let request;
      try {
        request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        dbPromise = null;
        reject(classifyStorageError(err, 'Falha ao iniciar abertura do IndexedDB.'));
        return;
      }

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('hex', 'hex', { unique: false });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('favorite', 'favorite', { unique: false });
          store.createIndex('source', 'source', { unique: false });
        }
      };

      request.onblocked = () => {
        dbPromise = null;
        reject(
          new Error(
            'Banco local bloqueado por outra aba aberta do ColorAid. Feche abas duplicadas e tente novamente.'
          )
        );
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        reject(classifyStorageError(request.error, 'Falha ao abrir IndexedDB.'));
      };
    });

    return dbPromise;
  }

  async function runTx(mode, operation) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(STORE_NAME, mode);
      } catch (err) {
        reject(classifyStorageError(err, 'Falha ao iniciar transação IndexedDB.'));
        return;
      }

      const store = tx.objectStore(STORE_NAME);
      let result;

      try {
        const req = operation(store);
        if (req && typeof req === 'object' && 'onsuccess' in req) {
          req.onsuccess = () => {
            result = req.result;
          };
          req.onerror = () =>
            reject(classifyStorageError(req.error, 'Erro na operação do IndexedDB.'));
        }
      } catch (err) {
        try {
          tx.abort();
        } catch {
          // Ignora se a transação já foi finalizada.
        }
        reject(classifyStorageError(err, 'Erro ao executar operação no IndexedDB.'));
        return;
      }

      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(classifyStorageError(tx.error, 'Transação IndexedDB falhou.'));
      tx.onabort = () => reject(classifyStorageError(tx.error, 'Transação IndexedDB abortada.'));
    });
  }

  return {
    backend: 'indexeddb',
    async init() {
      await openDb();
    },
    async getAll() {
      const items = await runTx('readonly', (store) => store.getAll());
      return Array.isArray(items) ? items : [];
    },
    async getById(id) {
      return (await runTx('readonly', (store) => store.get(id))) || null;
    },
    async put(item) {
      await runTx('readwrite', (store) => store.put(item));
      return item;
    },
    async putMany(items) {
      await runTx('readwrite', (store) => {
        for (const item of items) {
          store.put(item);
        }
      });
    },
    async replaceAll(items) {
      // Transação única atômica: se qualquer put falhar (ex.: QuotaExceededError),
      // o clear() sofre rollback automático e nenhum dado anterior é perdido.
      await runTx('readwrite', (store) => {
        store.clear();
        for (const item of items) {
          store.put(item);
        }
      });
    },
    async delete(id) {
      await runTx('readwrite', (store) => store.delete(id));
    },
    async clear() {
      await runTx('readwrite', (store) => store.clear());
    },
  };
}

/**
 * Adaptador em memória para testes unitários ou ambientes sem IndexedDB.
 */
export function createMemoryStorageAdapter() {
  const map = new Map();
  return {
    backend: 'memory',
    async init() {},
    async getAll() {
      return Array.from(map.values()).map((item) => ({ ...item }));
    },
    async getById(id) {
      const found = map.get(id);
      return found ? { ...found } : null;
    },
    async put(item) {
      map.set(item.id, { ...item });
      return { ...item };
    },
    async putMany(items) {
      for (const item of items) {
        map.set(item.id, { ...item });
      }
    },
    async replaceAll(items) {
      const next = new Map();
      for (const item of items) {
        next.set(item.id, { ...item });
      }
      map.clear();
      next.forEach((v, k) => map.set(k, v));
    },
    async delete(id) {
      map.delete(id);
    },
    async clear() {
      map.clear();
    },
  };
}

function createDefaultAdapter() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined') {
    return createIndexedDbAdapter();
  }
  return createMemoryStorageAdapter();
}

/**
 * Valida um backup JSON exportado pelo ColorAid.
 * Rejeita JSON malformado, backups acima do limite seguro e deduplica IDs internos repetidos.
 */
export function validateBackupPayload(input) {
  let parsed = input;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      throw new SyntaxError('Arquivo JSON inválido ou corrompido.');
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new TypeError('Estrutura de backup inválida.');
  }
  if (parsed.app !== 'ColorAid') {
    throw new RangeError('Este arquivo não pertence ao backup do ColorAid.');
  }
  if (!Array.isArray(parsed.samples)) {
    throw new RangeError('Backup inválido: lista de amostras ausente.');
  }
  if (parsed.samples.length > MAX_BACKUP_SAMPLES) {
    throw new RangeError(
      `Backup excede o limite de ${MAX_BACKUP_SAMPLES} amostras suportado por importação.`
    );
  }

  const seenIds = new Set();
  const normalizedSamples = [];

  for (const item of parsed.samples) {
    const normalized = normalizeSample(item);
    if (seenIds.has(normalized.id)) {
      continue;
    }
    seenIds.add(normalized.id);
    normalizedSamples.push(normalized);
  }

  return {
    schemaVersion: Number(parsed.schemaVersion) || BACKUP_SCHEMA_VERSION,
    exportedAt: parsed.exportedAt || null,
    samples: normalizedSamples,
  };
}

/**
 * Cria a instância do repositório de cores.
 */
export function createColorStorage(initialAdapter = createDefaultAdapter()) {
  let adapter = initialAdapter;
  let usingFallback = adapter.backend === 'memory';
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Isola erro de um assinante para não quebrar os demais.
      }
    });
  }

  function sortByRecent(list) {
    return list.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  return {
    getBackendName() {
      return adapter.backend;
    },

    isUsingFallback() {
      return usingFallback;
    },

    async init() {
      try {
        await adapter.init();
      } catch (err) {
        if (adapter.backend !== 'memory') {
          // Recua efetivamente para memória em runtime para não deixar o app quebrado
          adapter = createMemoryStorageAdapter();
          usingFallback = true;
          await adapter.init();
          throw err;
        }
        throw err;
      }
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async getAllSamples() {
      const all = await adapter.getAll();
      return sortByRecent(all);
    },

    async getSampleById(id) {
      if (!id) return null;
      return adapter.getById(id);
    },

    async saveSample(rawSample, { dedupeWindowMs = 3000 } = {}) {
      const normalized = normalizeSample(rawSample);

      if (dedupeWindowMs > 0) {
        const existingAll = await adapter.getAll();
        const nowMs = Date.parse(normalized.createdAt);
        const duplicate = existingAll.find(
          (item) =>
            item.hex === normalized.hex &&
            item.source === normalized.source &&
            Math.abs(nowMs - Date.parse(item.createdAt)) <= dedupeWindowMs
        );
        if (duplicate) {
          return { sample: duplicate, deduplicated: true };
        }
      }

      await adapter.put(normalized);
      notify();
      return { sample: normalized, deduplicated: false };
    },

    async updateSample(id, partial) {
      const existing = await adapter.getById(id);
      if (!existing) {
        return null;
      }
      const updated = normalizeSample({ ...existing, ...partial, id: existing.id });
      await adapter.put(updated);
      notify();
      return updated;
    },

    async toggleFavorite(id) {
      const existing = await adapter.getById(id);
      if (!existing) {
        return null;
      }
      const updated = { ...existing, favorite: !existing.favorite };
      await adapter.put(updated);
      notify();
      return updated;
    },

    async deleteSample(id) {
      await adapter.delete(id);
      notify();
    },

    async clearAllSamples() {
      await adapter.clear();
      notify();
    },

    async searchSamples({ query = '', category = 'all', favoritesOnly = false } = {}) {
      const all = await this.getAllSamples();
      const q = query.trim().toLowerCase();

      return all.filter((item) => {
        if (favoritesOnly && !item.favorite) {
          return false;
        }
        if (category && category !== 'all' && item.category !== category) {
          return false;
        }
        if (!q) {
          return true;
        }
        return (
          item.name.toLowerCase().includes(q) ||
          item.hex.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      });
    },

    async exportBackup() {
      const samples = await this.getAllSamples();
      return {
        app: 'ColorAid',
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        count: samples.length,
        samples,
      };
    },

    /**
     * Importa backup JSON validado de forma atômica.
     * - mode='merge': preserva registros existentes e adiciona apenas IDs novos em lote único.
     * - mode='replace': substitui tudo em uma única transação atômica (rollback automático em erro).
     */
    async importBackup(jsonOrObj, { mode = 'merge' } = {}) {
      const validated = validateBackupPayload(jsonOrObj);

      if (mode === 'replace') {
        if (typeof adapter.replaceAll === 'function') {
          await adapter.replaceAll(validated.samples);
        } else {
          await adapter.clear();
          for (const sample of validated.samples) {
            await adapter.put(sample);
          }
        }
        notify();
        return {
          mode: 'replace',
          added: validated.samples.length,
          skipped: 0,
          total: validated.samples.length,
        };
      }

      const existing = await adapter.getAll();
      const existingIds = new Set(existing.map((item) => item.id));
      const toInsert = [];
      let skipped = 0;

      for (const sample of validated.samples) {
        if (existingIds.has(sample.id)) {
          skipped += 1;
          continue;
        }
        toInsert.push(sample);
        existingIds.add(sample.id);
      }

      if (toInsert.length > 0) {
        if (typeof adapter.putMany === 'function') {
          await adapter.putMany(toInsert);
        } else {
          for (const sample of toInsert) {
            await adapter.put(sample);
          }
        }
        notify();
      }

      return {
        mode: 'merge',
        added: toInsert.length,
        skipped,
        total: existingIds.size,
      };
    },
  };
}

export const colorStorage = createColorStorage();

export async function initColorStorage() {
  await colorStorage.init();
  return colorStorage;
}
