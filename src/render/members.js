import * as THREE from 'three';
import { colorForType } from './materials.js';

export function createMember(start, end, shape, index, name, memberType, alignment = 'center') {
  // 调试：输出起点和终点的详细信息
  console.log(`🔧 创建杆件 ${index} (${name}):`, {
    start: {
      hasX: typeof start.x === 'number',
      hasY: typeof start.y === 'number', 
      hasZ: typeof start.z === 'number',
      x: start.x,
      y: start.y,
      z: start.z,
      isVector3: start.isVector3,
      constructor: start.constructor.name
    },
    end: {
      hasX: typeof end.x === 'number',
      hasY: typeof end.y === 'number',
      hasZ: typeof end.z === 'number',
      x: end.x,
      y: end.y,
      z: end.z,
      isVector3: end.isVector3,
      constructor: end.constructor.name
    }
  });

  // 验证起点和终点
  if (!start || !end) {
    console.error(`杆件 ${index} 的起点或终点为空:`, { start, end });
    return null;
  }

  // 检查是否具有Vector3的属性（更宽松的检查）
  if (typeof start.x !== 'number' || typeof start.y !== 'number' || typeof start.z !== 'number' ||
      typeof end.x !== 'number' || typeof end.y !== 'number' || typeof end.z !== 'number') {
    console.error(`杆件 ${index} 的起点或终点坐标无效:`, { 
      start: { x: start.x, y: start.y, z: start.z, type: typeof start.x }, 
      end: { x: end.x, y: end.y, z: end.z, type: typeof end.x } 
    });
    return null;
  }

  // 检查坐标是否为有效数字
  if (isNaN(start.x) || isNaN(start.y) || isNaN(start.z) || 
      isNaN(end.x) || isNaN(end.y) || isNaN(end.z)) {
    console.error(`杆件 ${index} 的坐标包含NaN:`, { 
      start: { x: start.x, y: start.y, z: start.z }, 
      end: { x: end.x, y: end.y, z: end.z } 
    });
    return null;
  }

  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  
  // 检查长度是否有效
  if (isNaN(length) || length <= 0) {
    console.error(`杆件 ${index} 的长度无效:`, { length, start, end });
    return null;
  }
  
  direction.normalize();
  const path = new THREE.LineCurve3(start, end);
  const extrudeSettings = { steps: 1, bevelEnabled: false, extrudePath: path };
  
  // 验证shape参数
  if (!shape) {
    console.error(`杆件 ${index} 的shape参数无效`);
    return null;
  }

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  
  // 检查几何体是否有效
  if (!geometry || !geometry.attributes || !geometry.attributes.position) {
    console.error(`杆件 ${index} 的几何体创建失败`);
    return null;
  }

  // 处理不同的对齐方式
  if (alignment === 'end') {
    // 终点对齐：向起点方向移动整个长度
    geometry.translate(-length * direction.x, -length * direction.y, -length * direction.z);
  } else if (alignment === 'center') {
    // 中心对齐：向起点方向移动一半长度
    const offset = direction.clone().multiplyScalar(-length / 2);
    geometry.translate(offset.x, offset.y, offset.z);
  }
  // 'start' 对齐（起点对齐）：不需要移动，这是默认行为

  let color = colorForType(memberType, index === window.selectedMemberIndex);
  const material = new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.7, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.memberIndex = index; mesh.userData.name = name; mesh.userData.memberType = memberType;
  mesh.userData.alignment = alignment; // 添加对齐信息到用户数据，便于调试
  return mesh;
}