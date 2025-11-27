/**
 * 结构控制器 - 管理结构生成和状态
 * 基于新插件架构的结构控制器
 */

import * as THREE from 'three';

/**
 * 结构控制器类
 */
export class StructureController {
  constructor(pluginManager, uiManager) {
    this.pluginManager = pluginManager;
    this.uiManager = uiManager;
    this.currentStructure = null;
    this.currentStructureType = 'truss';
    this.templateValidator = null;
    this.layoutPlugins = new Map();
  }

  /**
   * 初始化控制器
   */
  async initialize() {
    console.log('🏗️ 初始化结构控制器（简化版本）...');

    // 简化版本 - 不依赖插件管理器
    if (this.pluginManager) {
      this.templateValidator = this.pluginManager.getPlugin('TemplateValidator');
      this.layoutPlugins.set('truss', this.pluginManager.getPlugin('TrussLayout'));
      this.layoutPlugins.set('wall', this.pluginManager.getPlugin('WallLayout'));
    } else {
      // 插件管理器为null时的处理
      console.warn('插件管理器未提供，使用简化模式');
      this.templateValidator = null;
      this.layoutPlugins.clear();
    }

    console.log('✅ 结构控制器初始化完成（简化版本）');
  }

  /**
   * 设置结构类型
   */
  async setStructureType(structureType) {
    if (!['truss', 'wall'].includes(structureType)) {
      throw new Error(`不支持的结构类型: ${structureType}`);
    }

    this.currentStructureType = structureType;

    // 清除当前结构
    await this.clearStructure();

    // 设置默认参数
    await this.setDefaultParameters();

    // 更新UI显示，切换参数面板
    console.log('更新UI显示，切换参数面板...');
    const trussParamsGroup = document.getElementById('editTrussParamsGroup');
    const wallParamsGroup = document.getElementById('editWallParamsGroup');
    
    if (structureType === 'truss') {
      trussParamsGroup.style.display = 'block';
      wallParamsGroup.style.display = 'none';
    } else if (structureType === 'wall') {
      trussParamsGroup.style.display = 'none';
      wallParamsGroup.style.display = 'block';
    }

    console.log(`✅ 结构类型已设置为: ${structureType}`);
  }

  /**
   * 设置默认参数
   */
  async setDefaultParameters() {
    if (this.currentStructureType === 'truss') {
      // 设置桁架默认参数
      this.setUIValue('editTrussType', 'warren');
      this.setUIValue('editSpan', '8000');
      this.setUIValue('editHeight1', '1200');
      this.setUIValue('editHeight2', '1200');
      this.setUIValue('editNumPanels', '16');

      // 更新策略选择器
      await this.updateStrategySelectors('truss', 'warren');

    } else if (this.currentStructureType === 'wall') {
      // 设置墙体默认参数
      this.setUIValue('editWallWidth', '6000');
      this.setUIValue('editWallHeight', '3000');
      this.setUIValue('editStudSpacing', '406');
      this.setUIValue('editOpeningStudSpacing', '203');

      // 设置默认开孔
      const defaultOpenings = [
        { X_start: 1500, W_open: 1200, Z_bottom: 800, H_open: 1500, type: 'window' },
        { X_start: 4500, W_open: 900, Z_bottom: 0, H_open: 2100, type: 'door' }
      ];
      this.setUIValue('editOpeningsJson', JSON.stringify(defaultOpenings, null, 2));

      // 更新策略选择器
      await this.updateStrategySelectors('wall');
    }

    console.log(`✅ ${this.currentStructureType}默认参数已设置`);
  }

  /**
   * 更新策略选择器
   */
  async updateStrategySelectors(structureType, trussType = null) {
    try {
      // 简化版本 - 不依赖插件管理器
      if (!this.pluginManager) {
        console.log('跳过策略选择器更新（简化模式）');
        return;
      }

      const configProvider = this.pluginManager.getPlugin('ConfigProvider');

      // 获取类型策略
      const typeStrategies = await configProvider.getStrategyConfig('type', null);
      const typeStrategySelect = document.getElementById('editTypeStrategySelect');
      if (typeStrategySelect) {
        typeStrategySelect.innerHTML = '';
        const strategies = typeStrategies ? Object.keys(typeStrategies) : ['warren', 'standard_frame'];
        strategies.forEach(strategy => {
          const option = document.createElement('option');
          option.value = strategy;
          option.textContent = strategy;
          typeStrategySelect.appendChild(option);
        });

        // 设置默认选择
        if (structureType === 'truss' && trussType) {
          typeStrategySelect.value = trussType;
        } else if (structureType === 'wall') {
          typeStrategySelect.value = 'standard_frame';
        }
      }

      // 获取连接策略
      const connectionStrategies = await configProvider.getStrategyConfig('connection', null);
      const connectionStrategySelect = document.getElementById('editConnectionStrategySelect');
      if (connectionStrategySelect) {
        connectionStrategySelect.innerHTML = '';
        const strategies = connectionStrategies ? Object.keys(connectionStrategies) : ['standard', 'standard_cfs'];
        strategies.forEach(strategy => {
          const option = document.createElement('option');
          option.value = strategy;
          option.textContent = strategy;
          connectionStrategySelect.appendChild(option);
        });

        // 设置默认选择
        connectionStrategySelect.value = structureType === 'truss' ? 'standard' : 'standard_cfs';
      }

    } catch (error) {
      console.warn('策略选择器更新失败:', error);
    }
  }

  /**
   * 生成结构
   */
  async generateStructure() {
    try {
      console.log('🏗️ 开始生成结构（简化版本）...');

      // 获取当前参数
      const params = this.getCurrentParameters();
      console.log('获取参数:', params);

      // 简化版本 - 直接生成结构数据，不依赖插件系统
      const structureData = await this.generateStructureDirectly(params);

      // 保存当前结构
      this.currentStructure = structureData;

      console.log('✅ 结构生成完成');

      return {
        success: true,
        layout: structureData,
        template: null // 简化版本不使用模板
      };

    } catch (error) {
      console.error('结构生成失败:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 直接生成结构数据（不依赖插件系统）
   */
  async generateStructureDirectly(params) {
    console.log('开始直接生成结构数据...');

    if (this.currentStructureType === 'truss') {
      return this.generateTrussDirectly(params);
    } else if (this.currentStructureType === 'wall') {
      return this.generateWallDirectly(params);
    } else {
      throw new Error(`不支持的结构类型: ${this.currentStructureType}`);
    }
  }

  /**
   * 直接生成桁架结构
   */
  generateTrussDirectly(params) {
    const { type, span, height1, height2, numPanels } = params;

    const nodes = [];
    const members = [];

    // 生成节点
    for (let i = 0; i <= numPanels; i++) {
      const x = (i / numPanels) * span;

      // 下弦节点
      nodes.push({
        id: `bottom_${i}`,
        type: 'BOTTOM_CHORD',
        position: new THREE.Vector3(x, 0, 0)
      });

      // 上弦节点（根据桁架类型）
      let y = 0;
      if (type === 'pitched') {
        y = height1 + (height2 - height1) * (i / numPanels);
      } else {
        y = (height1 + height2) / 2;
      }

      if (i % 2 === 0 || type === 'pitched' || type === 'flat') {
        nodes.push({
          id: `top_${i}`,
          type: 'TOP_CHORD',
          position: new THREE.Vector3(x, y, 0)
        });
      }
    }

    // 生成杆件
    for (let i = 0; i < numPanels; i++) {
      // 下弦杆
      members.push({
        id: `bottom_chord_${i}`,
        type: 'BOTTOM_CHORD',
        name: '下弦杆',
        startNodeId: `bottom_${i}`,
        endNodeId: `bottom_${i + 1}`,
        profile: { kind: 'C', params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
        material: 'S280',
        connectionRule: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
      });

      // 上弦杆
      const topNode1 = nodes.find(n => n.id === `top_${i}`);
      const topNode2 = nodes.find(n => n.id === `top_${i + 1}`);
      if (topNode1 && topNode2) {
        members.push({
          id: `top_chord_${i}`,
          type: 'TOP_CHORD',
          name: '上弦杆',
          startNodeId: `top_${i}`,
          endNodeId: `top_${i + 1}`,
          profile: { kind: 'C', params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material: 'S280',
          connectionRule: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        });
      }

      // 腹杆（根据桁架类型）
      if (type === 'warren' && i % 2 === 0) {
        const bottomNode = nodes.find(n => n.id === `bottom_${i}`);
        const bottomNodeNext = nodes.find(n => n.id === `bottom_${i + 1}`);
        const topNode = nodes.find(n => n.id === `top_${i}`);

        if (bottomNode && topNode) {
          members.push({
            id: `web_${i}_1`,
            type: 'WEB_DIAGONAL',
            name: '腹杆',
            startNodeId: `bottom_${i}`,
            endNodeId: `top_${i}`,
            profile: { kind: 'C', params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 } },
            material: 'S280',
            connectionRule: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 45 }
          });
        }

        if (bottomNodeNext && topNode) {
          members.push({
            id: `web_${i}_2`,
            type: 'WEB_DIAGONAL',
            name: '腹杆',
            startNodeId: `bottom_${i + 1}`,
            endNodeId: `top_${i}`,
            profile: { kind: 'C', params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 } },
            material: 'S280',
            connectionRule: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: -45 }
          });
        }
      }
    }

    return {
      nodes,
      members,
      metadata: {
        structureType: 'truss',
        algorithm: type,
        generatedAt: new Date().toISOString()
      }
    };
  }

  /**
   * 直接生成墙体结构
   */
  generateWallDirectly(params) {
    // 暂时返回简单的墙体结构
    const { width, height } = params;

    const nodes = [
      { id: 'bottom_left', type: 'BOTTOM_TRACK', position: new THREE.Vector3(0, 0, 0) },
      { id: 'bottom_right', type: 'BOTTOM_TRACK', position: new THREE.Vector3(width, 0, 0) },
      { id: 'top_left', type: 'TOP_TRACK', position: new THREE.Vector3(0, height, 0) },
      { id: 'top_right', type: 'TOP_TRACK', position: new THREE.Vector3(width, height, 0) },
    ];

    const members = [
      {
        id: 'bottom_track',
        type: 'BOTTOM_TRACK',
        name: '底轨',
        startNodeId: 'bottom_left',
        endNodeId: 'bottom_right',
        profile: { kind: 'U', params: { depth: 150, width: 50, thickness: 2.0 } },
        material: 'G300'
      },
      {
        id: 'top_track',
        type: 'TOP_TRACK',
        name: '顶轨',
        startNodeId: 'top_left',
        endNodeId: 'top_right',
        profile: { kind: 'U', params: { depth: 150, width: 50, thickness: 2.0 } },
        material: 'G300'
      }
    ];

    return {
      nodes,
      members,
      metadata: {
        structureType: 'wall',
        algorithm: 'simple_frame',
        generatedAt: new Date().toISOString()
      }
    };
  }

  /**
   * 获取当前参数
   */
  getCurrentParameters() {
    if (this.currentStructureType === 'truss') {
      return {
        type: this.getUIValue('editTrussType') || 'warren',
        span: parseFloat(this.getUIValue('editSpan')) || 8000,
        height1: parseFloat(this.getUIValue('editHeight1')) || 1200,
        height2: parseFloat(this.getUIValue('editHeight2')) || 1200,
        numPanels: parseInt(this.getUIValue('editNumPanels')) || 16
      };
    } else if (this.currentStructureType === 'wall') {
      let openings = [];
      try {
        const openingsJson = this.getUIValue('editOpeningsJson');
        openings = openingsJson ? JSON.parse(openingsJson) : [];
      } catch (error) {
        console.warn('开孔JSON解析失败:', error);
        openings = [];
      }

      return {
        width: parseFloat(this.getUIValue('editWallWidth')) || 6000,
        height: parseFloat(this.getUIValue('editWallHeight')) || 3000,
        studSpacing: parseFloat(this.getUIValue('editStudSpacing')) || 406,
        openingStudSpacing: parseFloat(this.getUIValue('editOpeningStudSpacing')) || 203,
        openings: openings
      };
    }
    return {};
  }

  /**
   * 验证参数
   */
  async validateParameters(params) {
    const layoutPlugin = this.layoutPlugins.get(this.currentStructureType);

    if (this.currentStructureType === 'truss') {
      return await layoutPlugin.validateTrussParams(params.type, params);
    } else if (this.currentStructureType === 'wall') {
      return await layoutPlugin.validateWallParams(params);
    }

    return { valid: true, errors: [] };
  }

  /**
   * 创建模板
   */
  async createTemplate(params) {
    const timestamp = new Date().toISOString();

    const baseTemplate = {
      template_id: `${this.currentStructureType}_${Date.now()}`,
      metadata: {
        name: `${this.currentStructureType === 'truss' ? '桁架' : '墙体'}结构`,
        description: `自动生成的${this.currentStructureType === 'truss' ? params.type : '标准'}结构`,
        version: '1.0.0',
        createdDate: timestamp,
        author: 'Wall-Gen-Config'
      },
      layout_config: {
        structure_type: this.currentStructureType
      },
      layout_params: params,
      member_configs: {},
      instantiation_params: {
        required: this.getRequiredParameters(),
        optional: this.getOptionalParameters()
      },
      validation_rules: this.getValidationRules(),
      output_config: {
        ifc_version: 'IFC4',
        svg_annotations: true,
        member_list_format: 'detailed'
      }
    };

    // 添加结构类型特定配置
    if (this.currentStructureType === 'truss') {
      baseTemplate.layout_config.type = params.type;
      baseTemplate.layout_config.type_strategy = params.type;
      baseTemplate.layout_config.connection_strategy = 'standard';
    } else if (this.currentStructureType === 'wall') {
      baseTemplate.layout_config.type_strategy = 'standard_frame';
      baseTemplate.layout_config.connection_strategy = 'standard_cfs';
    }

    // 获取杆件配置
    await this.populateMemberConfigs(baseTemplate);

    return baseTemplate;
  }

  /**
   * 填充杆件配置
   */
  async populateMemberConfigs(template) {
    try {
      // 简化版本 - 不依赖插件管理器
      if (!this.pluginManager) {
        console.log('跳过杆件配置填充（简化模式）');
        return;
      }

      const configProvider = this.pluginManager.getPlugin('ConfigProvider');
      const memberTypeConfigs = await configProvider.getAllMemberTypeConfigs(this.currentStructureType);

      template.member_configs = {};

      for (const [memberType, typeConfig] of Object.entries(memberTypeConfigs)) {
        template.member_configs[memberType] = {
          profile_override: typeConfig.default_profile,
          material_override: typeConfig.default_material,
          connection_rule_override: {
            alignment: 'center',
            start_anchor: 'WebCenter',
            end_anchor: 'WebCenter',
            rotation_deg: 0
          }
        };
      }

    } catch (error) {
      console.warn('杆件配置填充失败:', error);
      // 使用默认配置
      template.member_configs = this.getDefaultMemberConfigs();
    }
  }

  /**
   * 获取默认杆件配置
   */
  getDefaultMemberConfigs() {
    if (this.currentStructureType === 'truss') {
      return {
        TOP_CHORD: {
          profile_override: { kind: 'C', params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: 'S280',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        },
        BOTTOM_CHORD: {
          profile_override: { kind: 'C', params: { depth: 150, width: 50, thickness: 2.0, lip_length: 20 } },
          material_override: 'S280',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        },
        WEB_DIAGONAL: {
          profile_override: { kind: 'C', params: { depth: 120, width: 40, thickness: 2.0, lip_length: 15 } },
          material_override: 'S280',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        }
      };
    } else if (this.currentStructureType === 'wall') {
      return {
        BOTTOM_TRACK: {
          profile_override: { kind: 'U', params: { depth: 150, width: 50, thickness: 2.0 } },
          material_override: 'G300',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        },
        TOP_TRACK: {
          profile_override: { kind: 'U', params: { depth: 150, width: 50, thickness: 2.0 } },
          material_override: 'G300',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 0 }
        },
        FIELD_STUD: {
          profile_override: { kind: 'C', params: { depth: 100, width: 40, thickness: 1.5, lip_length: 15 } },
          material_override: 'G300',
          connection_rule_override: { alignment: 'center', start_anchor: 'WebCenter', end_anchor: 'WebCenter', rotation_deg: 90 }
        }
      };
    }
    return {};
  }

  /**
   * 获取必需参数
   */
  getRequiredParameters() {
    if (this.currentStructureType === 'truss') {
      return ['span'];
    } else if (this.currentStructureType === 'wall') {
      return ['width', 'height'];
    }
    return [];
  }

  /**
   * 获取可选参数
   */
  getOptionalParameters() {
    if (this.currentStructureType === 'truss') {
      return ['height1', 'numPanels', 'material_grade'];
    } else if (this.currentStructureType === 'wall') {
      return ['studSpacing', 'openingStudSpacing', 'material_grade'];
    }
    return [];
  }

  /**
   * 获取验证规则
   */
  getValidationRules() {
    if (this.currentStructureType === 'truss') {
      return {
        aspect_ratio_range: [4.0, 20.0],
        panel_length_range: [200, 2000],
        member_length_checks: true
      };
    } else if (this.currentStructureType === 'wall') {
      return {
        stud_spacing_range: [300, 600],
        wall_height_range: [2000, 5000],
        opening_checks: true
      };
    }
    return {};
  }

  /**
   * 清除当前结构
   */
  async clearStructure() {
    this.currentStructure = null;
    console.log('✅ 当前结构已清除');
  }

  /**
   * 获取当前结构
   */
  getCurrentStructure() {
    return this.currentStructure;
  }

  /**
   * 获取结构统计信息
   */
  getStructureStats() {
    if (!this.currentStructure) {
      return null;
    }

    return {
      structureType: this.currentStructure.metadata?.structureType,
      nodeCount: this.currentStructure.nodes.length,
      memberCount: this.currentStructure.members.length,
      algorithm: this.currentStructure.metadata?.algorithm,
      generatedAt: this.currentStructure.metadata?.generatedAt
    };
  }

  /**
   * 获取杆件分类统计
   */
  getMemberStats() {
    if (!this.currentStructure) {
      return null;
    }

    const stats = {};
    this.currentStructure.members.forEach(member => {
      stats[member.type] = (stats[member.type] || 0) + 1;
    });

    return stats;
  }

  /**
   * 导出结构数据
   */
  exportStructure(format = 'json') {
    if (!this.currentStructure) {
      throw new Error('没有可导出的结构');
    }

    switch (format) {
      case 'json':
        return this.exportAsJSON();
      case 'instance':
        return this.exportAsInstance();
      default:
        throw new Error(`不支持的导出格式: ${format}`);
    }
  }

  /**
   * 导出为JSON
   */
  exportAsJSON() {
    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        structureType: this.currentStructureType,
        nodeCount: this.currentStructure.nodes.length,
        memberCount: this.currentStructure.members.length
      },
      nodes: this.currentStructure.nodes.map(node => ({
        id: node.id,
        type: node.type,
        x: node.position.x,
        y: node.position.y,
        z: node.position.z
      })),
      members: this.currentStructure.members.map(member => ({
        id: member.id,
        type: member.type,
        name: member.name,
        startNode: member.startNodeId,
        endNode: member.endNodeId,
        profile: member.profile,
        material: member.material,
        connectionRule: member.connectionRule
      }))
    };

    return {
      content: JSON.stringify(exportData, null, 2),
      fileName: `structure_${this.currentStructureType}_${Date.now()}.json`,
      mimeType: 'application/json'
    };
  }

  /**
   * 导出为实例
   */
  exportAsInstance() {
    const instanceData = {
      instance_id: `instance_${Date.now()}`,
      template_id: this.currentStructure.metadata?.templateId || 'unknown',
      structure_type: this.currentStructureType,
      layout_params: this.currentStructure.metadata?.layoutParams || {},
      member_configs: {},
      output_config: {
        ifc_version: 'IFC4',
        svg_annotations: true
      },
      created_at: new Date().toISOString(),
      nodes: this.currentStructure.nodes,
      members: this.currentStructure.members
    };

    return {
      content: JSON.stringify(instanceData, null, 2),
      fileName: `instance_${this.currentStructureType}_${Date.now()}.json`,
      mimeType: 'application/json'
    };
  }

  /**
   * 设置UI值
   */
  setUIValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
      if (element.type === 'number') {
        element.value = value;
      } else {
        element.value = value;
      }
    }
  }

  /**
   * 获取UI值
   */
  getUIValue(elementId) {
    const element = document.getElementById(elementId);
    return element ? element.value : null;
  }

  /**
   * 获取控制器状态
   */
  getStatus() {
    return {
      currentStructureType: this.currentStructureType,
      hasCurrentStructure: !!this.currentStructure,
      structureStats: this.getStructureStats(),
      pluginStatus: {
        templateValidator: !!this.templateValidator,
        layoutPlugins: Array.from(this.layoutPlugins.keys())
      }
    };
  }

  /**
   * 销毁控制器
   */
  async destroy() {
    await this.clearStructure();
    this.templateValidator = null;
    this.layoutPlugins.clear();
    console.log('✅ 结构控制器已销毁');
  }
}