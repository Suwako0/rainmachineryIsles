// ============================================================
// KubeJS 6 脚本 —— 全局禁用 TP 传送指令
// 适用: Minecraft 1.21.1 / NeoForge / KubeJS 6
// 位置: kubejs/server_scripts/BanTP.js
// 生效: /reload 或重启服务器
// ============================================================

// ---------- 配置 ----------
// 要封禁的指令主名（不带斜杠，已自动忽略 minecraft: 等命名空间前缀）
const BAN_NAMES = ['tp', 'teleport']

// 控制台 / 命令方块 / 数据包内部调用是否放行
// false = 连控制台和命令方块也一起封（真正的"全局"）
const ALLOW_CONSOLE = false

// OP（权限 >= 2）是否放行。false = OP 也照封不误
const ALLOW_OP = false

// 玩家白名单（小写），留空数组 = 没有任何例外
// 例如 ['suwakodong', 'admin'] 可让指定玩家继续使用
const ALLOW_LIST = []

// 被拦截时发给玩家的提示
const DENY_TEXT = '[浮岛遐游] /tp 传送指令已被全局禁用，请使用整合包支持的移动方式'
// --------------------------

/** 从原始输入里取出指令主名，去掉 / 、命名空间前缀与参数 */
function mainCommandName(raw) {
    let s = String(raw == null ? '' : raw).trim()
    if (s.startsWith('/')) s = s.slice(1).trim()
    let first = s.split(/\s+/)[0] || ''
    const colon = first.lastIndexOf(':')
    if (colon !== -1) first = first.slice(colon + 1)
    return first.toLowerCase()
}

/** 取得发送者名字，兼容不同版本的 API */
function senderName(player) {
    if (!player) return ''
    try {
        if (player.username) return String(player.username).toLowerCase()
    } catch (e) {}
    try {
        if (player.getGameProfile && player.getGameProfile()) {
            return String(player.getGameProfile().getName()).toLowerCase()
        }
    } catch (e) {}
    try {
        if (player.getName) return String(player.getName()).toLowerCase()
    } catch (e) {}
    return ''
}

/** 是否命中封禁规则 */
function isBanned(event) {
    const name = mainCommandName(event.commandName || event.input)
    if (BAN_NAMES.includes(name)) return true

    // 堵住 /execute as @p run tp @s ... 这类绕过（仅当顶层命令是 execute，
    // 避免误伤 /say run tp 之类的聊天内容）
    const raw = String(event.input || '').replace(/^\//, '')
    if (mainCommandName(raw) !== 'execute') return false
    const alt = BAN_NAMES.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
    return new RegExp('\\brun\\s+(?:[\\w.-]+:)?(?:' + alt + ')\\b', 'i').test(raw)
}

ServerEvents.command(event => {
    if (!isBanned(event)) return

    // 取命令来源：console / 命令方块 / 玩家
    let source = null
    try {
        source = event.getParseResults().getContext().getSource()
    } catch (e) {}

    let player = null
    if (source) {
        try {
            player = source.player || source.getPlayer()
        } catch (e) {}
    }

    if (player) {
        if (ALLOW_LIST.includes(senderName(player))) return
        if (ALLOW_OP) {
            let isOp = false
            try {
                isOp = source.hasPermission(2)
            } catch (e) {}
            if (isOp) return
        }
        player.tell(Component.red(DENY_TEXT))
    } else if (ALLOW_CONSOLE) {
        // 非玩家来源（控制台 / 命令方块 / 数据包）按配置放行
        return
    }

    // 关键：cancel() 会同时取消底层 NeoForge CommandEvent，指令不会执行
    event.cancel()
})
