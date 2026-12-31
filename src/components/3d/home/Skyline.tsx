import React from 'react';
import { KitMeshes, type Kit } from './kit';
import { blocks } from './blocks';
import { cityOfDreams } from './cityOfDreams';
import { curvedTowers } from './curvedTowers';
import { leaningTower } from './leaningTower';
import { Signs } from './Signs';

function build(kit: Kit) {
  curvedTowers(kit);
  cityOfDreams(kit);
  blocks(kit);
  leaningTower(kit);
}

/** Every building except the Lotus Tower. */
export const Skyline: React.FC = () => (
  <>
    <KitMeshes build={build} />
    <Signs />
  </>
);
