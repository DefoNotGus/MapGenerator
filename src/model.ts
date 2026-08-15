export enum Direction { North = 'North', East = 'East', South = 'South', West = 'West' }
export enum TileType { Available = 'available', Wall = 'wall', Door = 'door', DoorClearance = 'door-clearance', Occupied = 'occupied' }
export enum GenerationStage { Grid = 1, Maze, Validation, ExtraConnections, Status, RoomGroups, Geometry, Props }
export type RoomType = 'standard' | 'large';
export type PropType = 'crate' | 'table' | 'pillar' | 'chest' | 'key';

export interface GenerationSettings {
  seed: number; width: number; height: number; roomSize: number; extraConnectionPercent: number;
  groupingEnabled: boolean; maxGroups: number; finalRoomCount: number; startRoomId: number;
}
export interface Room { id: number; gridX: number; gridY: number; neighbours: Partial<Record<Direction, number>>; groupId?: number; deadendRoom: boolean; isFinalRoom: boolean; keyRoom: boolean; isLocked: boolean; isPathStart: boolean; isPathEnd: boolean; roomType: RoomType; tiles: Tile[]; placedObjects: PlacedObject[]; }
export interface RoomConnection { roomAId: number; roomBId: number; direction: Direction; }
export interface RoomGroup { id: number; roomIds: number[]; shape: 'square-2x2' | 'line-3' | 'l-3'; }
export interface Tile { x: number; y: number; type: TileType; }
export interface PlacedObject { id: number; type: PropType; roomId: number; tileX: number; tileY: number; }
export interface Level { rooms: Room[]; connections: RoomConnection[]; groups: RoomGroup[]; pathStartRoomId?: number; pathEndRoomId?: number; }
export interface GenerationResult { seed: number; settings: GenerationSettings; snapshots: Record<GenerationStage, Level>; }

export const defaults: GenerationSettings = { seed: 827361, width: 4, height: 4, roomSize: 9, extraConnectionPercent: 15, groupingEnabled: true, maxGroups: 2, finalRoomCount: 3, startRoomId: 0 };
export const directions: Direction[] = [Direction.North, Direction.East, Direction.South, Direction.West];
export const opposite: Record<Direction, Direction> = { North: Direction.South, East: Direction.West, South: Direction.North, West: Direction.East };
export function cloneLevel(level: Level): Level { return structuredClone(level); }
