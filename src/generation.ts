import { cloneLevel, Direction, directions, type GenerationResult, type GenerationSettings, GenerationStage, type Level, opposite, type Room, TileType } from './model';
import { SeededRandom } from './random';

export function generateGrid(settings: GenerationSettings): Level {
  const rooms: Room[] = [];
  for (let y = 0; y < settings.height; y++) for (let x = 0; x < settings.width; x++) {
    const id = y * settings.width + x;
    const neighbours: Room['neighbours'] = {};
    if (y > 0) neighbours[Direction.North] = id - settings.width;
    if (x < settings.width - 1) neighbours[Direction.East] = id + 1;
    if (y < settings.height - 1) neighbours[Direction.South] = id + settings.width;
    if (x > 0) neighbours[Direction.West] = id - 1;
    rooms.push({ id, gridX: x, gridY: y, neighbours, deadendRoom: false, isFinalRoom: false, keyRoom: false, isLocked: false, isPathStart: false, isPathEnd: false, roomType: 'standard', tiles: [], placedObjects: [] });
  }
  return { rooms, connections: [], groups: [] };
}
function directionBetween(a: Room, b: Room): Direction { return directions.find(d => a.neighbours[d] === b.id)!; }
function getRoom(level: Level, id: number): Room { const room = level.rooms.find(candidate => candidate.id === id); if (!room) throw new Error(`Room ${id} does not exist.`); return room; }
function hasConnection(level: Level, a: number, b: number): boolean { return level.connections.some(c => (c.roomAId === a && c.roomBId === b) || (c.roomAId === b && c.roomBId === a)); }
export function connect(level: Level, a: number, b: number): void { if (!hasConnection(level, a, b)) { const roomA = getRoom(level, a); level.connections.push({ roomAId: a, roomBId: b, direction: directionBetween(roomA, getRoom(level, b)) }); } }
export function removeDisconnectedRooms(level: Level): Level {
  const result = cloneLevel(level); const connectedIds = new Set(result.connections.flatMap(connection => [connection.roomAId, connection.roomBId]));
  result.rooms = result.rooms.filter(room => connectedIds.has(room.id));
  const initiallyActiveIds = new Set(result.rooms.map(room => room.id));
  if (result.rooms.length) { const reachableIds = new Set<number>([result.rooms[0]!.id]); const queue = [result.rooms[0]!.id]; while (queue.length) { const id = queue.shift()!; for (const neighbor of Object.values(getRoom(result, id).neighbours)) if (neighbor !== undefined && initiallyActiveIds.has(neighbor) && !reachableIds.has(neighbor)) { reachableIds.add(neighbor); queue.push(neighbor); } } result.rooms = result.rooms.filter(room => reachableIds.has(room.id)); }
  const activeIds = new Set(result.rooms.map(room => room.id));
  result.connections = result.connections.filter(connection => activeIds.has(connection.roomAId) && activeIds.has(connection.roomBId));
  for (const room of result.rooms) for (const direction of directions) if (!activeIds.has(room.neighbours[direction] ?? -1)) delete room.neighbours[direction];
  return result;
}
export function generateMaze(level: Level, random: SeededRandom): Level {
  const result = cloneLevel(level); if (!result.rooms.length) return result; const initialRoomId = result.rooms[0]!.id; const visited = new Set<number>([initialRoomId]); const stack = [initialRoomId];
  while (stack.length) { const current = stack[stack.length - 1]!; const room = getRoom(result, current); const choices = random.shuffle(Object.values(room.neighbours).filter((id): id is number => id !== undefined && !visited.has(id)));
    if (!choices.length) { stack.pop(); continue; } const next = choices[0]!; connect(result, current, next); visited.add(next); stack.push(next); }
  return result;
}
export function validateLevel(level: Level, startRoomId: number): Level {
  const result = cloneLevel(level);
  if (!result.rooms.length) return result;
  for (const room of result.rooms) if (!result.connections.some(c => c.roomAId === room.id || c.roomBId === room.id)) { const adjacent = Object.values(room.neighbours).find((id): id is number => id !== undefined); if (adjacent !== undefined) connect(result, room.id, adjacent); }
  const reachable = (from: number) => { const seen = new Set([from]); const queue = [from]; while (queue.length) { const id = queue.shift()!; for (const c of result.connections) { const next = c.roomAId === id ? c.roomBId : c.roomBId === id ? c.roomAId : undefined; if (next !== undefined && !seen.has(next)) { seen.add(next); queue.push(next); } } } return seen; };
  const activeStartRoomId = result.rooms.some(room => room.id === startRoomId) ? startRoomId : result.rooms[0]!.id;
  let seen = reachable(activeStartRoomId); while (seen.size < result.rooms.length) { const disconnected = result.rooms.find(r => !seen.has(r.id))!; const neighbor = Object.values(disconnected.neighbours).find((id): id is number => id !== undefined && seen.has(id)); if (neighbor === undefined) break; connect(result, disconnected.id, neighbor); seen = reachable(activeStartRoomId); }
  return result;
}
export function addExtraConnections(level: Level, percent: number, random: SeededRandom): Level {
  const result = cloneLevel(level); const candidates: [number, number][] = [];
  for (const room of result.rooms) for (const id of Object.values(room.neighbours)) if (id !== undefined && room.id < id && !hasConnection(result, room.id, id)) candidates.push([room.id, id]);
  const count = Math.round(candidates.length * Math.max(0, Math.min(100, percent)) / 100);
  for (const [a, b] of random.shuffle(candidates).slice(0, count)) connect(result, a, b);
  return result;
}
export function markPathEndpoints(level: Level, requestedStartRoomId: number): Level {
  const result = cloneLevel(level); if (!result.rooms.length) return result;
  for (const room of result.rooms) { room.isPathStart = false; room.isPathEnd = false; }
  const startRoomId = result.rooms.some(room => room.id === requestedStartRoomId) ? requestedStartRoomId : result.rooms[0]!.id;
  const distance = new Map<number, number>([[startRoomId, 0]]); const queue = [startRoomId];
  while (queue.length) { const id = queue.shift()!; for (const connection of result.connections) { const next = connection.roomAId === id ? connection.roomBId : connection.roomBId === id ? connection.roomAId : undefined; if (next !== undefined && !distance.has(next)) { distance.set(next, distance.get(id)! + 1); queue.push(next); } } }
  const endRoomId = [...distance.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0];
  getRoom(result, startRoomId).isPathStart = true; getRoom(result, endRoomId).isPathEnd = true; result.pathStartRoomId = startRoomId; result.pathEndRoomId = endRoomId;
  return result;
}
function hasRequiredConnections(level: Level, pairs: [number, number][]): boolean { return pairs.every(([a, b]) => hasConnection(level, a, b)); }
export function resolveRoomGroups(level: Level, enabled: boolean, maxGroups: number, random: SeededRandom): Level {
  const result = cloneLevel(level); if (!enabled) return result; const candidates: { ids: number[]; shape: 'square-2x2' | 'line-3' | 'l-3' }[] = [];
  for (const room of result.rooms) { const east = room.neighbours[Direction.East], south = room.neighbours[Direction.South]; if (east !== undefined && south !== undefined) { const diagonal = getRoom(result, south).neighbours[Direction.East]; if (diagonal !== undefined && hasRequiredConnections(result, [[room.id, east], [room.id, south], [east, diagonal], [south, diagonal]])) candidates.push({ ids: [room.id, east, south, diagonal], shape: 'square-2x2' }); if (hasRequiredConnections(result, [[room.id, east], [room.id, south]])) candidates.push({ ids: [room.id, east, south], shape: 'l-3' }); }
    const west = room.neighbours[Direction.West], north = room.neighbours[Direction.North]; if (east !== undefined && north !== undefined && hasRequiredConnections(result, [[room.id, east], [room.id, north]])) candidates.push({ ids: [room.id, east, north], shape: 'l-3' }); if (west !== undefined && south !== undefined && hasRequiredConnections(result, [[room.id, west], [room.id, south]])) candidates.push({ ids: [room.id, west, south], shape: 'l-3' }); if (west !== undefined && north !== undefined && hasRequiredConnections(result, [[room.id, west], [room.id, north]])) candidates.push({ ids: [room.id, west, north], shape: 'l-3' });
    const e1 = east === undefined ? undefined : getRoom(result, east).neighbours[Direction.East]; if (e1 !== undefined && hasRequiredConnections(result, [[room.id, east!], [east!, e1]])) candidates.push({ ids: [room.id, east!, e1], shape: 'line-3' });
    const s1 = south === undefined ? undefined : getRoom(result, south).neighbours[Direction.South]; if (s1 !== undefined && hasRequiredConnections(result, [[room.id, south!], [south!, s1]])) candidates.push({ ids: [room.id, south!, s1], shape: 'line-3' }); }
  const groupedRoomIds = new Set<number>();
  for (const candidate of random.shuffle(candidates)) { if (result.groups.length >= Math.max(0, maxGroups) || candidate.ids.some(id => { const room = getRoom(result, id); return groupedRoomIds.has(id) || room.isPathStart || room.isPathEnd || room.isFinalRoom || room.isLocked; })) continue; const groupId = result.groups.length + 1; result.groups.push({ id: groupId, roomIds: candidate.ids, shape: candidate.shape }); for (const id of candidate.ids) { groupedRoomIds.add(id); getRoom(result, id).groupId = groupId; getRoom(result, id).roomType = 'large'; } }
  return result;
}
function wallDirection(x: number, y: number, size: number): Direction | undefined { if (y === 0) return Direction.North; if (x === size - 1) return Direction.East; if (y === size - 1) return Direction.South; if (x === 0) return Direction.West; return undefined; }
export function generateGeometry(level: Level, roomSize: number): Level {
  const result = cloneLevel(level);
  for (const room of result.rooms) { room.tiles = []; for (let y = 0; y < roomSize; y++) for (let x = 0; x < roomSize; x++) { const edge = wallDirection(x, y, roomSize); let type = TileType.Available; if (edge) { const neighbor = room.neighbours[edge]; const connected = neighbor !== undefined && hasConnection(result, room.id, neighbor); const sameGroup = neighbor !== undefined && room.groupId !== undefined && room.groupId === getRoom(result, neighbor).groupId; type = sameGroup ? TileType.Available : connected && (x === Math.floor(roomSize / 2) || y === Math.floor(roomSize / 2)) ? TileType.Door : TileType.Wall; } room.tiles.push({ x, y, type }); } }
  return result;
}
function connectionDistances(level: Level, startRoomId: number): Map<number, number> { const distances = new Map<number, number>([[startRoomId, 0]]); const queue = [startRoomId]; while (queue.length) { const id = queue.shift()!; for (const connection of level.connections) { const next = connection.roomAId === id ? connection.roomBId : connection.roomBId === id ? connection.roomAId : undefined; if (next !== undefined && !distances.has(next)) { distances.set(next, distances.get(id)! + 1); queue.push(next); } } } return distances; }
export function generateStatus(level: Level, requestedStartRoomId: number, finalRoomCount: number, random: SeededRandom): Level {
  const result = cloneLevel(level); if (!result.rooms.length) return result;
  const startRoomId = result.rooms.some(room => room.id === requestedStartRoomId) ? requestedStartRoomId : result.rooms[0]!.id;
  const distances = connectionDistances(result, startRoomId); const startRoom = getRoom(result, startRoomId); const excludedKeyRoomIds = new Set([startRoomId, ...Object.values(startRoom.neighbours).filter((id): id is number => id !== undefined)]);
  for (const room of result.rooms) { room.deadendRoom = result.connections.filter(connection => connection.roomAId === room.id || connection.roomBId === room.id).length === 1; room.isFinalRoom = false; room.isLocked = false; room.keyRoom = false; }
  const finalRooms = result.rooms.filter(room => room.deadendRoom && room.id !== startRoomId).sort((a, b) => (distances.get(b.id) ?? -1) - (distances.get(a.id) ?? -1) || b.id - a.id).slice(0, Math.max(0, finalRoomCount));
  for (const room of finalRooms) { room.isFinalRoom = true; room.isLocked = true; }
  const keyRooms = random.shuffle(result.rooms.filter(room => !room.isLocked && !excludedKeyRoomIds.has(room.id)));
  for (const room of keyRooms.slice(0, finalRooms.length)) room.keyRoom = true;
  return result;
}
export function populateRooms(level: Level, random: SeededRandom): Level {
  const result = cloneLevel(level); let objectId = result.rooms.flatMap(room => room.placedObjects).reduce((max, object) => Math.max(max, object.id), 0) + 1;
  for (const room of result.rooms.filter(candidate => candidate.keyRoom)) { const tile = random.shuffle(room.tiles.filter(candidate => candidate.type === TileType.Available))[0]; if (tile) { tile.type = TileType.Occupied; room.placedObjects.push({ id: objectId++, type: 'key', roomId: room.id, tileX: tile.x, tileY: tile.y }); } }
  for (const room of result.rooms) {
    for (const door of room.tiles.filter(t => t.type === TileType.Door)) for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const key = `${door.x + dx},${door.y + dy}`; const tile = room.tiles.find(t => `${t.x},${t.y}` === key); if (tile?.type === TileType.Available) tile.type = TileType.DoorClearance; }
    const available = room.tiles.filter(t => t.type === TileType.Available); const count = Math.min(2, Math.floor(available.length / 25)); for (const tile of random.shuffle(available).slice(0, count)) { tile.type = TileType.Occupied; room.placedObjects.push({ id: objectId++, type: random.pick(['crate', 'table', 'pillar', 'chest'] as const), roomId: room.id, tileX: tile.x, tileY: tile.y }); }
  }
  return result;
}
export function generateLevel(settings: GenerationSettings): GenerationResult { const random = new SeededRandom(settings.seed); const snapshots = {} as Record<GenerationStage, Level>; snapshots[GenerationStage.Grid] = markPathEndpoints(generateGrid(settings), settings.startRoomId); const randomized = addExtraConnections(snapshots[1], settings.extraConnectionPercent, random); snapshots[GenerationStage.Maze] = markPathEndpoints(generateMaze(removeDisconnectedRooms(randomized), random), settings.startRoomId); snapshots[GenerationStage.Validation] = markPathEndpoints(validateLevel(snapshots[2], settings.startRoomId), settings.startRoomId); snapshots[GenerationStage.ExtraConnections] = markPathEndpoints(addExtraConnections(snapshots[3], settings.extraConnectionPercent, random), settings.startRoomId); snapshots[GenerationStage.Status] = markPathEndpoints(generateStatus(snapshots[4], settings.startRoomId, settings.finalRoomCount, random), settings.startRoomId); snapshots[GenerationStage.RoomGroups] = markPathEndpoints(resolveRoomGroups(snapshots[5], settings.groupingEnabled, settings.maxGroups, random), settings.startRoomId); snapshots[GenerationStage.Geometry] = markPathEndpoints(generateGeometry(snapshots[6], settings.roomSize), settings.startRoomId); snapshots[GenerationStage.Props] = markPathEndpoints(populateRooms(snapshots[7], random), settings.startRoomId); return { seed: settings.seed, settings: structuredClone(settings), snapshots }; }
export function exportLevel(result: GenerationResult): object { const level = result.snapshots[GenerationStage.Props]; return { seed: result.seed, settings: result.settings, rooms: level.rooms, connections: level.connections, groups: level.groups, props: level.rooms.flatMap(r => r.placedObjects) }; }
export function connectionDirection(room: Room, connection: { roomAId: number; roomBId: number }): Direction | undefined { const other = connection.roomAId === room.id ? connection.roomBId : connection.roomAId === room.id ? connection.roomAId : undefined; return other === undefined ? undefined : directions.find(d => room.neighbours[d] === other); }
export { opposite };
