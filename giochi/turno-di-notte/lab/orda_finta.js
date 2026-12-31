// Solo per le prove: sagome al posto degli zombie, quando il corpo vero non e' ancora pronto.
import * as THREE from '../lib/three/three.module.js';
export class Orda {
  static async carica({ luci }) { const o = new Orda(); o.gruppo = new THREE.Group(); o.m = luci.mobile(new THREE.MeshStandardMaterial({ color: 0x7d8a80, roughness: .8 })); o.x = new Map(); o.finta = true; return o; }
  aggiorna(dt, zombie) { const vivi = new Set(); for (const z of zombie) { vivi.add(z.id); let g = this.x.get(z.id); if (!g) { g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CapsuleGeometry(.2, 1.0, 6, 14), this.m), t = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), this.m); c.position.y = .75; t.position.y = 1.62; g.add(c, t); this.gruppo.add(g); this.x.set(z.id, g); } g.position.set(z.x, z.y || 0, z.z); g.rotation.y = z.yaw || 0; g.rotation.x = z.stato === 'cade' ? -1.5 : 0; } for (const [id, g] of this.x) if (!vivi.has(id)) { g.removeFromParent(); this.x.delete(id); } }
  svuota() { for (const g of this.x.values()) g.removeFromParent(); this.x.clear(); }
}
