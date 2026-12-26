/**
 * The engine's public API. The UI and the data loader import only from here (a test enforces it
 * for src/ui). Pure: no DOM access, no JSON imports anywhere in this folder outside tests.
 */
export * from './types';
export { chooseBoxScale, DatasetError, ID_PATTERN, indexDataset, parseDataset, type DatasetIndex } from './dataset';
export * from './engine';
export * from './feasibility';
export * from './hash';
export * from './format';
export * from './facts';
export * from './content';
export * from './compile';
export * from './politics-types';
export * from './politics';
export { compilePolitics, PoliticsError, type CompileOptions, type RawPoliticsFacts } from './politics-compile';
export { validatePositions, validateProcedure, validatePoliticsContent, bannedWordsIn, contentStrings } from './politics-validate';
