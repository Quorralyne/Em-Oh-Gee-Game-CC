// ───────────────────────── cup 2: absolute stages 4-7 (snow pass, jungle river, volcano, city at night) ─────────────────────────
// Registers the second cup's tables next to the first cup's: BI[4..7] (HUD), BIO[4..7] (lighting, ground, panorama shader, scenery
// placement), OT (obstacle types) and the spawn tables. STAGE_OBS[0..3] is what genRace() reads for the four slots of the strip:
// it answers with the rows of the cup being generated (cup.race is set before every newRace); rows 4-7 are also there by absolute index.
const PROP_CFG2 = Object.assign({}, SJ_PROP_CFG, PROP_META_VOLCANO, CITY_PROPCFG);
{
  // one panorama program per stage with the stage switch folded to a constant: each compiles only its own half of the shader
  const sjFS = k => BAKE_FS_SJ.replace('uniform int uB;', 'const int uB=' + k + ';');
  const fin = b => { b.cTrack = css(b.track); b.cGround = css(b.ground); b.cDark = css(b.dark); b.cFar = css(b.far); b.cFar2 = css(b.far2); b.cHaze = css(b.haze); b.ls = { mid: [], near: [] }; return b; };
  BI.push(fin(SJ_BI[0]), fin(SJ_BI[1]), fin(BI_VOLCANO), fin(CITY_BI));
  Object.assign(OT, SJ_OT, OT_VOLCANO, CITY_OT);
  BIO.push(
    Object.assign(SJ_BIO[0], { bakeFS: sjFS(0), props: SJ_PROPS[0] }),
    Object.assign(SJ_BIO[1], { bakeFS: sjFS(1), props: SJ_PROPS[1] }),
    Object.assign(BIO_VOLCANO, { bakeFS: BAKE_FS_VOLCANO, props: (add, r, z0, z1) => propsVolcano(add, r, z0, z1, terrH) }),
    Object.assign(CITY_BIO, { bakeFS: CITY_BAKE_FS, props: cityProps, noRails: 1 }));
  const ALL = STAGE_OBS.slice(0, 4).concat([SJ_STAGE_OBS[0], SJ_STAGE_OBS[1], STAGE_OBS_VOLCANO, CITY_STAGE_OBS]);
  for (let i = 0; i < 4; i++) Object.defineProperty(STAGE_OBS, i, { get: () => ALL[(typeof cup === 'object' && cup.race === 1 ? 4 : 0) + i] });
  for (let i = 4; i < 8; i++) STAGE_OBS[i] = ALL[i];
}
