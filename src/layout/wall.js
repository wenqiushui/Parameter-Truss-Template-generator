// 导入 THREE.js（使用 ES Module 版本）
import * as THREE from 'three';
import { configLoader } from '../config/configLoader.js';
import { WallLayoutAlgorithm } from '../algorithms/WallLayoutAlgorithm.js';

/**
 * 获取墙体布局数据 - 使用新的架构化算法
 * @param {number} width - 墙体宽度
 * @param {number} height - 墙体高度
 * @param {number} studSpacing - 立柱间距
 * @param {number} openingStudSpacing - 开孔处立柱间距
 * @param {Array} openings - 开孔数组
 * @param {Object} memberConfigs - 杆件配置覆盖参数 {memberType: {profile_override, material_override, connection_rule_override}}
 * @returns {Promise<Object>} 布局数据 {nodes, members}
 */
export async function getWallData(width, height, studSpacing, openingStudSpacing, openings, memberConfigs = null) {
  console.log('使用新的 WallLayoutAlgorithm 生成墙体数据...');
  console.log('输入参数:', { width, height, studSpacing, openingStudSpacing, openings, memberConfigs });

  try {
    // 确保openings是一个有效的数组
    if (!openings || !Array.isArray(openings)) {
      openings = [];
    }

    // 等待配置加载完成
    await configLoader.waitForLoad();
    configLoader.setStructureType('wall');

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

    // 创建墙体布局算法实例
    const algorithm = new WallLayoutAlgorithm(configProvider);

    // 创建模板对象
    const template = {
      template_id: `wall_${Date.now()}`,
      layout_config: {
        structure_type: 'wall',
        type_strategy: 'standard_frame',
        connection_strategy: 'standard_cfs'
      },
      layout_params: {
        width: width,
        height: height,
        studSpacing: studSpacing,
        openingStudSpacing: openingStudSpacing,
        openings: openings
      },
      member_configs: memberConfigs || {}
    };

    // 生成布局
    console.log('开始生成布局，模板:', template);
    const layout = await algorithm.generateLayout(template);

    console.log('墙体布局生成完成:', {
      nodes: layout.nodes.length,
      members: layout.members.length,
      metadata: layout.metadata
    });

    if (!layout.nodes || layout.nodes.length === 0) {
      console.error('生成的节点为空');
      return { nodes: [], members: [] };
    }

    if (!layout.members || layout.members.length === 0) {
      console.error('生成的杆件为空');
      return { nodes: [], members: [] };
    }

    console.log('第一个杆件样本:', layout.members[0]);

    // 直接使用生成的节点（已经是 THREE.Vector3 对象）
    const vectorNodes = layout.nodes;

    // 转换新算法的输出格式为渲染系统期望的格式
    const formattedMembers = layout.members.map((member, index) => {
      if (member.startNodeId === undefined || member.startNodeId === null || 
          member.endNodeId === undefined || member.endNodeId === null) {
        console.error('杆件缺少节点ID:', member);
        return null;
      }
      
      // WallLayoutAlgorithm 生成的杆件直接使用节点索引作为 startNodeId 和 endNodeId
      // 所以不需要查找节点索引，直接使用即可
      const startIndex = member.startNodeId;
      const endIndex = member.endNodeId;
      
      if (startIndex === -1 || endIndex === -1 || startIndex >= vectorNodes.length || endIndex >= vectorNodes.length) {
        console.error(`杆件 ${index} 的节点索引无效:`, {
          startNodeId: member.startNodeId,
          endNodeId: member.endNodeId,
          startIndex,
          endIndex,
          availableNodes: vectorNodes.length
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

    console.log('格式化后的杆件数量:', formattedMembers.length);
    console.log('节点转换结果:', {
      originalNodes: layout.nodes.length,
      vectorNodes: vectorNodes.length,
      firstNodeType: typeof vectorNodes[0],
      firstNodeIsVector3: vectorNodes[0] instanceof THREE.Vector3
    });

    return {
      nodes: vectorNodes,
      members: formattedMembers
    };

  } catch (error) {
    console.error('墙体布局生成失败:', error);
    console.error('错误堆栈:', error.stack);
    // 返回空数据以避免系统崩溃
    return {
      nodes: [],
      members: []
    };
  }
}