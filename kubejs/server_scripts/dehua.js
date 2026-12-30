// 冰冻时 NoAI 会暂停这两组目标，解冻后才开始索敌和近战。
EntityJSEvents.addGoals('kubejs:dehua', event => {
    const Player = Java.loadClass('net.minecraft.world.entity.player.Player')
    event.nearestAttackableTarget(1, Player, 1, false, false, null)
})

EntityJSEvents.addGoalSelectors('kubejs:dehua', event => {
    event.meleeAttack(1, 1.0, true)
})
