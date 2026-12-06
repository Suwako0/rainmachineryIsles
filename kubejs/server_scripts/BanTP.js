
// ============================================================
// KubeJS 6 脚本 —— 全局禁用 TP 传送指令（支持 /tpdev 开关）
// 适用: Minecraft 1.21.1 / NeoForge / KubeJS 6
// 位置: kubejs/server_scripts/BanTP.js
// 生效: /reload 或重启服务器
// ============================================================

// ---------- 配置 ----------
const BAN_NAMES = ['tp', 'teleport']

// 控制台 / 命令方块 / 数据包内部调用是否放行
const ALLOW_CONSOLE = false

// OP（权限 >= 2）是否放行
const ALLOW_OP = false

// 玩家白名单
const ALLOW_LIST = []

// 被拦截时的提示
const DENY_TEXT = '[浮岛遐游] /tp 传送指令已被全局禁用，请使用整合包支持的移动方式'

// /tpdev 状态提示
const ENABLE_TEXT = '[浮岛遐游] TP 已全局启用！'
const DISABLE_TEXT = '[浮岛遐游] TP 已全局禁用！'

// ---------- 全局状态 ----------
// false = 禁用 TP
// true = 启用 TP
// 默认重启服务器后恢复禁用
let TP_ENABLED = false

// ---------- 工具函数 ----------

function mainCommandName(raw) {
    let s = String(raw == null ? '' : raw).trim()
    if (s.startsWith('/')) s = s.slice(1).trim()

    let first = s.split(/\s+/)[0] || ''
    const colon = first.lastIndexOf(':')

    if (colon !== -1) first = first.slice(colon + 1)

    return first.toLowerCase()
}

function senderName(player) {
    if (!player) return ''

    try {
        if (player.username)
            return String(player.username).toLowerCase()
    } catch (e) {}

    try {
        if (player.getGameProfile && player.getGameProfile())
            return String(player.getGameProfile().getName()).toLowerCase()
    } catch (e) {}

    try {
        if (player.getName)
            return String(player.getName()).toLowerCase()
    } catch (e) {}

    return ''
}

function isBanned(event) {
    const name = mainCommandName(event.commandName || event.input)

    if (BAN_NAMES.includes(name)) return true

    // 防止通过 /execute run tp 绕过
    const raw = String(event.input || '').replace(/^\//, '')

    if (mainCommandName(raw) !== 'execute') return false

    const alt = BAN_NAMES
        .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|')

    return new RegExp(
        '\\brun\\s+(?:[\\w.-]+:)?(?:' + alt + ')\\b',
        'i'
    ).test(raw)
}

// ============================================================
// /tpdev —— 全局 TP 开关
// ============================================================

ServerEvents.command(event => {
    const commandName = mainCommandName(
        event.commandName || event.input
    )

    if (commandName !== 'tpdev') return

    let source = null

    try {
        source = event.getParseResults()
            .getContext()
            .getSource()
    } catch (e) {}

    let player = null

    if (source) {
        try {
            player = source.player || source.getPlayer()
        } catch (e) {}
    }

    // 仅允许 OP 使用 /tpdev
    if (player) {
        let isOp = false

        try {
            isOp = source.hasPermission(2)
        } catch (e) {}

        if (!isOp) {
            player.tell(Component.red('[浮岛遐游] 只有 OP 可以使用 /tpdev！'))
            event.cancel()
            return
        }
    }

    // 控制台也允许使用 /tpdev
    TP_ENABLED = !TP_ENABLED

    if (player) {
        player.tell(
            Component.green(
                TP_ENABLED ? ENABLE_TEXT : DISABLE_TEXT
            )
        )
    }

    event.cancel()
})

// ============================================================
// 全局 TP 封禁
// ============================================================

ServerEvents.command(event => {
    // TP 已启用，不进行封禁
    if (TP_ENABLED) return

    if (!isBanned(event)) return

    let source = null

    try {
        source = event.getParseResults()
            .getContext()
            .getSource()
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
        return
    }

    event.cancel()
})
