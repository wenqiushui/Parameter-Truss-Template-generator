import { createCorrectCLipSection } from './c_lip.js';

export function createCLipShape(params) {
  const { H, B, T, L, piercePointKey, rotationRad } = params;
  const sectionData = createCorrectCLipSection({ H, B, T, L });
  let shape;
  if (piercePointKey && sectionData.penetrationSystem.getPenetrationPoint(piercePointKey)) {
    shape = sectionData.toThreeShape(piercePointKey, rotationRad);
  } else {
    shape = sectionData.toThreeShape('Centroid', rotationRad);
  }
  return shape;
}