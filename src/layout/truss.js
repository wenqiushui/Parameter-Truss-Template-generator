// 导入 THREE.js（使用 ES Module 版本）
import * as THREE from 'three';
import { configLoader } from '../config/configLoader.js';
import { TrussLayoutAlgorithm } from '../algorithms/TrussLayoutAlgorithm.js';

/**
 * 获取桁架布局数据 - 使用新的架构化算法
 * @param {string} type - 桁架类型 (warren/pratt/pitched/flat)
 * @param {number} span - 跨度
 * @param {number} height1 - 起始高度
 * @param {number} height2 - 终止高度
 * @param {number} numPanels - 面数
 * @param {string} typeStrategy - 类型分配策略
 * @param {string} connectionStrategy - 连接规则策略
 * @param {Object} memberConfigs - 杆件配置覆盖参数 {memberType: {profile_override, material_override, connection_rule_override}}
 * @returns {Promise<Object>} 布局数据 {nodes, members, typeStrategy, connectionStrategy}
 */
export async function getTrussData(type, span, height1, height2, numPanels,
                           typeStrategy = 'warren', connectionStrategy = 'standard', memberConfigs = null) {
  console.log('使用新的 TrussLayoutAlgorithm 生成桁架数据...');

  try {
    // 等待配置加载完成
    await configLoader.waitForLoad();
    configLoader.setStructureType('truss');

    // 设置配置提供者
    const configProvider = {
      getStrategyConfig: async (strategyType, strategyName) => {
        if (strategyType === 'type') {
          return configLoader.getTypeStrategy(strategyName);
        } else if (strategyType === 'connection') {
          return configLoader.getConnectionStrategy(strategyName);
        }
        return null;
      }
    };

    // 创建桁架布局算法实例
    const algorithm = new TrussLayoutAlgorithm(configProvider);

    // 创建模板对象
    const template = {
      template_id: `truss_${type}_${Date.now()}`,
      layout_config: {
        structure_type: 'truss',
        type: type,
        type_strategy: typeStrategy,
        connection_strategy: connectionStrategy
      },
      layout_params: {
        type: type,
        span: span,
        height1: height1,
        height2: height2,
        numPanels: numPanels,
        overhang: 0
      },
      member_configs: memberConfigs || {}
    };

    // 生成布局
    console.log('开始生成桁架布局，模板:', template);
    const layout = await algorithm.generateLayout(template);

    console.log('桁架布局生成完成:', {
      nodes: layout.nodes.length,
      members: layout.members.length,
      metadata: layout.metadata
    });

    if (!layout.nodes || layout.nodes.length === 0) {
      console.error('生成的桁架节点为空');
      return { nodes: [], members: [], typeStrategy, connectionStrategy };
    }

    if (!layout.members || layout.members.length === 0) {
      console.error('生成的桁架杆件为空');
      return { nodes: [], members: [], typeStrategy, connectionStrategy };
    }

    console.log('第一个桁架杆件样本:', layout.members[0]);

    // 转换节点格式：将节点对象转换为直接的 THREE.Vector3 对象
    const vectorNodes = layout.nodes.map(node => {
      if (node.position && node.position.isVector3) {
        return node.position;
      } else if (node.position && typeof node.position === 'object') {
        // 如果是普通对象，转换为 THREE.Vector3
        return new THREE.Vector3(
          node.position.x || 0,
          node.position.y || 0,
          node.position.z || 0
        );
      } else {
        // 默认为原点
        return new THREE.Vector3(0, 0, 0);
      }
    });

    // 转换新算法的输出格式为渲染系统期望的格式
    const formattedMembers = layout.members.map((member, index) => {
      if (member.startNodeId === undefined || member.startNodeId === null || 
          member.endNodeId === undefined || member.endNodeId === null) {
        console.error('桁架杆件缺少节点ID:', member);
        return null;
      }
      
      // 查找节点索引
      const startIndex = layout.nodes.findIndex(node => node.id === member.startNodeId);
      const endIndex = layout.nodes.findIndex(node => node.id === member.endNodeId);
      
      if (startIndex === -1 || endIndex === -1) {
        console.error(`杆件 ${index} 找不到对应的节点索引:`, {
          startNodeId: member.startNodeId,
          endNodeId: member.endNodeId,
          startIndex,
          endIndex,
          availableNodes: layout.nodes.map(n => n.id)
        });
        return null;
      }
      
      return {
        nodes: [startIndex, endIndex], // 使用节点索引而不是ID
        name: member.name,
        type: member.type,
        // 保留原始属性以备后用
        id: member.id,
        connectionRule: member.connectionRule,
        startNodeId: member.startNodeId, // 保留ID以备调试
        endNodeId: member.endNodeId
      };
    }).filter(member => member !== null);

    console.log('格式化后的桁架杆件数量:', formattedMembers.length);
    console.log('节点转换结果:', {
      originalNodes: layout.nodes.length,
      vectorNodes: vectorNodes.length,
      firstNodeType: typeof vectorNodes[0],
      firstNodeIsVector3: vectorNodes[0] && vectorNodes[0].isVector3
    });

    return {
      nodes: vectorNodes,
      members: formattedMembers,
      typeStrategy: layout.metadata.strategyConfig.typeStrategyName || typeStrategy,
      connectionStrategy: layout.metadata.strategyConfig.connectionStrategyName || connectionStrategy
    };

  } catch (error) {
    console.error('桁架布局生成失败:', error);
    console.error('错误堆栈:', error.stack);
    // 返回空数据以避免系统崩溃
    return {
      nodes: [],
      members: [],
      typeStrategy: typeStrategy,
      connectionStrategy: connectionStrategy
    };
  }
}
  