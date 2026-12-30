#!/bin/bash
cd "$(dirname "$0")"
{
cat <<'HTML'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<title>Em-Oh-Gee Game 🏇🏁</title>
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#0b0d16;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}
canvas{display:block;position:fixed;left:0;top:0;width:100%;height:100%;touch-action:none}
#g{z-index:0}#c{z-index:1}
#sa{position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
</style>
</head>
<body>
<canvas id="g"></canvas>
<canvas id="c"></canvas>
<div id="sa"></div>
<script>
(() => {
'use strict';
HTML
cat src/10_core.js src/20_sprite.js src/30_audio.js src/40_sim.js src/50_gl.js src/55_bake.js src/57_bake_snowjungle.js src/57_bake_volcano.js src/57_bake_city.js src/60_mesh.js src/61_mesh_snowjungle.js src/61_mesh_volcano.js src/61_mesh_city.js src/62_horse.js src/63_train.js src/64_cup2.js src/65_venue.js src/66_unicorn.js src/70_render.js src/80_hud.js src/85_cup.js src/90_main.js
cat <<'HTML'
})();
</script>
</body>
</html>
HTML
} > index.html
wc -c index.html
