/**
 * 文档云端同步服务
 *
 * 流程：
 *   编辑器变更 → 立即写入 IndexedDB → 防抖 2s → PATCH API
 *   ↓ 失败 → 加入重试队列 → 网络恢复后自动重试
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

interface SyncEntry {
  documentId: string
  title: string
  content: string
  updatedAt: number
  synced: boolean
}

// ============================
// 简易 IndexedDB 封装
// ============================
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ai-writer-docs', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('documents', { keyPath: 'documentId' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function setLocal(id: string, data: { title: string; content: string }): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', 'readwrite')
    const store = tx.objectStore('documents')
    store.put({ documentId: id, ...data, updatedAt: Date.now(), synced: false })
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

async function markSynced(id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', 'readwrite')
    const store = tx.objectStore('documents')
    const req = store.get(id)
    req.onsuccess = () => {
      if (req.result) {
        req.result.synced = true
        store.put(req.result)
      }
    }
    tx.oncomplete = () => { db.close(); resolve() }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

async function getUnsynced(): Promise<SyncEntry[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', 'readonly')
    const store = tx.objectStore('documents')
    const req = store.getAll()
    req.onsuccess = () => { db.close(); resolve(req.result.filter((e: SyncEntry) => !e.synced)) }
    req.onerror = () => { db.close(); reject(req.error) }
  })
}

// ============================
// 同步服务
// ============================
class DocumentSyncService {
  private timers = new Map<string, ReturnType<typeof setTimeout>>()
  private syncing = new Set<string>()

  /**
   * 编辑器内容变更时调用
   * → 立即存 IndexedDB → 2s 后同步云端
   */
  onChange(documentId: string, title: string, content: string) {
    // 立即写入本地 IndexedDB
    setLocal(documentId, { title, content }).catch(() => {})

    // 清除旧的防抖定时器
    const existing = this.timers.get(documentId)
    if (existing) clearTimeout(existing)

    // 2s 后尝试云端同步
    const timer = setTimeout(() => this.syncToServer(documentId), 2000)
    this.timers.set(documentId, timer)
  }

  /**
   * 立即同步（手动保存）
   */
  async saveNow(documentId: string) {
    const db = await openDB()
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction('documents', 'readonly')
      const store = tx.objectStore('documents')
      const req = store.get(documentId)
      req.onsuccess = async () => {
        db.close()
        if (req.result) {
          await this.pushToServer(documentId, req.result.title, req.result.content)
          resolve()
        } else {
          resolve()
        }
      }
      req.onerror = () => { db.close(); reject(tx.error) }
    })
  }

  /**
   * 同步单个文档到云端
   */
  private async syncToServer(documentId: string) {
    if (this.syncing.has(documentId)) return

    const db = await openDB()
    try {
      const entry = await new Promise<SyncEntry | undefined>((resolve) => {
        const tx = db.transaction('documents', 'readonly')
        const store = tx.objectStore('documents')
        const req = store.get(documentId)
        req.onsuccess = () => resolve(req.result as SyncEntry | undefined)
        tx.oncomplete = () => db.close()
      })

      if (entry && !entry.synced) {
        this.syncing.add(documentId)
        await this.pushToServer(documentId, entry.title, entry.content)
        this.syncing.delete(documentId)
      }
    } catch {
      this.syncing.delete(documentId)
    }
  }

  /**
   * 推送到服务器
   */
  private async pushToServer(documentId: string, title: string, content: string): Promise<boolean> {
    const token = localStorage.getItem('accessToken')
    if (!token) return false

    try {
      const res = await fetch(`${API_BASE}/api/documents/${documentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, content }),
      })

      if (!res.ok) {
        // Token 过期，尝试刷新
        if (res.status === 401) {
          const newToken = await refreshToken()
          if (newToken) {
            const retry = await fetch(`${API_BASE}/api/documents/${documentId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newToken}` },
              body: JSON.stringify({ title, content }),
            })
            if (retry.ok) {
              await markSynced(documentId)
              return true
            }
          }
        }
        return false
      }

      await markSynced(documentId)
      return true
    } catch {
      // 网络错误 → 保留在 IndexedDB 中等待重试
      return false
    }
  }

  /**
   * 网络恢复时重试所有未同步的文档
   */
  async retryAll() {
    const unsynced = await getUnsynced()
    for (const entry of unsynced) {
      await this.pushToServer(entry.documentId, entry.title, entry.content)
    }
  }
}

async function refreshToken(): Promise<string | null> {
  const rt = localStorage.getItem('refreshToken')
  if (!rt) return null
  try {
    const r = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${rt}` },
    })
    const d = await r.json()
    if (d.success) {
      localStorage.setItem('accessToken', d.data.accessToken)
      return d.data.accessToken
    }
  } catch {}
  return null
}

// 单例导出
export const docSync = new DocumentSyncService()

// 监听网络恢复
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    docSync.retryAll()
  })
}
