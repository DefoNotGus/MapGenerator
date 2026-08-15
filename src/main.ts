import './style.css';
import { defaults, GenerationStage } from './model';
import { exportLevel, generateLevel } from './generation';
import { SceneRenderer } from './renderer';
import { createUi, readLayers, readSettings, showInspector } from './ui';

const root = document.querySelector<HTMLElement>('#app')!; root.append(createUi(defaults)); let result = generateLevel(defaults); let selectedId: number | undefined;
const renderer = new SceneRenderer(root.querySelector('canvas')!, id => { selectedId = id; draw(); });
function stage(): GenerationStage { return Number(root.querySelector<HTMLSelectElement>('#stage')!.value) as GenerationStage; }
function draw(): void { const level = result.snapshots[stage()]; root.querySelector<HTMLInputElement>('#totalRooms')!.value = String(level.rooms.length); renderer.show(level, result.settings.roomSize, readLayers(root), selectedId); const selectedRoom = level.rooms.find(room => room.id === selectedId); if (selectedRoom) showInspector(root, selectedRoom, level); }
function regenerate(): void { result = generateLevel(readSettings(root)); selectedId = undefined; draw(); }
root.querySelector<HTMLFormElement>('#controls')!.addEventListener('submit', event => { event.preventDefault(); regenerate(); });
root.querySelector('#regenerate')!.addEventListener('click', regenerate);
root.querySelector('#random')!.addEventListener('click', () => { root.querySelector<HTMLInputElement>('[name="seed"]')!.value = String(Math.floor(Math.random() * 2_000_000_000)); });
root.querySelector<HTMLInputElement>('[name="extraConnectionPercent"]')!.addEventListener('input', event => { root.querySelector('output')!.textContent = `${(event.target as HTMLInputElement).value}%`; });
root.querySelector('#stage')!.addEventListener('change', draw); root.querySelector('#layers')!.addEventListener('change', draw);
root.querySelector('#export')!.addEventListener('click', () => { const blob = new Blob([JSON.stringify(exportLevel(result), null, 2)], { type: 'application/json' }); const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(blob); anchor.download = `level-${result.seed}.json`; anchor.click(); URL.revokeObjectURL(anchor.href); });
draw();
