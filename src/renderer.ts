import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Direction, type Level, type Room, TileType } from './model';

export interface DebugLayers { rooms: boolean; connections: boolean; groups: boolean; doors: boolean; occupancy: boolean; props: boolean; }
const colors: Record<TileType, number> = { available: 0x617a65, wall: 0x303842, door: 0xf0b35a, 'door-clearance': 0x9b7f50, occupied: 0x8b5665 };

export class AssetLoader {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, Promise<THREE.Object3D | undefined>>();
  load(name: 'floor' | 'wall' | 'door'): Promise<THREE.Object3D | undefined> {
    if (!this.cache.has(name)) this.cache.set(name, this.loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`).then(gltf => gltf.scene).catch(() => undefined));
    return this.cache.get(name)!;
  }
}

export class SceneRenderer {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000); private readonly renderer: THREE.WebGLRenderer; private readonly controls: OrbitControls; private readonly raycaster = new THREE.Raycaster(); private readonly pointer = new THREE.Vector2(); private content = new THREE.Group();
  constructor(private readonly canvas: HTMLCanvasElement, private readonly onPick: (roomId: number) => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); this.renderer.setPixelRatio(devicePixelRatio); this.scene.background = new THREE.Color(0x171b22); this.camera.position.set(18, 24, 24);
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = true; this.controls.target.set(16, 0, 16); this.scene.add(new THREE.HemisphereLight(0xffffff, 0x20242b, 2), new THREE.GridHelper(80, 80, 0x4d5968, 0x2a313a)); this.scene.add(this.content);
    new AssetLoader().load('floor'); new AssetLoader().load('wall'); new AssetLoader().load('door');
    canvas.addEventListener('pointerdown', event => this.pick(event)); window.addEventListener('resize', () => this.resize()); this.resize(); this.render();
  }
  private render = (): void => { requestAnimationFrame(this.render); this.controls.update(); this.renderer.render(this.scene, this.camera); };
  private resize(): void { const { clientWidth: width, clientHeight: height } = this.canvas; this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); }
  show(level: Level, roomSize: number, layers: DebugLayers, selectedId?: number): void {
    this.scene.remove(this.content); this.content = new THREE.Group(); this.scene.add(this.content);
    const tileGeo = new THREE.BoxGeometry(0.96, 0.1, 0.96), wallGeo = new THREE.BoxGeometry(0.96, 1, 0.14), propGeo = new THREE.BoxGeometry(0.55, 0.7, 0.55);
    for (const room of level.rooms) { const ox = room.gridX * roomSize, oz = room.gridY * roomSize; const hit = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomSize), new THREE.MeshBasicMaterial({ visible: false })); hit.rotation.x = -Math.PI / 2; hit.position.set(ox + roomSize / 2 - .5, .1, oz + roomSize / 2 - .5); hit.userData.roomId = room.id; this.content.add(hit);
      if (layers.rooms) { const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(roomSize, .1, roomSize)), new THREE.LineBasicMaterial({ color: 0x8094aa })); outline.position.set(ox + roomSize / 2 - .5, .1, oz + roomSize / 2 - .5); this.content.add(outline); this.label(`${room.id}`, ox + roomSize / 2 - .5, .15, oz + roomSize / 2 - .5); }
      for (const tile of room.tiles) { const x = ox + tile.x, z = oz + tile.y; if (layers.occupancy || tile.type === TileType.Available) { const mesh = new THREE.Mesh(tileGeo, new THREE.MeshLambertMaterial({ color: layers.occupancy ? colors[tile.type] : colors.available })); mesh.position.set(x, 0, z); this.content.add(mesh); }
        if (tile.type === TileType.Wall) { const wall = new THREE.Mesh(wallGeo, new THREE.MeshLambertMaterial({ color: 0x303842 })); wall.position.set(x, .5, z); if (tile.x === 0 || tile.x === roomSize - 1) wall.rotation.y = Math.PI / 2; this.content.add(wall); }
        if (tile.type === TileType.Door && layers.doors) { const door = new THREE.Mesh(new THREE.BoxGeometry(.75, .08, .75), new THREE.MeshLambertMaterial({ color: colors.door })); door.position.set(x, .12, z); this.content.add(door); }
      }
      if (layers.props) for (const prop of room.placedObjects) { const mesh = new THREE.Mesh(propGeo, new THREE.MeshLambertMaterial({ color: prop.type === 'key' ? 0xffdf72 : 0x9a6b45 })); mesh.position.set(ox + prop.tileX, .4, oz + prop.tileY); this.content.add(mesh); }
      if (layers.groups && room.groupId) { const mark = new THREE.Mesh(new THREE.RingGeometry(.3, .42, 20), new THREE.MeshBasicMaterial({ color: 0xb179e6, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.set(ox + roomSize / 2 - .5, .18, oz + roomSize / 2 - .5); this.content.add(mark); }
      if (room.isLocked) { const mark = new THREE.Mesh(new THREE.RingGeometry(.48, .58, 20), new THREE.MeshBasicMaterial({ color: 0xe45c65, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.set(ox + roomSize / 2 - .5, .18, oz + roomSize / 2 - .5); this.content.add(mark); }
      if (room.isPathStart) { const mark = new THREE.Mesh(new THREE.RingGeometry(.62, .74, 20), new THREE.MeshBasicMaterial({ color: 0x67d9e8, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.set(ox + roomSize / 2 - .5, .2, oz + roomSize / 2 - .5); this.content.add(mark); }
      if (room.isPathEnd) { const mark = new THREE.Mesh(new THREE.RingGeometry(.78, .9, 20), new THREE.MeshBasicMaterial({ color: 0xb179e6, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.set(ox + roomSize / 2 - .5, .2, oz + roomSize / 2 - .5); this.content.add(mark); }
      if (selectedId === room.id) { const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(roomSize, .25, roomSize)), new THREE.LineBasicMaterial({ color: 0xffdf72 })); outline.position.set(ox + roomSize / 2 - .5, .25, oz + roomSize / 2 - .5); this.content.add(outline); }
    }
    if (layers.connections) for (const c of level.connections) { const a = level.rooms.find(room => room.id === c.roomAId)!, b = level.rooms.find(room => room.id === c.roomBId)!; const p1 = new THREE.Vector3(a.gridX * roomSize + roomSize / 2 - .5, .35, a.gridY * roomSize + roomSize / 2 - .5), p2 = new THREE.Vector3(b.gridX * roomSize + roomSize / 2 - .5, .35, b.gridY * roomSize + roomSize / 2 - .5); this.content.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), new THREE.LineBasicMaterial({ color: 0x67d9e8 }))); }
  }
  private label(text: string, x: number, y: number, z: number): void { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textTexture(text), transparent: true })); sprite.position.set(x, y, z); sprite.scale.set(.9, .45, 1); this.content.add(sprite); }
  private textTexture(text: string): THREE.CanvasTexture { const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 48; const context = canvas.getContext('2d')!; context.fillStyle = '#e9f0f7'; context.font = 'bold 30px sans-serif'; context.textAlign = 'center'; context.fillText(text, 48, 34); return new THREE.CanvasTexture(canvas); }
  private pick(event: PointerEvent): void { const rect = this.canvas.getBoundingClientRect(); this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1); this.raycaster.setFromCamera(this.pointer, this.camera); const hit = this.raycaster.intersectObjects(this.content.children, true).find(item => item.object.userData.roomId !== undefined); if (hit) this.onPick(hit.object.userData.roomId as number); }
}
export function directionConnection(room: Room, level: Level, direction: Direction): boolean { const other = room.neighbours[direction]; return other !== undefined && level.connections.some(c => (c.roomAId === room.id && c.roomBId === other) || (c.roomAId === other && c.roomBId === room.id)); }
