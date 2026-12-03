// A hand-laid harbour chart. Draw once at tile resolution; the hall's existing
// panel atlas handles distance filtering and lighting alongside the other prints.
export function paintHarbourChart(ctx, width, height) {
  const w = 160, h = 60;
  ctx.scale(width / w, height / h);
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  const sea = ['#365767', '#477985', '#6aa79d', '#abccb0'];
  const land = ['#f0d69c', '#becb88', '#92aa78', '#699072', '#567d69'];
  rect(0, 0, w, h, sea[0]);
  // Stepped depth contours follow both shores and the sound between them.
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const home = Math.hypot((x - 31) / 24, (y - 31) / 14);
    const peak = Math.hypot((x - 128) / 20, (y - 29) / 16);
    const reef = Math.hypot((x - 83) / 9, (y - 48) / 3);
    const shore = Math.min(home, peak, reef + .76) + .09 * Math.sin(x * .21 + y * .14) + .08 * Math.cos(y * .41);
    let color;
    if (shore < 1) color = land[Math.min(4, Math.floor((1 - shore) * 5.8))];
    else if (shore < 2.05) color = sea[shore < 1.14 ? 3 : shore < 1.5 ? 2 : 1];
    if (color) rect(x, y, 2, 2, color);
  }
  // Ink and ochre mark the island house, bridge towers and summit. Scattered
  // short wave marks leave enough open water around each landmark.
  for (const [x, y] of [[11,8],[58,12],[68,9],[84,16],[97,11],[56,47],[64,51],[102,50],[144,47]]) {
    rect(x, y, 4, 1, '#73a4a3');
  }
  const ink = '#283e42', paper = '#ffebbc', brass = '#dea464', copper = '#a7613c';
  rect(45, 30, 70, 4, ink); rect(45, 30, 70, 2, brass);
  for (const x of [67, 90]) {
    for (let k = 1; k <= 7; k++) {
      rect(x - k - 1, 21 + k, 2, 2, '#ead4a1');
      rect(x + k, 21 + k, 2, 2, '#ead4a1');
    }
    rect(x - 2, 21, 4, 12, ink); rect(x - 1, 21, 2, 10, copper);
    rect(x - 2, 19, 4, 3, paper); rect(x - 3, 18, 6, 1, ink);
  }
  rect(18, 25, 27, 14, ink); rect(20, 27, 23, 10, '#e3cc9a');
  rect(44, 25, 4, 12, '#b39770'); rect(48, 23, 3, 12, '#8a795d');
  rect(16, 24, 32, 3, ink); rect(19, 21, 31, 3, '#48897f');
  rect(22, 18, 26, 3, '#8dc2a4'); rect(25, 16, 20, 2, '#b7d5af');
  rect(22, 29, 6, 5, '#508589'); rect(37, 29, 4, 5, '#508589');
  rect(30, 29, 5, 8, '#997b59'); rect(19, 37, 23, 2, '#d9b682');
  // Exposed stone steps lead up the pine slope to the summit marker.
  for (const [left,top,right,color] of [[114,29,140,'#54755d'],[117,25,138,'#728d68'],
    [120,21,135,'#9aa17e'],[123,18,133,'#c6c2a0'],[126,16,132,paper]]) {
    rect(left,top,right-left,5,color);
  }
  rect(130,12,1,5,ink); rect(131,12,4,2,copper);
  for (const [x, y] of [[111,32],[119,34],[137,29],[115,23],[140,22]]) {
    rect(x, y - 4, 2, 9, ink); rect(x - 2, y - 1, 6, 4, '#386959');
    rect(x - 1, y - 4, 4, 4, '#51896b');
  }
  // A small compass in the corner, pointing back along the home shore.
  rect(8, 46, 2, 9, paper); rect(5, 49, 8, 2, paper);
  rect(7, 48, 4, 4, brass); rect(8, 49, 2, 2, ink);
  // A tiny sloop and the scale bar finish the open-water corners of the chart.
  rect(72,45,10,2,ink); rect(74,47,6,1,ink); rect(77,38,1,7,copper);
  for (let i=0;i<4;i++) rect(76-i,40+i,1+i,1,paper);
  for(let i=0;i<4;i++) rect(135+i*4,53,4,1,i%2 ? brass : paper);
}

export function buildHarbourLantern(batch, x, z, beamY, glowY, radius) {
  const dark = { tex: 'paint', tint: 0x345651 };
  const copper = { tex: 'paint', tint: 0xba784b };
  const lamp = { tex: 'glow', emissive: .65 };
  const width = radius * 2, height = width * .83;
  const cap = glowY + height;
  batch.box(x, cap + .20, z, .12, beamY - cap - .20, .12, dark);
  batch.box(x, cap + .12, z, width * .70, .08, width * .70, copper);
  batch.box(x, cap, z, width + .16, .12, width + .16, dark);
  batch.box(x, glowY, z, width - .18, height, width - .18, lamp);
  for (const dx of [-radius + .04, radius - .04]) for (const dz of [-radius + .04, radius - .04]) {
    batch.box(x + dx, glowY, z + dz, .09, height, .09, copper);
  }
  batch.box(x, glowY - .12, z, width + .10, .12, width + .10, dark);
  batch.box(x, glowY - .22, z, width * .64, .10, width * .64, copper);
}
