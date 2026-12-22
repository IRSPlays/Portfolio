// The two characters. To swap Cypher for a newer model: put the new files in public/dankydanky/a under NEW names
// (browsers keep the old ones for a long time), and point these paths at them. See docs/danky-setup.md.
import { SPRINGS } from './actor.js'

const at = '/dankydanky/a/'
export const CAST = {
  danky: {
    files: { glb: at + 'danky.glb', col: at + 'danky.webp', orm: at + 'danky-orm.webp' },
    look: { scale: 1.6667, density: 900, furLen: 0.012, eyes: 1, springs: SPRINGS.danky },
    shells: [13, 9], // fur layers: computer, phone
  },
  cypher: {
    files: { glb: at + 'cypher.glb', col: at + 'cypher.webp', orm: at + 'cypher-orm.webp' },
    look: {
      scale: 1,
      density: 900,
      furLen: 0.014,
      cyEye: true,
      springs: SPRINGS.cypher,
      // no fur over the zip and the belt
      only: (x, y, z) => !(z > 0.05 && y > 1 && y < 1.36 && Math.abs(x) < 0.2) && !(y > 0.7 && y < 1.05 && z > -0.12 && Math.abs(x) < 0.26),
    },
    shells: [9, 6],
  },
}
