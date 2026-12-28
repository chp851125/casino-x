/** 長期設定（暱稱、靜音）存在 cookie，7 天沒玩就過期。遊戲進度一律不存。 */
type CookieKey = 'cx-name' | 'cx-muted'
const MAX_AGE = 7 * 24 * 60 * 60

/** 沒有資料、內容損毀或 cookie 被停用時都是 null。 */
export function readCookie(key: CookieKey): string | null {
  try {
    const found = document.cookie.split('; ').find(c => c.startsWith(`${key}=`))
    return found === undefined ? null : decodeURIComponent(found.slice(key.length + 1))
  } catch {
    return null
  }
}

export function writeCookie(key: CookieKey, value: string) {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    // 同網域還有其他遊戲，用 Path 隔開
    document.cookie = `${key}=${encodeURIComponent(value)}; Max-Age=${MAX_AGE}; Path=${import.meta.env.BASE_URL}; SameSite=Lax${secure}`
  } catch {
    /* 略過 */
  }
}
