/**
 * 墙体布局算法 - 重构版本
 * 基于接口抽象实现，消除直接依赖，实现可扩展的墙体布局生成
 */

// 导入 THREE.js（使用 ES Module 版本）
import * as THREE from 'three';
import { ILayoutAlgorithm } from '../interfaces/ILayoutAlgorithm.js';

/**
 * 墙体布局算法实现
 */
export class WallLayoutAlgorithm extends ILayoutAlgorithm {
  /**
   * 生成墙体布局
   */
  async generateLayout(template, instanceParams = {}) {
    // 验证输入
    const inputValidation = await this.validateInputs(template, instanceParams);
    if (!inputValidation.valid) {
      throw new Error(`输入验证失败: ${inputValidation.errors.join(', ')}`);
    }

    // 提取参数
    const layoutParams = this.extractLayoutParams(template, instanceParams);
    const memberConfigs = template.member_configs;

    // 获取策略配置
    const strategyConfig = await this.getStrategyConfig(template);

    // 生成节点和节点索引映射
    const { nodes, nodeIndex } = this.generateNodes(layoutParams);

    // 生成杆件
    const members = this.generateMembers(layoutParams, strategyConfig, nodes, nodeIndex);

    // 应用杆件配置
    const configuredMembers = this.applyMemberConfigs(members, memberConfigs);

    // 构建结果
    const layout = {
      nodes,
      members: configuredMembers,
      metadata: {
        structureType: 'wall',
        algorithm: this.constructor.name,
        layoutParams,
        strategyConfig,
        templateId: template.template_id,
        generatedAt: new Date().toISOString()
      }
    };

    // 验证生成的布局
    const layoutValidation = this.validateGeneratedLayout(layout);
    if (!layoutValidation.valid) {
      throw new Error(`布局验证失败: ${layoutValidation.errors.join(', ')}`);
    }

    return layout;
  }

  /**
   * 提取布局参数
   */
  extractLayoutParams(template, instanceParams) {
    const baseParams = template.layout_params || {};
    const instanceParamsLayout = instanceParams.layout_params || {};

    return {
      width: instanceParamsLayout.width || baseParams.width || 6000,
      height: instanceParamsLayout.height || baseParams.height || 3000,
      studSpacing: instanceParamsLayout.studSpacing || baseParams.studSpacing || 406,
      openingStudSpacing: instanceParamsLayout.openingStudSpacing || baseParams.openingStudSpacing || 203,
      openings: instanceParamsLayout.openings || baseParams.openings || []
    };
  }

  /**
   * 获取策略配置
   */
  async getStrategyConfig(template) {
    const layoutConfig = template.layout_config || {};

    const typeStrategyName = layoutConfig.type_strategy || 'standard_frame';
    const connectionStrategyName = layoutConfig.connection_strategy || 'standard_cfs';

    const [typeStrategy, connectionStrategy] = await Promise.all([
      this.configProvider.getStrategyConfig('type', typeStrategyName),
      this.configProvider.getStrategyConfig('connection', connectionStrategyName)
    ]);

    return {
      typeStrategy: typeStrategy || {},
      connectionStrategy: connectionStrategy || {},
      typeStrategyName,
      connectionStrategyName
    };
  }

  /**
   * 生成墙体节点和杆件 - 采用原有工作版本的算法
   */
  generateNodes(params) {
    const { width, height, studSpacing, openingStudSpacing, openings } = params;
    const nodes = [];
    const nodeIndex = new Map();

    // 节点获取函数
    function getNodeIndex(x, y, z) {
      const key = `${x},${y},${z}`;
      if (nodeIndex.has(key)) return nodeIndex.get(key);
      const idx = nodes.length;
      nodes.push(new THREE.Vector3(x, y, z));
      nodeIndex.set(key, idx);
      return idx;
    }

    // 生成墙体节点 - 基于原有工作版本
    const xCoordsSet = new Set([0, width]);

    // 添加常规立柱位置
    for (let i = 1; i < Math.floor(width / studSpacing); i++) {
      const x = i * studSpacing;
      const inOpen = openings.some(op => x > op.X_start && x < op.X_start + op.W_open);
      if (!inOpen) xCoordsSet.add(x);
    }

    // 添加开孔边缘立柱位置
    openings.forEach(op => {
      let i = 1;
      const x0 = op.X_start;
      const x1 = op.X_start + op.W_open;
      while (true) {
        const x = x0 + i * openingStudSpacing;
        if (x >= x1) break;
        xCoordsSet.add(x);
        i++;
      }
      xCoordsSet.add(x0);
      xCoordsSet.add(x1);
    });

    const xCoords = Array.from(xCoordsSet).sort((a,b)=>a-b);

    // 生成底轨和顶轨的节点（已通过getNodeIndex自动处理）
    getNodeIndex(0, 0, 0);
    getNodeIndex(width, 0, 0);
    getNodeIndex(0, height, 0);
    getNodeIndex(width, height, 0);

    // 为每个x坐标生成立柱节点
    xCoords.forEach(x => {
      if (typeof x !== 'number' || isNaN(x)) return;

      const intervals = [];
      openings.forEach(op => {
        const x0 = op.X_start;
        const x1 = op.X_start + op.W_open;
        if (x >= x0 && x <= x1) intervals.push([op.Z_bottom, op.Z_bottom + op.H_open]);
      });

      intervals.sort((a,b)=>a[0]-b[0]);

      if (intervals.length === 0) {
        // 完整立柱
        getNodeIndex(x, 1.09, 0); // 底部偏移
        getNodeIndex(x, height - 1.09, 0); // 顶部偏移
      } else {
        // 分段立柱（有开孔）
        let p = 1.09;
        intervals.forEach(([z0,z1]) => {
          if (z0 > p) {
            getNodeIndex(x, p, 0);
            getNodeIndex(x, z0, 0);
          }
          p = Math.max(p, z1);
        });
        if (height - 1.09 > p) {
          getNodeIndex(x, p, 0);
          getNodeIndex(x, height - 1.09, 0);
        }
      }
    });

    // 生成开孔相关节点
    openings.forEach(op => {
      const x0 = op.X_start - 41; // T_flange
      const x1 = op.X_start + op.W_open + 41;
      const zTop = op.Z_bottom + op.H_open;

      // 过梁节点
      getNodeIndex(x0, zTop, 0);
      getNodeIndex(x1, zTop, 0);

      // 窗台节点（如果是窗户）
      const isWindow = (op.type === 'window') || (op.type == null && op.Z_bottom > 0);
      if (isWindow) {
        const zBot = op.Z_bottom;
        getNodeIndex(x0, zBot, 0);
        getNodeIndex(x1, zBot, 0);
      }
    });

    return { nodes, nodeIndex };
  }

  /**
   * 生成墙体杆件
   */
  generateMembers(params, strategyConfig, nodes, nodeIndex) {
    const { width, height, studSpacing, openingStudSpacing, openings } = params;
    const members = [];

    // 获取策略配置
    const studTrackConnection = strategyConfig.connectionStrategy?.stud_track_connection || 'stud_to_track';
    const headerConnection = strategyConfig.connectionStrategy?.header_connection || 'lap_connection';
    const sillConnection = strategyConfig.connectionStrategy?.sill_connection || 'center_to_center';

    // 节点索引映射（使用外部传入的nodeIndex）
    function getNodeIndex(x, y, z) {
      const key = `${x},${y},${z}`;
      if (nodeIndex.has(key)) return nodeIndex.get(key);

      // 在现有节点中查找
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (Math.abs(node.x - x) < 0.1 && Math.abs(node.y - y) < 0.1 && Math.abs(node.z - z) < 0.1) {
          nodeIndex.set(key, i);
          return i;
        }
      }

      // 如果没找到，创建新节点（这种情况应该很少）
      const idx = nodes.length;
      nodes.push(new THREE.Vector3(x, y, z));
      nodeIndex.set(key, idx);
      return idx;
    }

    // 生成底轨（考虑门洞口）
    const doorSpans = [];
    openings.forEach(op => {
      const isDoor = (op.type === 'door') || (op.type == null && op.Z_bottom === 0);
      if (isDoor) {
        const a = Math.max(0, op.X_start);
        const b = Math.min(width, op.X_start + op.W_open);
        doorSpans.push([a,b]);
      }
    });

    doorSpans.sort((p,q)=>p[0]-q[0]);
    const merged = [];
    doorSpans.forEach(([a,b]) => {
      if (!merged.length || a > merged[merged.length-1][1]) {
        merged.push([a,b]);
      } else if (b > merged[merged.length-1][1]) {
        merged[merged.length-1][1] = b;
      }
    });

    let prev = 0;
    if (merged.length) {
      merged.forEach(([a,b]) => {
        if (a > prev) {
          const s = getNodeIndex(prev, 0, 0);
          const e = getNodeIndex(a, 0, 0);
          members.push({
            id: `bottom_track_${members.length}`,
            type: 'BOTTOM_TRACK',
            startNodeId: s,
            endNodeId: e,
            name: '底部导梁',
            connectionRule: studTrackConnection
          });
        }
        prev = Math.max(prev, b);
      });
      if (prev < width) {
        const s = getNodeIndex(prev, 0, 0);
        const e = getNodeIndex(width, 0, 0);
        members.push({
          id: `bottom_track_${members.length}`,
          type: 'BOTTOM_TRACK',
          startNodeId: s,
          endNodeId: e,
          name: '底部导梁',
          connectionRule: studTrackConnection
        });
      }
    } else {
      const s = getNodeIndex(0, 0, 0);
      const e = getNodeIndex(width, 0, 0);
      members.push({
        id: 'bottom_track_0',
        type: 'BOTTOM_TRACK',
        startNodeId: s,
        endNodeId: e,
        name: '底部导梁',
        connectionRule: studTrackConnection
      });
    }

    // 生成顶轨
    const ts = getNodeIndex(0, height, 0);
    const te = getNodeIndex(width, height, 0);
    members.push({
      id: 'top_track_0',
      type: 'TOP_TRACK',
      startNodeId: ts,
      endNodeId: te,
      name: '顶部导梁',
      connectionRule: studTrackConnection
    });

    // 计算立柱位置（与节点生成相同的逻辑）
    const xCoordsSet = new Set([0, width]);
    for (let i = 1; i < Math.floor(width / studSpacing); i++) {
      const x = i * studSpacing;
      const inOpen = openings.some(op => x > op.X_start && x < op.X_start + op.W_open);
      if (!inOpen) xCoordsSet.add(x);
    }

    openings.forEach(op => {
      let i = 1;
      const x0 = op.X_start;
      const x1 = op.X_start + op.W_open;
      while (true) {
        const x = x0 + i * openingStudSpacing;
        if (x >= x1) break;
        xCoordsSet.add(x);
        i++;
      }
      xCoordsSet.add(x0);
      xCoordsSet.add(x1);
    });

    const xCoords = Array.from(xCoordsSet).sort((a,b)=>a-b);

    // 生成立柱
    xCoords.forEach((x, studIndex) => {
      if (typeof x !== 'number' || isNaN(x)) return;

      const intervals = [];
      openings.forEach(op => {
        const x0 = op.X_start;
        const x1 = op.X_start + op.W_open;
        if (x >= x0 && x <= x1) intervals.push([op.Z_bottom, op.Z_bottom + op.H_open]);
      });

      intervals.sort((a,b)=>a[0]-b[0]);

      if (intervals.length === 0) {
        // 完整立柱
        const s = getNodeIndex(x, 1.09, 0);
        const e = getNodeIndex(x, height - 1.09, 0);
        members.push({
          id: `field_stud_${studIndex}`,
          type: 'FIELD_STUD',
          startNodeId: s,
          endNodeId: e,
          name: `立柱 ${x.toFixed(0)}`,
          connectionRule: studTrackConnection
        });
      } else {
        // 分段立柱（碎立柱）
        let p = 1.09;
        intervals.forEach(([z0,z1]) => {
          if (z0 > p) {
            const s = getNodeIndex(x, p, 0);
            const e = getNodeIndex(x, z0, 0);
            members.push({
              id: `cripple_stud_${studIndex}_${members.length}`,
              type: 'CRIPPLE_STUD',
              startNodeId: s,
              endNodeId: e,
              name: '碎立柱',
              connectionRule: studTrackConnection
            });
          }
          p = Math.max(p, z1);
        });
        if (height - 1.09 > p) {
          const s = getNodeIndex(x, p, 0);
          const e = getNodeIndex(x, height - 1.09, 0);
          members.push({
            id: `cripple_stud_${studIndex}_${members.length}`,
            type: 'CRIPPLE_STUD',
            startNodeId: s,
            endNodeId: e,
            name: '碎立柱',
            connectionRule: studTrackConnection
          });
        }
      }
    });

    // 生成过梁和窗台
    openings.forEach((op, opIndex) => {
      const x0 = op.X_start - 41; // T_flange
      const x1 = op.X_start + op.W_open + 41;
      const zTop = op.Z_bottom + op.H_open;

      // 过梁
      const hs = getNodeIndex(x0, zTop, 0);
      const he = getNodeIndex(x1, zTop, 0);
      members.push({
        id: `header_${opIndex}`,
        type: 'HEADER',
        startNodeId: hs,
        endNodeId: he,
        name: '过梁',
        connectionRule: headerConnection
      });

      // 窗台（仅对窗户）
      const isWindow = (op.type === 'window') || (op.type == null && op.Z_bottom > 0);
      if (isWindow) {
        const zBot = op.Z_bottom;
        const ss = getNodeIndex(x0, zBot, 0);
        const se = getNodeIndex(x1, zBot, 0);
        members.push({
          id: `sill_${opIndex}`,
          type: 'SILL',
          startNodeId: ss,
          endNodeId: se,
          name: '窗台',
          connectionRule: sillConnection
        });
      }
    });

    return members;
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    return ['wall'];
  }

  /**
   * 获取支持的墙体类型
   */
  getSupportedWallTypes() {
    return ['standard_frame', 'load_bearing', 'curtain_wall'];
  }

  /**
   * 获取算法元数据
   */
  getAlgorithmMetadata() {
    return {
      ...super.getAlgorithmMetadata(),
      version: '2.0.0',
      description: '可扩展的墙体布局算法',
      supportedWallTypes: this.getSupportedWallTypes(),
      capabilities: [
        'interface_driven',
        'configurable_strategies',
        'opening_handling',
        'automatic_stud_spacing',
        'parameter_validation',
        'layout_validation'
      ]
    };
  }

  /**
   * 验证墙体特定参数
   */
  async validateWallParams(params) {
    const errors = [];

    if (params.width <= 0 || params.width > 50000) {
      errors.push('墙体宽度必须在0-50000mm之间');
    }

    if (params.height <= 0 || params.height > 20000) {
      errors.push('墙体高度必须在0-20000mm之间');
    }

    if (params.studSpacing < 200 || params.studSpacing > 1000) {
      errors.push('立柱间距必须在200-1000mm之间');
    }

    if (params.openingStudSpacing < 100 || params.openingStudSpacing > 600) {
      errors.push('开孔处立柱间距必须在100-600mm之间');
    }

    // 验证开孔
    if (Array.isArray(params.openings)) {
      params.openings.forEach((opening, index) => {
        if (opening.X_start < 0 || opening.X_start + opening.W_open > params.width) {
          errors.push(`开孔${index + 1}超出墙体范围`);
        }

        if (opening.Z_bottom < 0 || opening.Z_bottom + opening.H_open > params.height) {
          errors.push(`开孔${index + 1}高度超出墙体范围`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}