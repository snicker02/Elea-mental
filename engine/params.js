// Every setting, grouped into the kit's sections. MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
const n = (id, label, value, min, max, step, more) => ({ id, label, value, min, max, step, ...more });
const g = (label) => ({ type: 'group', label });
export const sections = (act) => [
  { id: 'scene', title: 'Scene', icon: 'layers', params: [
    { id: 'mode', label: 'Element', value: 'silk', wide: true, norand: true, keys: 'mode silk fur hair thread fire flame dirt earth air water sea ocean storm tornado wind lightning', options: [{ value: 'silk', label: 'Silk' }, { value: 'fur', label: 'Fur' }, { value: 'fire', label: 'Fire' }, { value: 'dirt', label: 'Dirt' }, { value: 'water', label: 'Water' }, { value: 'storm', label: 'Storm' }] },
    n('seed', 'Seed', 31, 0, 9999, 1, { int: true }), n('bright', 'Brightness', 0.42, 0, 4, 0.01, { wide: true }),
    { type: 'group', label: 'Preview (exports are always full)' },
    { id: 'res', label: 'Resolution', value: 1, wide: true, keys: 'quality speed', options: [{ value: 0.5, label: '½×' }, { value: 1, label: '1×' }, { value: 2, label: '2×' }] },
    { id: 'auto', label: 'Auto speed', value: true, tip: 'Draws fewer strands in the preview when this device is too slow. Exports use all of them.' }
  ] },
  { id: 'silk', title: 'Silk', icon: 'warp', params: [
    g('Threads'),
    n('threads', 'Threads', 3200, 100, 16000, 1, { int: true, log: true, keys: 'count density' }), n('sheets', 'Sheets', 2, 1, 10, 1, { int: true }),
    n('threadW', 'Thread width', 0.26, 0.05, 6, 0.01, { log: true }), n('threadOp', 'Solidity', 0.04, 0, 1, 0.01, { tip: '0 = light adds up where the sheet folds · 1 = threads cover what is behind them' }),
    n('uneven', 'Uneven', 0.1, 0, 1, 0.01), n('bunch', 'Bunching', 0.45, 0, 1, 0.01), n('fray', 'Loose threads', 0.06, 0, 1, 0.01), n('grainy', 'Beads', 0.15, 0, 1, 0.01, { keys: 'grain dots' }),
    n('detail', 'Smoothness', 260, 40, 500, 1, { int: true, keys: 'points samples' }),
    g('Shape'),
    { id: 'form', label: 'Form', value: 1, wide: true, keys: 'shape knot ring braid veil wreath', options: [{ value: 0, label: 'Veil' }, { value: 1, label: 'Knot' }, { value: 2, label: 'Rings' }, { value: 3, label: 'Braid' }, { value: 4, label: 'Wreath' }] },
    n('knotP', 'Winds', 2, 1, 9, 1, { int: true, tip: 'Knot: times around the middle' }), n('knotQ', 'Loops', 3, 1, 24, 1, { int: true, tip: 'Knot: lobes · Rings: ripples · Wreath: crossings' }),
    n('copies', 'Copies', 1, 1, 12, 1, { int: true, keys: 'symmetry kaleidoscope' }), { id: 'mirror', label: 'Mirror', value: true, tip: 'Every other copy is a mirror image' },
    g('Sheet'),
    n('length', 'Size', 11, 3, 30, 0.1), n('sheetW', 'Width', 3.6, 0.1, 8, 0.01), n('spread', 'Spread apart', 0.35, 0, 4, 0.01), n('pinch', 'Pinch', 0.35, 0, 1, 0.01),
    n('amp', 'Wave height', 1, 0, 4, 0.01), n('waves', 'Waves', 0.75, 0.05, 3, 0.01), n('twist', 'Twist', 1, 0, 4, 0.01),
    n('fold', 'Fold', 0.55, 0, 3, 0.01), n('foldF', 'Fold size', 0.8, 0.1, 3, 0.01, { tip: 'Low = broad folds, high = tight ones' }),
    g('Running light'),
    n('pulse', 'Pulses', 0.8, 0, 6, 0.01, { keys: 'glow light run' }), n('pulseN', 'Per thread', 2, 1, 12, 1, { int: true }), n('pulseV', 'Speed', 3, -20, 20, 1, { int: true, tip: 'Steps per loop. Below 0 runs backward' }), n('pulseL', 'Tail', 0.35, 0, 1, 0.01)
  ] },
  { id: 'fur', title: 'Fur', icon: 'brush', params: [
    g('Hair'),
    n('hairs', 'Hairs', 130000, 2000, 300000, 1, { int: true, log: true, keys: 'count density' }), n('hairLen', 'Length', 1.5, 0.05, 4, 0.01), n('lenVar', 'Length variety', 0.6, 0, 0.95, 0.01),
    n('hairW', 'Hair width', 0.3, 0.1, 8, 0.01, { log: true }), n('hairOp', 'Solidity', 0.8, 0, 1, 0.01), n('rootDark', 'Dark roots', 0.9, 0, 1, 0.01), n('hairSeg', 'Smoothness', 8, 3, 32, 1, { int: true }),
    g('Lie'),
    n('lift', 'Lift', 0.5, 0, 2, 0.01, { tip: 'How far hairs stand up' }), n('lean', 'Lean', 1.3, 0, 3, 0.01), n('swirl', 'Comb swirl', 1.1, 0, 3, 0.01),
    n('droop', 'Droop', 0.25, -1, 2, 0.01, { keys: 'gravity' }), n('mess', 'Messy', 0.28, 0, 2, 0.01), n('frizz', 'Frizz', 0.1, 0, 2, 0.01), n('clump', 'Clumping', 0.45, 0, 1, 0.01), n('clumps', 'Clump count', 2500, 50, 30000, 1, { int: true, log: true }),
    n('under', 'Undercoat', -0.05, -0.4, 0.8, 0.01, { tip: 'Height of the dark layer under the hairs. Lower = softer ridges' }),
    g('Markings'),
    { id: 'marks', label: 'Coat', value: 1, wide: true, keys: 'pattern stripes spots rosettes maze coat animal', options: [{ value: 0, label: 'None' }, { value: 1, label: 'Stripe' }, { value: 2, label: 'Maze' }, { value: 3, label: 'Spot' }, { value: 4, label: 'Rosette' }] },
    { id: 'markCol', label: 'Color', value: '#0d0a14' }, n('markA', 'Strength', 1, 0, 1, 0.01), n('markS', 'Count', 0.85, 0.15, 4, 0.01, { log: true }), n('markE', 'Softness', 0.25, 0.02, 1.5, 0.01),
    g('Whorls'),
    n('whorl', 'Strength', 0.9, 0, 1.5, 0.01, { keys: 'cowlick spiral' }), n('whorlR', 'Spacing', 3.2, 0.6, 10, 0.01)
  ] },
  { id: 'fire', title: 'Fire', icon: 'sparkle', params: [
    g('Flames'),
    n('flames', 'Strands', 16000, 500, 80000, 1, { int: true, log: true, keys: 'count density' }), n('tongues', 'Tongues', 60, 1, 400, 1, { int: true, log: true }), n('fireH', 'Height', 3.6, 0.3, 10, 0.01), n('tongueW', 'Tongue width', 0.3, 0.02, 3, 0.01),
    n('flameW', 'Strand width', 1.6, 0.1, 12, 0.01, { log: true }), n('flameOp', 'Solidity', 0, 0, 1, 0.01),
    g('Bed'),
    n('bedX', 'Bed width', 2.6, 0.05, 14, 0.01), n('bedZ', 'Bed depth', 1.6, 0.05, 14, 0.01), n('gather', 'Draw in', 0.6, -0.5, 1, 0.01, { tip: 'How much the flames lean together as they rise' }),
    g('Burn'),
    n('rise', 'Rise speed', 14, 0, 60, 1, { int: true, tip: 'Waves that climb the flames in one loop' }), n('turb', 'Turbulence', 0.65, 0, 3, 0.01), n('turbF', 'Turbulence size', 0.9, 0.1, 4, 0.01, { wide: true, tip: 'Low = broad sways, high = tight curls' }),
    n('flick', 'Flicker', 0.5, 0, 1.5, 0.01), n('breakup', 'Break up', 0.8, 0, 1, 0.01, { tip: 'Tips tear off into separate licks' }), n('curl', 'Spin', 0.5, -4, 4, 0.01)
  ] },
  { id: 'dirt', title: 'Dirt', icon: 'dot', params: [
    g('Grains'),
    n('grains', 'Grains', 200000, 2000, 400000, 1, { int: true, log: true, keys: 'count density soil sand' }), n('grainS', 'Grain size', 1.4, 0.2, 12, 0.01, { log: true }), n('clods', 'Clods', 1.1, 0, 4, 0.01, { keys: 'rocks stones' }), n('lumpy', 'Lumpy soil', 0.8, 0, 3, 0.01),
    g('Movement'),
    n('loose', 'Loose grains', 0.14, 0, 1, 0.01), n('hop', 'Kick height', 1.6, 0, 6, 0.01, { tip: 'How high the light throws loose grains' }), n('hopN', 'Kick speed', 7, 1, 30, 1, { int: true }), n('floatUp', 'Float up', 0, 0, 2, 0.01, { tip: 'Grains near the light hang in the air', keys: 'levitate' }), n('blow', 'Blowing sand', 0.06, 0, 1, 0.01, { wide: true, tip: 'Follows Comb angle in Ground' }),
    g('Cracks'),
    n('crack', 'Cracks', 0.35, 0, 1.5, 0.01), n('crackS', 'Crack count', 0.8, 0.15, 3, 0.01), n('crackG', 'Crack glow', 0.8, 0, 6, 0.01, { keys: 'lava ember' })
  ] },
  { id: 'water', title: 'Water', icon: 'warp', params: [
    g('Surface'),
    n('waveH', 'Wave height', 0.34, 0, 2, 0.01), n('waveF', 'Wave count', 0.8, 0.1, 4, 0.01, { log: true }), n('waveV', 'Swell speed', 5, 0, 30, 1, { int: true, tip: 'Waves that pass in one loop' }), n('waveD', 'Direction', 75, 0, 360, 0.5, { wrap: true, unit: '°' }),
    n('ripple', 'Fine ripples', 0.7, 0, 3, 0.01), n('foam', 'Foam', 0.35, 0, 2, 0.01), n('wake', 'Wake', 0.8, 0, 3, 0.01, { keys: 'trail point' }), n('clear', 'Clearness', 0.6, 0, 1, 0.01, { tip: 'Flooded land: how far down you can see' }),
    g('Current'),
    n('lines', 'Threads', 9000, 0, 40000, 1, { int: true, keys: 'count strands' }), n('lineB', 'Brightness', 0.8, 0, 4, 0.01), n('lineL', 'Length', 2.2, 0.1, 10, 0.01), n('lineW', 'Width', 0.35, 0.05, 4, 0.01, { log: true }), n('lineC', 'Curl', 0.55, 0, 3, 0.01), n('lineV', 'Flow', 2, -12, 12, 1, { int: true }),
    g('Ice'),
    n('freeze', 'Freeze', 0, 0, 1, 0.01, { keys: 'ice frozen' }), n('iceS', 'Plate count', 1, 0.2, 4, 0.01, { log: true })
  ] },
  { id: 'storm', title: 'Storm', icon: 'anim', params: [
    g('Funnel'),
    n('winds', 'Strands', 24000, 500, 90000, 1, { int: true, log: true, keys: 'count density' }), n('stormH', 'Height', 5.4, 1, 14, 0.01), n('stormW', 'Width', 1.7, 0.2, 8, 0.01), n('bend', 'Bend', 0.7, 0, 3, 0.01),
    n('windW', 'Strand width', 0.45, 0.05, 6, 0.01, { log: true }), n('stormOp', 'Solidity', 0.25, 0, 1, 0.01), n('arc', 'Strand reach', 1.5, 0.1, 6, 0.01), n('wisps', 'Loose wisps', 0.12, 0, 1, 0.01), n('debris', 'Debris', 0.06, 0, 0.6, 0.01),
    g('Turning'),
    n('spin', 'Spin speed', 14, -60, 60, 1, { int: true, tip: 'Turns per loop. Below 0 turns the other way' }), n('updraft', 'Updraft', 4, -20, 20, 1, { int: true })
  ] },
  { id: 'ground', title: 'Ground', icon: 'shape', params: [
    n('hillH', 'Hill height', 1.4, 0, 4, 0.01), n('hillFreq', 'Hill count', 0.55, 0.1, 2, 0.01), n('ridge', 'Ridges', 0.15, 0, 1, 0.01), n('rough', 'Bumps', 0.35, 0, 2, 0.01),
    n('patch', 'Ground size', 20, 6, 50, 0.1), n('comb', 'Comb angle', 20, 0, 360, 0.5, { wrap: true, unit: '°', tip: 'Which way fur lies and sand blows' })
  ] },
  { id: 'mix', title: 'Mix', icon: 'layers', params: [
    g('Silk'),
    n('burn', 'Burn away', 0, 0, 0.9, 0.01, { wide: true, keys: 'fire ember ash', tip: 'A burning edge travels through the silk, and it weaves itself again behind' }),
    g('Fur'),
    n('soil', 'Bare soil', 0, 0, 1, 0.01, { wide: true, keys: 'dirt patches', tip: 'Fur grows out of dirt in patches' }),
    g('Fire'),
    n('coals', 'Bed of coals', 1, 0, 2, 0.01, { wide: true, keys: 'dirt ground' }),
    g('Dirt'),
    n('sprout', 'Sprouting fur', 0, 0, 1, 0.01, { wide: true, keys: 'grass grow' }),
    g('Fur, dirt and water'),
    n('wild', 'Wildfire', 0, 0, 2.5, 0.01, { wide: true, keys: 'flame singe burn', tip: 'Flames follow the wandering point. Fur is singed and grows back' }),
    g('Water'),
    n('flood', 'Flood', 0, 0, 1, 0.01, { wide: true, keys: 'water level lake', tip: 'Fur and dirt: water fills the valleys' }),
    { id: 'pool', label: 'Over water', value: false, wide: true, keys: 'reflection mirror lake', tip: 'Silk, fire and storm: puts them over reflecting water' }, n('poolY', 'Level (silk)', -2.3, -6, 2, 0.01), n('mirrorB', 'Reflection', 0.4, 0, 1, 0.01),
    g('Weather'),
    n('rain', 'Rain', 0, 0, 1, 0.01, { wide: true }), n('bolt', 'Lightning', 0, 0, 3, 0.01, { keys: 'thunder strike flash' }), n('strikes', 'Strikes', 6, 1, 60, 1, { int: true, tip: 'Per loop, and never more than 2.5 a second' }),
    g('Colors'),
    { id: 'waterA', label: 'Water deep', value: '#06303c' }, { id: 'waterB', label: 'Water light', value: '#9fe6dc' }, { id: 'boltCol', label: 'Lightning', value: '#b9a8ff' },
    { id: 'burnCol', label: 'Burning', value: '#ff6a14' }, { id: 'mixA', label: 'Second dark', value: '#1c130d' }, { id: 'mixB', label: 'Second light', value: '#7d6246', tip: 'The added element: soil under fur or fire, or fur on dirt' }
  ] },
  { id: 'light', title: 'Light', icon: 'light', params: [
    { type: 'group', label: 'Hidden point (drag its ring in the view)' },
    { id: 'lightOn', label: 'On', value: true }, { id: 'lCol', label: 'Color', value: '#46e0d0' },
    n('lInt', 'Glow around', 0.25, 0, 8, 0.01), n('lRad', 'Reach', 0.7, 0.05, 6, 0.01, { log: true }),
    n('push', 'Push strands', 0.5, -2, 3, 0.01, { tip: 'Strands bend away from the light. Below 0 they bend toward it' }), n('pushR', 'Push reach', 1.3, 0.1, 6, 0.01, { log: true }),
    n('wander', 'Wanders', 0, 0, 4, 0.01, { keys: 'walk path move' }), n('trail', 'Trail length', 0.4, 0.02, 0.95, 0.01, { tip: 'How long the furrow or the fire behind it lasts, as a share of the loop' }), n('furrow', 'Furrow glow', 1.2, 0, 6, 0.01, { keys: 'trail fur part' }),
    g('Position'),
    n('lx', 'X', 0.8, -12, 12, 0.001, { dec: 2 }), n('ly', 'Y', -0.35, -8, 8, 0.001, { dec: 2 }), n('lz', 'Z', 0.6, -12, 12, 0.001, { dec: 2 }), n('lh', 'Over ground', 0.6, 0, 5, 0.01),
    g('Main light'),
    { id: 'keyCol', label: 'Color', value: '#f3f1ea' }, n('keyInt', 'Intensity', 1, 0, 4, 0.01), n('keyAng', 'Direction', 250, 0, 360, 0.5, { wrap: true, unit: '°' }), n('keyEl', 'Elevation', 45, -20, 90, 0.5, { unit: '°' }),
    n('ambient', 'Ambient', 0.05, 0, 1, 0.01), n('spec', 'Shine', 0.8, 0, 4, 0.01, { keys: 'specular' })
  ] },
  { id: 'color', title: 'Color', icon: 'color', params: [
    { id: 'colorMode', label: 'Strand color', value: 'two', wide: true, keys: 'gradient iris photo palette', options: [{ value: 'two', label: 'Two' }, { value: 'grad', label: 'Gradient' }, { value: 'photo', label: 'Photo' }] },
    { id: 'colA', label: 'First', value: '#4a24c8' }, { id: 'colB', label: 'Second', value: '#ff6a4a' },
    { id: 'grad', label: 'Gradient', type: 'gradient', value: null, keys: 'iris palette' },
    { id: 'colorBy', label: 'Changes', value: 1, wide: true, options: [{ value: 0, label: 'Along' }, { value: 1, label: 'Across' }, { value: 2, label: 'Groups' }, { value: 3, label: 'Mixed' }], tip: 'Along each strand · across the scene · by sheet or clump · at random' },
    { id: 'photoBtn', label: 'Open a photo…', icon: 'open', wide: true, run: act.photo }, { id: 'bg', label: 'Background', value: '#08060f' }
  ] },
  { id: 'dust', title: 'Dust', icon: 'sparkle', params: [
    n('dust', 'Amount', 0, 0, 12000, 1, { int: true, keys: 'particles rain snow' }), n('dustB', 'Brightness', 0.7, 0, 8, 0.01), n('dustSize', 'Size', 0.8, 0.1, 8, 0.01, { log: true }), n('dustStreak', 'Streaks', 0.1, 0, 3, 0.01, { keys: 'rain' }),
    n('dustX', 'Drift sideways', 0.5, -6, 6, 0.1), n('dustY', 'Fall / rise', -1, -10, 10, 0.1), { id: 'dustCol', label: 'Color', value: '#e6e2da' }
  ] },
  { id: 'motion', title: 'Motion', icon: 'anim', params: [
    { id: 'play', label: 'Play', value: true, norand: true, tip: 'Space' }, n('loop', 'Loop length', 16, 3, 120, 0.5, { unit: 's', norand: true, tip: 'All motion comes back to its start after this long, so video loops without a seam. Shorter = faster' }),
    n('scrub', 'Position', 0, 0, 1, 0.0001, { dec: 3, norand: true, wide: true, keys: 'time' }),
    n('move', 'Silk movement', 1.3, 0, 4, 0.01, { wide: true }), n('wind', 'Fur wind', 0.4, 0, 2, 0.01), n('recomb', 'Fur re-combs', 1, 0, 3, 0.01, { tip: 'The way the fur lies keeps changing' }), n('windF', 'Gust size', 0.9, 0.1, 5, 0.01), n('roll', 'Hills roll', 0.2, 0, 2, 0.01),
    n('sway', 'Camera sway', 0.3, 0, 3, 0.01), n('turns', 'Camera turns', 0, -3, 3, 1, { int: true, tip: 'Full turns per loop' }),
    g('Video'),
    n('fps', 'Frame rate', 30, 12, 60, 1, { int: true, norand: true, unit: 'fps' }), n('laps', 'Loops to record', 1, 1, 10, 1, { int: true, norand: true })
  ] },
  { id: 'sound', title: 'Sound', icon: 'curve', params: [
    { id: 'mic', label: 'Microphone', wide: true, run: act.mic }, { id: 'sfile', label: 'Sound file…', icon: 'open', wide: true, run: act.soundFile }, { id: 'sstop', label: 'Stop sound', icon: 'close', wide: true, run: act.soundStop },
    g('What it moves'),
    n('sLight', 'Bass → glow', 0.6, 0, 2, 0.01, { norand: true, wide: true }), n('sPush', 'Bass → push', 0.6, 0, 2, 0.01, { norand: true, wide: true }), n('sWave', 'Mids → waves', 0.4, 0, 2, 0.01, { norand: true, wide: true }), n('sSpark', 'Highs → dust', 0.6, 0, 2, 0.01, { norand: true, wide: true })
  ] },
  { id: 'camera', title: 'Camera', icon: 'camera', params: [
    n('yaw', 'Orbit', 0, 0, 360, 0.1, { wrap: true, unit: '°' }), n('pitch', 'Tilt', 0, -89, 89, 0.1, { unit: '°' }), n('dist', 'Distance', 7.4, 0.4, 30, 0.01, { log: true }), n('fov', 'Lens', 45, 12, 110, 0.5, { unit: '°', keys: 'fov zoom' }), n('camRoll', 'Roll', 0, -180, 180, 0.1, { unit: '°' }),
    n('tx', 'Look at X', 0, -12, 12, 0.001, { dec: 2 }), n('ty', 'Look at Y', 0, -8, 8, 0.001, { dec: 2 }), n('tz', 'Look at Z', 0, -12, 12, 0.001, { dec: 2 }),
    g('Focus'),
    n('dof', 'Blur', 0.15, 0, 4, 0.01, { keys: 'depth of field dof' }), n('focus', 'Focus distance', 0, 0, 30, 0.01, { tip: '0 = the point the camera looks at', wide: true }), n('fog', 'Fog', 0.3, 0, 3, 0.01),
    { id: 'cview', label: 'Reset view', icon: 'reset', wide: true, run: act.resetView }
  ] },
  { id: 'finish', title: 'Finish', icon: 'post', params: [
    n('expo', 'Exposure', 1.3, 0.05, 8, 0.01, { log: true }), n('contrast', 'Contrast', 0.4, 0, 1, 0.01), n('sat', 'Saturation', 1.1, 0, 2, 0.01), n('bloom', 'Glow', 0.14, 0, 2, 0.01, { keys: 'bloom' }), n('bloomR', 'Glow spread', 0.6, 0, 1, 0.01),
    n('vig', 'Vignette', 0.35, 0, 1, 0.01), n('noise', 'Film grain', 0.06, 0, 1, 0.01), n('chroma', 'Color fringe', 0.03, 0, 2, 0.01, { keys: 'chromatic aberration' })
  ] }
];
