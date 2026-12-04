import assert from "node:assert/strict";
import test from "node:test";
import { box, buffer, project, type Surface } from "../src/camp-light/geometry.ts";

test("a raised lintel leaves daylight between its feet and its projected beam", () => {
  const surface: Surface = [];
  box(surface, 0, 2, 0, 10, 0, 2);
  box(surface, 12, 14, 0, 10, 0, 2);
  box(surface, 0, 14, 9, 10, 0, 2);
  const target = buffer(48, 48);
  project(target, {name:"gate", x:10, y:10, surface}, 0, .5, 1);
  const at = (x:number, y:number) => target.owners[y*target.width+x];
  assert.equal(at(10,10), 0);
  assert.equal(at(17,11), -1);
  assert.equal(at(19,20), 0);
});

test("turning a caster reflects its geometry while the light keeps its direction", () => {
  const surface: Surface = [];
  box(surface, 4, 6, 7, 8, 0, 2);
  const cast = {name:"limb", x:20, y:10, surface};
  for (const flip of [false,true]) {
    const target=buffer(40,24);
    project(target,cast,0,1,1,1,flip);
    assert.equal(target.owners[18*40+(flip?22:32)],0);
    assert.equal(target.owners[10*40+20],-1);
  }
});
