/**
 * 桁架布局算法 - 重构版本
 * 基于接口抽象实现，消除直接依赖，实现可扩展的桁架布局生成
 */

// 导入 THREE.js（使用 ES Module 版本）
import * as THREE from 'three';
import { ILayoutAlgorithm } from '../interfaces/ILayoutAlgorithm.js';

/**
 * 桁架布局算法实现
 */
export class TrussLayoutAlgorithm extends ILayoutAlgorithm {
  /**
   * 生成桁架布局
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

    // 生成节点
    const nodes = this.generateNodes(layoutParams);

    // 生成杆件
    const members = this.generateMembers(layoutParams, strategyConfig);

    // 应用杆件配置
    const configuredMembers = this.applyMemberConfigs(members, memberConfigs);

    // 构建结果
    const layout = {
      nodes,
      members: configuredMembers,
      metadata: {
        structureType: 'truss',
        algorithm: this.constructor.name,
        layoutParams,
        strategyConfig,
        templateId: template.template_id,
        generatedAt: new Date().toISOString()
      }
    };

    console.log('🏗️ 生成的布局数据:', {
      nodeCount: nodes.length,
      memberCount: configuredMembers.length,
      members: configuredMembers.map((member, i) => ({
        index: i,
        id: member.id,
        type: member.type,
        startNodeId: member.startNodeId,
        endNodeId: member.endNodeId,
        hasValidNodeIds: !!(member.startNodeId && member.endNodeId)
      }))
    });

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
      type: template.layout_config?.type || 'warren',
      span: instanceParamsLayout.span || baseParams.span || 7000,
      height1: instanceParamsLayout.height1 || baseParams.height1 || 1000,
      height2: instanceParamsLayout.height2 || baseParams.height2 || 1000,
      numPanels: instanceParamsLayout.numPanels || baseParams.numPanels || 12,
      overhang: instanceParamsLayout.overhang || baseParams.overhang || 0
    };
  }

  /**
   * 获取策略配置
   */
  async getStrategyConfig(template) {
    const layoutConfig = template.layout_config || {};

    const typeStrategyName = layoutConfig.type_strategy || 'warren';
    const connectionStrategyName = layoutConfig.connection_strategy || 'standard';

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
   * 生成桁架节点
   */
  generateNodes(params) {
    const { type, span, height1, height2, numPanels } = params;
    const panelWidth = span / numPanels;
    const nodes = [];

    // 下弦节点
    for (let i = 0; i <= numPanels; i++) {
      const position = new THREE.Vector3(i * panelWidth, 0, 0);
      const node = {
        id: `bottom_${i}`,
        position: position,
        type: 'bottom_chord'
      };
      nodes.push(node);
    }

    // 上弦节点
    switch (type) {
      case 'pitched': {
        const H_start = height1;
        const H_end = height2;
        const H_diff = H_end - H_start;

        for (let i = 0; i <= numPanels; i++) {
          const x = i * panelWidth;
          const y = H_start + (x / span) * H_diff;
          const position = new THREE.Vector3(x, y, 0);
          const node = {
            id: `top_${i}`,
            position: position,
            type: 'top_chord'
          };
          nodes.push(node);
        }
        break;
      }

      case 'flat': {
        const height = Math.max(height1, height2);
        for (let i = 0; i <= numPanels; i++) {
          const position = new THREE.Vector3(i * panelWidth, height, 0);
          const node = {
            id: `top_${i}`,
            position: position,
            type: 'top_chord'
          };
          nodes.push(node);
        }
        break;
      }

      case 'warren':
      case 'pratt':
      default: {
        // 默认使用平顶
        const height = height1;
        for (let i = 0; i <= numPanels; i++) {
          const position = new THREE.Vector3(i * panelWidth, height, 0);
          const node = {
            id: `top_${i}`,
            position: position,
            type: 'top_chord'
          };
          nodes.push(node);
        }
        break;
      }
    }

    console.log('🏗️ 生成的节点数据:', nodes.map(node => ({
      id: node.id,
      type: node.type,
      hasPosition: !!node.position,
      positionType: typeof node.position,
      isVector3: node.position && node.position.isVector3,
      x: node.position && node.position.x,
      y: node.position && node.position.y,
      z: node.position && node.position.z
    })));

    return nodes;
  }

  /**
   * 生成桁架杆件
   */
  generateMembers(params, strategyConfig) {
    const { type, numPanels } = params;
    const members = [];

    // 获取策略配置中的杆件类型
    const chordType = strategyConfig.typeStrategy?.chord_type || 'BOTTOM_CHORD';
    const topChordType = strategyConfig.typeStrategy?.top_chord_type || 'TOP_CHORD';
    const webType = strategyConfig.typeStrategy?.web_type || 'WEB_DIAGONAL';
    const webVerticalType = strategyConfig.typeStrategy?.web_vertical_type || 'VERTICAL_POST';
    const webDiagonalType = strategyConfig.typeStrategy?.web_diagonal_type || 'WEB_DIAGONAL';

    // 获取连接策略
    const chordConnection = strategyConfig.connectionStrategy?.chord_connection || 'center_to_center';
    const webConnection = strategyConfig.connectionStrategy?.web_connection || 'center_to_center';

    // 生成下弦杆件
    for (let i = 0; i < numPanels; i++) {
      const member = {
        id: `bottom_chord_${i}`,
        type: chordType,
        startNodeId: `bottom_${i}`,
        endNodeId: `bottom_${i + 1}`,
        name: `下弦杆${i + 1}`,
        connectionRule: chordConnection
      };
      members.push(member);
    }

    // 生成上弦杆件
    for (let i = 0; i < numPanels; i++) {
      const member = {
        id: `top_chord_${i}`,
        type: topChordType,
        startNodeId: `top_${i}`,
        endNodeId: `top_${i + 1}`,
        name: `上弦杆${i + 1}`,
        connectionRule: chordConnection
      };
      members.push(member);
    }

    // 根据桁架类型生成腹杆
    switch (type) {
      case 'warren': {
        // Warren桁架 - 交替斜腹杆
        const webTypes = Array.isArray(webType) ? webType : [webType];

        for (let i = 0; i < numPanels; i++) {
          const currentWebType = webTypes[i % webTypes.length];

          // 第一根斜腹杆：从下弦节点到上弦节点
          if (i < numPanels) {
            members.push({
              id: `web_diagonal_${i}_1`,
              type: currentWebType,
              startNodeId: `bottom_${i}`,
              endNodeId: `top_${i + 1}`,
              name: `斜腹杆${2 * i + 1}`,
              connectionRule: webConnection
            });
          }

          // 第二根斜腹杆：从上弦节点到下弦节点
          if (i > 0) {
            members.push({
              id: `web_diagonal_${i}_2`,
              type: currentWebType,
              startNodeId: `top_${i}`,
              endNodeId: `bottom_${i}`,
              name: `斜腹杆${2 * i}`,
              connectionRule: webConnection
            });
          }
        }
        break;
      }

      case 'pratt': {
        // Pratt桁架 - 垂直腹杆 + 斜腹杆
        for (let i = 1; i < numPanels; i++) {
          // 垂直腹杆（奇数节点）
          members.push({
            id: `web_vertical_${i}`,
            type: webVerticalType,
            startNodeId: `bottom_${i}`,
            endNodeId: `top_${i}`,
            name: `垂直腹杆${i}`,
            connectionRule: webConnection
          });

          // 斜腹杆（偶数节点，从上弦到下弦）
          if (i % 2 === 0) {
            members.push({
              id: `web_diagonal_${i}`,
              type: webDiagonalType,
              startNodeId: `top_${i}`,
              endNodeId: `bottom_${i + 1}`,
              name: `斜腹杆${i}`,
              connectionRule: webConnection
            });
          } else {
            // 斜腹杆（奇数节点，从下弦到上弦）
            members.push({
              id: `web_diagonal_${i}`,
              type: webDiagonalType,
              startNodeId: `bottom_${i}`,
              endNodeId: `top_${i + 1}`,
              name: `斜腹杆${i}`,
              connectionRule: webConnection
            });
          }
        }
        break;
      }

      case 'pitched': {
        // 坡屋顶桁架 - 所有垂直腹杆 + 所有斜腹杆
        for (let i = 0; i <= numPanels; i++) {
          // 垂直腹杆
          if (i <= numPanels) {
            members.push({
              id: `web_vertical_${i}`,
              type: webVerticalType,
              startNodeId: `bottom_${i}`,
              endNodeId: `top_${i}`,
              name: `垂直腹杆${i}`,
              connectionRule: webConnection
            });
          }

          // 斜腹杆（除了最后一个节点）
          if (i < numPanels) {
            members.push({
              id: `web_diagonal_${i}`,
              type: webDiagonalType,
              startNodeId: `bottom_${i}`,
              endNodeId: `top_${i + 1}`,
              name: `斜腹杆${i}`,
              connectionRule: webConnection
            });
          }
        }
        break;
      }

      case 'flat': {
        // 平行弦桁架 - 垂直腹杆 + 斜腹杆交叉
        for (let i = 1; i < numPanels; i++) {
          // 垂直腹杆
          members.push({
            id: `web_vertical_${i}`,
            type: webVerticalType,
            startNodeId: `bottom_${i}`,
            endNodeId: `top_${i}`,
            name: `垂直腹杆${i}`,
            connectionRule: webConnection
          });

          // 斜腹杆（交叉模式）
          if (i % 2 === 1) {
            // 左上到右下
            members.push({
              id: `web_diagonal_${i}_1`,
              type: webDiagonalType,
              startNodeId: `top_${i - 1}`,
              endNodeId: `bottom_${i}`,
              name: `斜腹杆${2 * i - 1}`,
              connectionRule: webConnection
            });
          } else {
            // 右上到左下
            members.push({
              id: `web_diagonal_${i}_2`,
              type: webDiagonalType,
              startNodeId: `top_${i}`,
              endNodeId: `bottom_${i}`,
              name: `斜腹杆${2 * i}`,
              connectionRule: webConnection
            });
          }
        }
        break;
      }
    }

    return members;
  }

  /**
   * 获取支持的结构类型
   */
  getSupportedStructureTypes() {
    return ['truss'];
  }

  /**
   * 获取支持的桁架类型
   */
  getSupportedTrussTypes() {
    return ['warren', 'pratt', 'pitched', 'flat'];
  }

  /**
   * 获取算法元数据
   */
  getAlgorithmMetadata() {
    return {
      ...super.getAlgorithmMetadata(),
      version: '2.0.0',
      description: '可扩展的桁架布局算法',
      supportedTrussTypes: this.getSupportedTrussTypes(),
      capabilities: [
        'interface_driven',
        'configurable_strategies',
        'multiple_truss_types',
        'parameter_validation',
        'layout_validation'
      ]
    };
  }

  /**
   * 验证桁架特定参数
   */
  async validateTrussParams(params) {
    const errors = [];

    if (params.span <= 0) {
      errors.push('跨度必须为正数');
    }

    if (params.numPanels < 1 || params.numPanels > 100) {
      errors.push('面板数量必须在1-100之间');
    }

    if (params.height1 <= 0 || params.height2 <= 0) {
      errors.push('高度必须为正数');
    }

    if (params.numPanels > 0 && params.span / params.numPanels > 3000) {
      errors.push('单个面板长度不宜超过3000mm');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}