// The six discovery planets are illustrative. The three larger bodies are app destinations.
const discoveries = [
  ['Mercury', 'One solar day on Mercury lasts 176 Earth days.', .015, '#b6a69a', .38, 3.65],
  ['Venus', 'Venus turns so slowly that a rotation takes longer than a year there.', .023, '#ffca82', .46, 5.3],
  ['Mars', 'Sunsets on Mars can appear blue near the Sun.', .021, '#dc7751', .59, 2.02],
  ['Jupiter', 'Jupiter spins once in about 10 hours, the shortest day of any planet.', .053, '#e6b992', .73, 0.73],
  ['Uranus', 'Uranus spins on its side, with an axial tilt of about 98 degrees.', .032, '#96e8ee', .87, 4.03],
  ['Neptune', 'Winds on Neptune can exceed 2,000 kilometres per hour.', .03, '#548bff', .95, 2.67]
];

function discoveryPlanets(container, fact) {
  const buttons = discoveries.map(([name, note, , color], i) => {
    const button = document.createElement('button');
    button.title = name;
    button.setAttribute('aria-label', name + ' · Space fact');
    button.onclick = () => fact(name, note, 'https://science.nasa.gov/' + name.toLowerCase() + '/facts/');
    const globe = buffer(144);
    globe.height = 144;
    const c = globe.getContext('2d'), rand = random(713 + i);
    c.fillStyle = color;
    c.fillRect(0,0,144,144);
    for (let y = 0; y < 144; y++) {
      const band = Math.sin(y * .4 + Math.cos(y / 8)) + Math.sin(y * .12);
      c.fillStyle = band > 0 ? '#fff' : '#542e25';
      c.globalAlpha = Math.abs(band) * (i === 3 ? .19 : i === 1 ? .09 : .022);
      c.fillRect(0,y,144,1);
      for (let x = 0; x < 144; x+=2) {
        c.globalAlpha = rand() * (i < 3 ? .2 : .06);
        c.fillStyle = rand() < .5 ? '#fff' : '#211629';
        c.fillRect(x,y,2,1);
      }
    }
    if (i === 3) {
      c.globalAlpha = .7;
      c.fillStyle = '#af573e';
      c.beginPath();
      c.ellipse(52,93,14,7,0,0,TAU);
      c.fill();
    }
    const caption = document.createElement('span');
    caption.textContent = name;
    button.append(globe, caption);
    container.append(button);
    return button;
  });
  // Keep touch targets clear of moving worlds, labels, the Moon and controls.
  const offsets = discoveries.map(() => 0);
  return (w,h,model,labels,spin,time) => {
    const occupied = [...model.bodies.map((p,i)=>({...p,r:Math.max(23,p.r*(i===2?2.2:1))})), {...model.moon,r:20}];
    const positions = [];
    buttons.forEach((button,i) => {
      const [, , size, , orbit, phase] = discoveries[i];
      const r = Math.max(7, model.u * size), hit = Math.max(22,r);
      const theta = phase + spin - time * .012 / orbit;
      let x,y;
      for (let k=0;k<80;k++) {
        const a = theta + offsets[i] + k * TAU / 80;
        x = w * (.5 + orbit * .46 * cos(a));
        y = h * (.5 + orbit * .435 * sin(a));
        if (x<hit || x>w-hit || y<hit+52 || y>h-hit-48) continue;
        if (occupied.some(p=>Math.hypot(x-p.x,y-p.y)<hit+p.r+5)) continue;
        if (labels.some(p=>Math.abs(x-p.x)<p.w/2+hit && Math.abs(y-p.y)<hit+24)) continue;
        offsets[i] = (offsets[i] + k * TAU / 80) % TAU;
        break;
      }
      positions.push({button,x,y,r});
      occupied.push({x,y,r:hit});
      button.style.cssText = 'left:'+x+'px;top:'+y+'px;--d:'+2*r+'px;--angle:'+Math.atan2(y-h/2,x-w/2)+'rad';
    });
    const captions = labels.map(p=>({...p,h:46}));
    for (const {button,x,y,r} of positions) {
      const top = y-r-13, bottom = y+r+13;
      const free = v => x>=31 && x<w-31 && v>76 && v<h-70 &&
        !captions.some(b=>Math.abs(x-b.x)<b.w/2+31 && Math.abs(v-b.y)<b.h/2+8) &&
        !occupied.some(b=> (b.x!==x || b.y!==y) && Math.abs(x-b.x)<b.r+31 && Math.abs(v-b.y)<b.r+8);
      const above = button.hasAttribute('data-above') ? free(top) : !free(bottom) && free(top);
      const visible = above || free(bottom);
      button.toggleAttribute('data-above',above);
      button.toggleAttribute('data-crowded',!visible);
      if (visible) captions.push({x,y:above?top:bottom,w:62,h:16});
    }
  };
}
