import { createContext, useContext } from 'react';

export type SceneSize = { width: number; height: number };

export const SceneContext = createContext<SceneSize>({ width: 0, height: 0 });

export const useSceneSize = () => useContext(SceneContext);
