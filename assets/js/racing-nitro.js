export const NITRO_RULES = Object.freeze({
  drainPerSecond:.32, rechargePerSecond:.045, driftRechargePerSecond:.16,
  recoverySeconds:2.5, minimumCharge:.25, minimumSpeedRatio:.1
});

// Um único estado atende teclado, toque e controle. Segurar após esgotar não rearma o nitro.
export function stepNitro(player, requested, dt, {capacity=1,speedRatio=0,drifting=false,throttle=true,braking=false}={}) {
  const rules=NITRO_RULES, wasBoosting=player.boost===true;
  player.nitro=Math.max(0,Math.min(1,Number(player.nitro)||0));
  player.nitroCooldown=Math.max(0,(player.nitroCooldown||0)-dt);
  if(!requested)player.nitroNeedsRelease=false;
  const canStart=player.nitro>=rules.minimumCharge&&!player.nitroNeedsRelease&&player.nitroCooldown===0;
  const canContinue=wasBoosting&&player.nitro>0;
  player.boost=!!(requested&&throttle&&!braking&&speedRatio>rules.minimumSpeedRatio&&(canContinue||canStart));
  if(player.boost) {
    player.nitro=Math.max(0,player.nitro-dt*rules.drainPerSecond/Math.max(.1,capacity));
    if(player.nitro===0) {
      player.boost=false;
      player.nitroNeedsRelease=true;
      player.nitroCooldown=rules.recoverySeconds;
    }
  } else {
    if(wasBoosting)player.nitroCooldown=rules.recoverySeconds;
    // Nenhuma recarga ao segurar N₂O, mesmo em baixa velocidade.
    if(!requested&&player.nitroCooldown===0)
      player.nitro=Math.min(1,player.nitro+dt*(drifting?rules.driftRechargePerSecond:rules.rechargePerSecond));
  }
  return player.boost;
}
