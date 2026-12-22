import {buildRaceTruck} from './monster-truck.js?v=arena1';

// Riptide 17 uses the lower cab, flared fenders, wide independent tread
// blocks, open spare carrier and short-course geometry in the shared rig.
export function buildTrophy(T,vehicle,mat,profile) {
  return buildRaceTruck(T,vehicle,profile,true);
}
