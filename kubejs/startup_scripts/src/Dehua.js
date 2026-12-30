StartupEvents.registry('entity_type', event => {
    const Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')
    const dehua = event.create('kubejs:dehua', 'entityjs:mob')
        .mobCategory('monster')
        .sized(0.9, 1.95)
        .isPushable(false)
        .eggItem(egg => egg.backgroundColor(0x9aceff).highlightColor(0xcb1522))
        .attributes(attributes => {
            attributes.add(Attributes.MAX_HEALTH, 10)
            attributes.add(Attributes.MOVEMENT_SPEED, 0.28)
            attributes.add(Attributes.FOLLOW_RANGE, 32)
            attributes.add(Attributes.ATTACK_DAMAGE, 3)
        })
        .onAddedToWorld(mob => {
            // NoAI 会同步到客户端。解冻标记随实体存档，重新加载时不再冰冻。
            if (!mob.level.isClientSide()) {
                mob.setNoAi(!mob.persistentData.getBoolean('DehuaThawed'))
            }
        })
        .tick(mob => {
            if (mob.level.isClientSide() || !mob.isNoAi() || !mob.isAlive()) return

            // 原版检测使用三维距离平方严格小于半径平方，排除旁观者和死亡玩家。
            if (mob.level.hasNearbyAlivePlayer(mob.x, mob.y, mob.z, 2)) {
                mob.persistentData.putBoolean('DehuaThawed', true)
                mob.setNoAi(false)
            } else {
                // 冰冻时抵消水平推力，仍可自然落地。
                let motion = mob.getDeltaMovement()
                if (motion.horizontalDistanceSqr() > 0) {
                    mob.setDeltaMovement(motion.multiply(0, 1, 0))
                }
            }
        })

    if (!Platform.isClientEnvironment()) return

    const Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
    const Axis = Java.loadClass('com.mojang.math.Axis')
    const Mth = Java.loadClass('net.minecraft.util.Mth')
    dehua.setRenderType('cutout')
        .modelResource(mob => 'kubejs:geo/entity/dehua.geo.json')
        .animationResource(mob => 'kubejs:animations/entity/dehua.animation.json')
        .textureResource(mob => mob.isNoAi()
            ? 'kubejs:textures/entity/dehua_frozen.png'
            : 'kubejs:textures/entity/dehua.png')
        .scaleModelForRender(ctx => {
            // 抵消 GeckoLib 的身体转向，让面片始终竖直朝向镜头。
            const mob = ctx.entity
            const yaw = Mth.rotLerp(ctx.partialTick, mob.yBodyRotO, mob.yBodyRot)
            const camera = Minecraft.getInstance().gameRenderer.getMainCamera()
            ctx.poseStack.mulPose(Axis.YP.rotationDegrees(yaw - camera.getYRot() - 180))

            // 两张贴图的透明边距不同，按衣摆和冰块底边对齐地面。
            if (mob.isNoAi()) {
                ctx.poseStack.translate(0, -0.14, 0)
            } else {
                ctx.poseStack.translate(0, -0.075, 0)
                ctx.poseStack.scale(0.79, 0.79, 0.79)
            }
        })
})
