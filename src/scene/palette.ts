export interface ScenePalette {
  sky: string;
  ground: string;
  slab: string;
  path: string;
  sun: number;
  fill: number;
  night: boolean;
}

export const DAY: ScenePalette = {
  sky: '#dbeaf7',
  ground: '#c5e0cc',
  slab: '#f0f3f7',
  path: '#d3dce8',
  sun: 2.3,
  fill: 1.75,
  night: false,
};

export const NIGHT: ScenePalette = {
  sky: '#16233f',
  ground: '#2d4c57',
  slab: '#5c6b86',
  path: '#7f90ae',
  sun: 1.5,
  fill: 1.75,
  night: true,
};

/** Flat colours shared by every model. */
export const C = {
  white: '#ffffff',
  paper: '#f4f7fb',
  blue: '#2457e6',
  blueSoft: '#9dbbff',
  sky: '#bcd6f7',
  green: '#12a06a',
  mint: '#bfe6d3',
  red: '#e5484d',
  coral: '#ffb8a8',
  yellow: '#ffc53d',
  lemon: '#ffe7a3',
  dark: '#26344f',
  steel: '#9aabc2',
  steelLight: '#cfd9e6',
  wood: '#c08a5a',
  bread: '#e9a13b',
  breadTop: '#c97b22',
  leaf: '#4fae79',
  leafDark: '#3b9566',
  skin: '#f1c7a3',
  glass: '#cfe6fb',
  glow: '#ffd36b',
  fire: '#ff7a3d',
} as const;

export const SHIRTS = [
  '#2f6df6',
  '#f2705f',
  '#ffc53d',
  '#19a974',
  '#6b8afd',
  '#ff9f6e',
  '#4cc3c7',
  '#e06aa3',
  '#ffffff',
];
