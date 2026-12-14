// Each world has its own sky, light, terrain shape and colours.
// colors: [maxHeight, colour] bands, checked in order.
export const WORLDS = {
  valley: {
    name: 'Green Valley', price: 0, sky: 0x8cc4ee, fog: [400, 2200], sun: 0xffffff, sunI: 1.6, hemi: [0xffffff, 0x556644, 1.0],
    amp: 420, freq: 0.0012, power: 1.6, offset: -30, water: 0x2a6fa8,
    colors: [[2, 0xd8c88a], [110, 0x5a923f], [230, 0x6e6a55], [1e9, 0xf2f2f2]],
    trees: { color: 0x3f7f35, density: 0.45, min: 4, max: 160 },
  },
  city: {
    name: 'Metro City', price: 0, city: true, sky: 0x9cc8ee, fog: [600, 2800], sun: 0xfff6e8, sunI: 1.7, hemi: [0xffffff, 0x667755, 1.0],
    amp: 380, freq: 0.0012, power: 1.6, offset: -10, water: 0x2a6fa8,
    colors: [[4, 0x6a9a50], [140, 0x5a8f45], [260, 0x6e6a55], [1e9, 0xf2f2f2]],
  },
  desert: {
    name: 'Desert Canyon', price: 200, lvl: 2, sky: 0xf2cf98, fog: [350, 2000], sun: 0xffe2b8, sunI: 1.8, hemi: [0xfff0dd, 0x8a5a33, 1.0],
    amp: 340, freq: 0.0015, power: 1.0, offset: -15, terrace: 7, water: 0x3a9fb0,
    colors: [[2, 0xe8c48a], [70, 0xe0a860], [160, 0xc0703c], [1e9, 0x8a4428]],
  },
  snow: {
    name: 'Snow Peaks', price: 300, lvl: 4, sky: 0xc9d9ea, fog: [300, 1800], sun: 0xf4f8ff, sunI: 1.4, hemi: [0xffffff, 0x8899aa, 1.1],
    amp: 650, freq: 0.0011, power: 2.0, offset: -25, water: 0x7fb5d8,
    colors: [[2, 0xdde8f0], [90, 0xf4f8fb], [260, 0x9aa3ad], [1e9, 0xffffff]],
    trees: { color: 0x2f5a3a, density: 0.35, min: 10, max: 240 },
  },
  islands: {
    name: 'Sunset Islands', price: 400, lvl: 6, sky: 0xff9e70, fog: [450, 2400], sun: 0xffa060, sunI: 1.7, hemi: [0xffd0a0, 0x445566, 0.9],
    amp: 300, freq: 0.0013, power: 2.6, offset: -70, water: 0x1f5f9f,
    colors: [[4, 0xf0d9a0], [60, 0x3f8f3a], [150, 0x2f6a2c], [1e9, 0x6a6050]],
    trees: { color: 0x2f8f3a, density: 0.5, min: 6, max: 140 }, cloud: 0xffd8c0,
  },
  lava: {
    name: 'Lava World', price: 500, lvl: 8, sky: 0x1a0d14, fog: [300, 1700], sun: 0xff7040, sunI: 1.2, hemi: [0x664444, 0x220000, 0.8],
    amp: 400, freq: 0.0014, power: 1.5, offset: -40, water: 0xff5a10,
    colors: [[6, 0x3a1a10], [120, 0x2a2224], [250, 0x443a3a], [1e9, 0x6a5a50]],
    cloud: 0x553333,
  },
};
