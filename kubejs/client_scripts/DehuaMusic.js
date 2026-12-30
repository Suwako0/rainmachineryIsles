// 两首歌都是立体声，按玩家距离手动衰减，避免依赖 OpenAL 的单声道定位。
const DehuaMusic = (() => {
    const Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    const MobJS = Java.loadClass('net.liopyu.entityjs.entities.living.entityjs.MobEntityJS')
    const Loop = Java.loadClass('net.minecraft.client.resources.sounds.AbstractTickableSoundInstance')
    const Attenuation = Java.loadClass('net.minecraft.client.resources.sounds.SoundInstance$Attenuation')
    const Source = Java.loadClass('net.minecraft.sounds.SoundSource')
    const SoundEvent = Java.loadClass('net.minecraft.sounds.SoundEvent')
    const Id = Java.loadClass('net.minecraft.resources.ResourceLocation')
    const RandomSource = Java.loadClass('net.minecraft.util.RandomSource')

    const radius = 12
    const maxVolume = 0.25
    const frozen = SoundEvent.createVariableRangeEvent(Id.parse('kubejs:dehua1'))
    const thawed = SoundEvent.createVariableRangeEvent(Id.parse('kubejs:dehua2'))
    let playing = null
    let track = null
    let volume = 0

    function stop() {
        if (playing != null) Minecraft.getInstance().getSoundManager().stop(playing)
        playing = null
        track = null
        volume = 0
    }

    function update() {
        const mc = Minecraft.getInstance()
        const player = mc.player
        if (!player || !mc.level || !player.isAlive() ||
            !mc.options.getSoundSourceVolume(Source.MUSIC) || !mc.options.getSoundSourceVolume(Source.MASTER)) {
            stop()
            return
        }

        // 只播最近一只德华，同一状态下更换最近实体不打断当前音乐。
        let nearestSq = radius * radius
        let next = null
        for (let mob of mc.level.getEntitiesOfClass(MobJS, player.getBoundingBox().inflate(radius))) {
            // 新实体的 NoAI 标记可能晚于生成包到达，等两刻再选择曲目。
            if (mob.type != 'kubejs:dehua' || mob.tickCount < 2 || !mob.isAlive() || mob.isSilent()) continue
            // 直接用坐标差，避开整合包中 distanceTo(Entity/Vec3) 的重载冲突。
            let dx = player.getX() - mob.getX()
            let dy = player.getY() - mob.getY()
            let dz = player.getZ() - mob.getZ()
            let dSq = dx * dx + dy * dy + dz * dz
            if (dSq < nearestSq) {
                nearestSq = dSq
                next = mob.isNoAi() ? frozen : thawed
            }
        }
        if (!next) {
            stop()
            return
        }

        const sounds = mc.getSoundManager()
        if (next !== track || (playing != null && !sounds.isActive(playing))) stop()
        const gain = 1 - Math.sqrt(nearestSq) / radius
        volume = maxVolume * gain * gain
        if (playing != null) return

        track = next
        playing = new JavaAdapter(Loop, {
            tick: () => {},
            isLooping: () => true,
            isRelative: () => true,
            getAttenuation: () => Attenuation.NONE,
            getVolume: () => volume
        }, track, Source.MUSIC, RandomSource.create())
        sounds.play(playing)
    }

    return { update: update, stop: stop }
})()

ClientEvents.tick(() => DehuaMusic.update())
ClientEvents.loggedOut(() => DehuaMusic.stop())
